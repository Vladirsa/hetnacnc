#!/usr/bin/env bash
#
# Despliegue automático: cada 10 min (cron) revisa si main cambió en GitHub y,
# si sí y es de madrugada, corre scripts/desplegar.sh -- el mismo guion de siempre, con todas
# sus revisiones (sólo main, sólo en línea recta, si el build falla el sitio se
# queda como estaba). Al terminar avisa por Telegram si salió bien o mal.
#
# Sólo publica de madrugada (entre 2:00 y 2:40, hora del centro de México):
# mientras se construye, la tienda llega a no contestar (30 dic 2026: falló en
# 27 de 27 mediciones de una publicación y en 7 de 61 de otra).
# Urgencias: bash scripts/desplegar.sh, sabiendo que puede caerse unos minutos.
# HETNA_VENTANA=HHMM-HHMM cambia el horario; HETNA_VENTANA= (vacía) lo quita.
#
# Instalación (una vez, como root en el VPS):
#   bash /root/hetnacnc/scripts/auto-desplegar.sh --instalar
# Apagarlo:
#   bash /root/hetnacnc/scripts/auto-desplegar.sh --apagar
# Ver qué ha hecho:
#   tail -50 /var/log/hetna-auto-desplegar.log
#   ls -t /var/log/hetna-despliegues/ | head      (un log completo por despliegue)
#
# Si un despliegue falla, NO lo reintenta cada 10 min con el mismo commit (sería
# un build fallido tras otro): espera a que llegue un commit nuevo a main. Para
# reintentar el mismo a mano: bash scripts/desplegar.sh
#
# Si ni siquiera empezó (hay otro despliegue en marcha, o el servidor tiene
# cambios sin guardar), sí lo reintenta en la siguiente vuelta. Antes lo daba por
# fallido y ese cambio se quedaba sin publicar hasta el siguiente commit.
set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRON=/etc/cron.d/hetna-auto-desplegar
LOGS="${HETNA_LOGS:-/var/log/hetna-despliegues}"
FALLIDO="${HETNA_FALLIDO:-/var/lib/hetna-auto-desplegar.fallido}"
CANDADO=/tmp/hetna-desplegar.lock # el de desplegar.sh
VENTANA="${HETNA_VENTANA-0200-0240}"

case "${1:-}" in
  --instalar)
    {
      echo "# Despliegue automático de hetnacnc.com (scripts/auto-desplegar.sh)"
      echo "PATH=/root/.bun/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
      echo "HOME=/root"
      echo "*/10 * * * * root bash $RAIZ/scripts/auto-desplegar.sh >> /var/log/hetna-auto-desplegar.log 2>&1"
    } > "$CRON"
    chmod 644 "$CRON"
    echo "✓ Instalado en $CRON: revisa main cada 10 minutos y publica de madrugada."
    echo "  Prueba del aviso por Telegram:"
    (cd "$RAIZ" && bun scripts/avisar-telegram.mjs "✅ Despliegue automático encendido: reviso si main cambió y lo publico solo de madrugada. Te aviso aquí cada vez.") || true
    exit 0 ;;
  --apagar)
    rm -f "$CRON" && echo "✓ Despliegue automático apagado (se borró $CRON)."
    exit 0 ;;
esac

# Una sola revisión a la vez (desplegar.sh tiene además su propio candado)
exec 8>/tmp/hetna-auto-desplegar.lock
flock -n 8 || exit 0

cd "$RAIZ"
[ "$(git branch --show-current)" = "main" ] || exit 0
# Alguien está desplegando a mano: se espera, y a la siguiente vuelta se revisa
# si ese despliegue ya trajo todo. (El candado de prueba se suelta al momento.)
if [ -e "$CANDADO" ] && ! flock -n "$CANDADO" true; then
  echo "$(date '+%F %T') hay otro despliegue en marcha; reviso en la siguiente vuelta"
  exit 0
fi
# Antes de buscar cambios: si la tienda está colgada, se levanta (8>&-: que pm2
# no se quede con el candado)
[ -f scripts/vigilar-tienda.sh ] && { bash scripts/vigilar-tienda.sh 8>&- || true; }
git fetch -q origin main 2>/dev/null || { echo "$(date '+%F %T') no pude hacer git fetch"; exit 0; }
# Lo publicado, no HEAD: un git pull a mano mueve HEAD sin publicar nada, y aquí
# se creía que ya estaba al día. Lo anota desplegar.sh; si aún no hay nota, HEAD.
local_sha="$(cat "$(git rev-parse --git-dir)/hetna-desplegado" 2>/dev/null)"
git cat-file -e "$local_sha^{commit}" 2>/dev/null || local_sha="$(git rev-parse HEAD)"
remoto="$(git rev-parse origin/main)"
[ "$local_sha" = "$remoto" ] && exit 0
# El mismo commit ya falló: esperar a uno nuevo
[ -f "$FALLIDO" ] && [ "$(cat "$FALLIDO")" = "$remoto" ] && exit 0

# Fuera del horario no se construye; lo que se junte en el día sale junto.
if [ -n "$VENTANA" ]; then
  hora="${HETNA_HORA:-$(TZ=America/Mexico_City date +%H%M)}"
  if (( 10#$hora < 10#${VENTANA%-*} || 10#$hora > 10#${VENTANA#*-} )); then
    # Se anota una sola vez por commit, no en cada vuelta
    if [ "$(cat "$FALLIDO.espera" 2>/dev/null)" != "$remoto" ]; then
      echo "$remoto" > "$FALLIDO.espera"
      echo "$(date '+%F %T') hay cambios nuevos; se publican en el horario $VENTANA (México)"
    fi
    exit 0
  fi
fi

avisar() { bun scripts/avisar-telegram.mjs "$1" >/dev/null 2>&1 || echo "   (no se pudo mandar el aviso por Telegram)"; }

nuevos="$(git log --oneline --no-merges -8 "$local_sha..$remoto" | sed 's/^[0-9a-f]* /• /')"
cuantos="$(git rev-list --count --no-merges "$local_sha..$remoto")"
mkdir -p "$LOGS"
log="$LOGS/$(date '+%Y%m%d-%H%M').log"
inicio=$(date +%s)
echo "$(date '+%F %T') main cambió ($cuantos commit(s)); desplegando → $log"

# 8>&-: si no, la optimización de fotos (sigue en segundo plano) se quedaría con
# el candado de este guion y las siguientes vueltas no harían nada
bash scripts/desplegar.sh > "$log" 2>&1 8>&-
codigo=$?
if [ "$codigo" -eq 0 ]; then
  min=$(( ($(date +%s) - inicio + 59) / 60 ))
  rm -f "$FALLIDO" "$FALLIDO.aviso"
  echo "$(date '+%F %T') ✓ desplegado en ${min} min"
  avisar "✅ hetnacnc.com desplegado solo (${min} min, $cuantos cambio(s)):
$nuevos"
elif [ "$codigo" -eq 75 ] || [ "$codigo" -eq 78 ]; then
  # Ni empezó: se reintenta en la siguiente vuelta. Si es por algo que hay que
  # arreglar en el servidor, se avisa una sola vez por commit.
  motivo="$(sed 's/\x1b\[[0-9;]*m//g' "$log" | sed -n '/✗/,$p' | grep -v '^\s*$')"
  echo "$(date '+%F %T') no empezó: $(head -1 <<< "$motivo") Reintento en la siguiente vuelta"
  if [ "$codigo" -eq 78 ] && [ "$(cat "$FALLIDO.aviso" 2>/dev/null)" != "$remoto" ]; then
    echo "$remoto" > "$FALLIDO.aviso"
    avisar "⚠️ El despliegue automático no pudo empezar. El sitio sigue con la versión anterior y lo reintento en la siguiente vuelta.

$motivo"
  fi
  rm -f "$log"
else
  echo "$remoto" > "$FALLIDO"
  echo "$(date '+%F %T') ✗ falló; el sitio sigue con la versión anterior"
  ultimas="$(sed 's/\x1b\[[0-9;]*m//g' "$log" | grep -v '^\s*$' | tail -8)"
  avisar "❌ El despliegue automático falló y el sitio SIGUE con la versión anterior (mientras construía pudo responder lento).

Últimas líneas:
$ultimas

Log completo en el servidor: $log"
fi

# Sólo los últimos 30 logs de despliegue
ls -1t "$LOGS"/*.log 2>/dev/null | tail -n +31 | xargs -r rm -f
