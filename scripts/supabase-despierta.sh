#!/usr/bin/env bash
#
# Mantiene despierta la base de Supabase del cotizador (plan Free, dic 2026).
#
# En el plan Free, Supabase pausa el proyecto tras ~7 días sin actividad. Mientras
# la app del cotizador no tenga uso diario, este script hace una vez al día una
# consulta mínima (1 fila de «negocios», por la API REST) para que cuente como
# actividad. Si Supabase no contesta bien (pausado, llave cambiada, proyecto
# borrado), avisa a Vlado por Telegram (scripts/avisar-telegram.mjs).
#
# Instalación (una vez, como root en el VPS):
#   bash /root/hetnacnc/scripts/supabase-despierta.sh --instalar
# Probar a mano:
#   bash /root/hetnacnc/scripts/supabase-despierta.sh
#
# Lee COTIZADOR_SUPABASE_URL y COTIZADOR_SUPABASE_SERVICE_KEY del .env de la API
# (las mismas que usa el sitio). No se copia ninguna llave ni se imprime.
set -euo pipefail

RAIZ=/root/hetnacnc
ENV_API="$RAIZ/packages/api/.env"
CRON=/etc/cron.d/hetna-supabase-despierta

if [ "${1:-}" = "--instalar" ]; then
  # Una vez al día a las 7:23 (hora del servidor)
  printf 'PATH=/root/.bun/bin:/usr/local/bin:/usr/bin:/bin\n23 7 * * * root bash %s/scripts/supabase-despierta.sh >> /var/log/hetna-supabase.log 2>&1\n' "$RAIZ" > "$CRON"
  chmod 644 "$CRON"
  echo "✓ Cron instalado en $CRON (diario, 7:23). Primera prueba:"
  exec bash "$0"
fi

# Se lee con grep y no con «source»: el .env no es un script de bash
# «|| true»: si la variable no está (la URL es opcional), grep sale con 1 y,
# con «set -e», el script terminaba en silencio sin hacer la consulta
leer() { { grep -E "^[[:space:]]*$1[[:space:]]*=" "$ENV_API" 2>/dev/null || true; } | head -1 | cut -d= -f2- | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/^["'\'']//' -e 's/["'\'']$//'; }
url="$(leer COTIZADOR_SUPABASE_URL)"
url="${url:-https://ldfmkfbhcbsbecfbzsny.supabase.co}"
url="${url%/}"
llave="$(leer COTIZADOR_SUPABASE_SERVICE_KEY)"

avisar() {
  echo "$(date '+%F %T') ✗ $1"
  js="$(command -v bun || command -v node || true)"
  [ -n "$js" ] && "$js" "$RAIZ/scripts/avisar-telegram.mjs" "⚠️ Supabase (cotizador): $1" >/dev/null 2>&1 || true
}

if [ -z "$llave" ]; then
  avisar "no encontré COTIZADOR_SUPABASE_SERVICE_KEY en $ENV_API"
  exit 1
fi

# Hasta 3 intentos: un corte de red de un momento no debe mandar alerta
codigo=000
for intento in 1 2 3; do
  codigo="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 30 \
    -H "apikey: $llave" -H "Authorization: Bearer $llave" -H 'Range: 0-0' \
    "$url/rest/v1/negocios?select=id&limit=1" 2>/dev/null || true)"
  codigo="${codigo:0:3}"; codigo="${codigo:-000}"
  case "$codigo" in 200|206) break ;; esac
  sleep 20
done

case "$codigo" in
  200|206) echo "$(date '+%F %T') ✓ Supabase despierto ($codigo)" ;;
  401|403) avisar "la llave fue rechazada ($codigo). ¿Cambió la service key?"; exit 1 ;;
  540|503|000) avisar "no responde ($codigo): puede estar PAUSADO. Entra a supabase.com y dale Restore al proyecto."; exit 1 ;;
  *) avisar "respondió $codigo a la consulta de prueba"; exit 1 ;;
esac
