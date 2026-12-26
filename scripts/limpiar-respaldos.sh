#!/usr/bin/env bash
#
# Ve cuánto ocupan los respaldos en Backblaze y libera lo repetido.
#
# Uso (en el VPS):
#   bash /root/hetnacnc/scripts/limpiar-respaldos.sh            sólo informa, no cambia nada
#   bash /root/hetnacnc/scripts/limpiar-respaldos.sh limpiar    libera espacio
#
# Qué libera: hasta el 25 dic 2026 cada copia diaria llevaba también las bases
# de los 14 días anteriores. "limpiar" deja en cada copia sólo la base de su
# propio día y aplica el calendario de siempre (14 diarias, 8 semanales, 12
# mensuales). No toca la copia local (/root/respaldos) ni los otros buckets.
#
set -euo pipefail

LLAVES=/root/.respaldo.env
LOCAL=/root/respaldos
QUIEN=(--tag diario --host srv2007412)
MODO="${1:-ver}"
case "$MODO" in ver|limpiar) ;; *) echo "Uso: $0 [limpiar]"; exit 1 ;; esac

[ -r "$LLAVES" ] || { echo "✗ Falta $LLAVES con las llaves de Backblaze y restic"; exit 1; }
set -a
# shellcheck disable=SC1090
. "$LLAVES"
set +a

# Para informar no se pone candado: el candado es un archivo que se sube, y con
# el tope de Backblaze lleno ni siquiera eso entra.
CANDADO=()
[ "$MODO" = ver ] && CANDADO=(--no-lock)

# Una línea por copia: id y fecha (la del servidor)
copias() {
  restic "${CANDADO[@]}" snapshots "${QUIEN[@]}" --json \
    | python3 -c 'import json,sys
for s in sorted(json.load(sys.stdin) or [], key=lambda s: s["time"]): print(s["id"], s["time"][:10])'
}
ocupado() {
  restic "${CANDADO[@]}" stats --mode raw-data --json \
    | python3 -c 'import json,sys; print("%.2f GB" % (json.load(sys.stdin)["total_size"]/1e9))'
}

# Limpiar también sube archivos (pequeños): se prueba antes de empezar, con
# límite de tiempo porque restic insiste unos 15 minutos antes de rendirse.
if [ "$MODO" = limpiar ]; then
  echo "==> Probando que Backblaze acepte archivos"
  prueba="$(timeout 90 restic list snapshots 2>&1 >/dev/null </dev/null)" || {
    if grep -q "cap exceeded" <<<"$prueba"; then
      echo "✗ Backblaze está lleno y no acepta ni los archivos que necesita la limpieza."
      echo "  Sube el tope de almacenamiento (Caps & Alerts → Edit Caps), espera 10 minutos y repite."
    else
      echo "✗ No pude escribir en Backblaze:"
      tail -3 <<<"$prueba"
    fi
    exit 1
  }
fi

LISTA="$(copias)"
[ -n "$LISTA" ] || { echo "✗ No hay copias diarias en Backblaze"; exit 1; }
echo "==> $(restic version | cut -d' ' -f1-2)"
echo "    copias: $(wc -l <<<"$LISTA"), de $(head -1 <<<"$LISTA" | cut -d' ' -f2) a $(tail -1 <<<"$LISTA" | cut -d' ' -f2)"
echo "    ocupan: $(ocupado)"

if [ "$MODO" = ver ]; then
  echo "==> Qué pesa en la última copia (sin comprimir)"
  restic "${CANDADO[@]}" ls latest "${QUIEN[@]}" --json | python3 -c '
import json, re, sys, collections
t = collections.Counter()
for l in sys.stdin:
    n = json.loads(l)
    if n.get("type") != "file": continue
    p = n["path"]
    if p.endswith(".sql.gz"): k = "bases: " + re.sub(r"-\d{4}-\d\d-\d\d\.sql\.gz$", "", p.rsplit("/", 1)[1])
    elif "/_data/" in p: k = "volumen " + p.split("/_data/")[0].rsplit("/", 1)[1]
    elif "/static/" in p: k = "fotos y archivos de la tienda"
    else: k = "documentos y configuración"
    t[k] += n.get("size", 0)
for k, v in t.most_common(): print("    %9.1f MB  %s" % (v / 1e6, k))'
  echo "Si Backblaze marca mucho más de lo que dice «ocupan», la diferencia son versiones ocultas"
  echo "(Buckets → el bucket de respaldos → Lifecycle Settings)."
  echo "Para liberar lo repetido:  bash $0 limpiar"
  exit 0
fi

echo "==> Dejando en cada copia sólo la base de su día"
while read -r id dia; do
  # Sin la base de ese día no se toca: podría ser la única que la trae
  archivos="$(restic ls "$id" "$LOCAL" </dev/null)"
  if ! grep -qx "$LOCAL/db-$dia.sql.gz" <<<"$archivos"; then
    echo "    $dia: no trae la base de ese día, se deja igual"
    continue
  fi
  restic rewrite "$id" --forget \
    --exclude "$LOCAL/*.sql.gz" --exclude "!$LOCAL/*-$dia.sql.gz" </dev/null >/dev/null
  echo "    $dia: listo"
done <<<"$LISTA"

echo "==> Borrando lo que ya nadie usa"
restic forget "${QUIEN[@]}" --group-by host,tags --keep-daily 14 --keep-weekly 8 --keep-monthly 12 --prune | tail -12

echo "==> Comprobando que lo que queda está sano"
restic check
echo "✓ Ahora ocupan: $(ocupado), en $(copias | wc -l) copias"
echo "  Comprueba que se puede restaurar:  bash /root/hetnacnc/scripts/probar-restauracion.sh"
