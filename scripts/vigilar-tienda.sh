#!/usr/bin/env bash
#
# Si la tienda deja de contestar, anota dónde se atoró y la reinicia (30 dic
# 2026: estuvo colgada horas y sólo se levantaba con la siguiente publicación).
# Lo llama scripts/auto-desplegar.sh cada 10 min, sólo cuando no hay despliegue.
#
# Lo que anota: /var/log/hetna-caidas.log
set -uo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
URL="${HETNA_TIENDA_URL:-http://127.0.0.1:3000/robots.txt}"
BITACORA="${HETNA_CAIDAS:-/var/log/hetna-caidas.log}"
PAUSA="${HETNA_VIGILA_PAUSA:-10}"

# Tres intentos seguidos sin respuesta: un tropiezo no reinicia nada
for intento in 1 2 3; do
  curl -s -o /dev/null --max-time 10 "$URL" && exit 0
  [ "$intento" -lt 3 ] && sleep "$PAUSA"
done

# Apagada a propósito (pm2 stop): no se toca
estado="$(timeout 10 pm2 jlist 2>/dev/null | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{process.stdout.write(JSON.parse(d.slice(d.indexOf("[{"))).find(x=>x.name==="hetna-web").pm2_env.status)}catch{}})' || true)"
[ "$estado" = "online" ] || [ "$estado" = "errored" ] || exit 0

{
  echo "== $(date '+%F %T') la tienda no contesta (pm2: $estado)"
  if command -v bun >/dev/null 2>&1; then JS=bun; else JS=node; fi
  timeout 30 "$JS" "$RAIZ/scripts/donde-se-atoro.mjs" 2>&1 | cut -c1-400
  uptime
  free -m | head -3
  ps -eo pid,pcpu,pmem,etimes,comm --sort=-pcpu | head -6
} >> "$BITACORA" 2>&1

timeout 60 pm2 restart hetna-web >/dev/null 2>&1
sleep "$PAUSA"
if curl -s -o /dev/null --max-time 20 "$URL"; then resultado="la reinicié y ya contesta"; else resultado="la reinicié y SIGUE sin contestar"; fi
echo "$(date '+%F %T') $resultado" | tee -a "$BITACORA"
(cd "$RAIZ" && timeout 30 bun scripts/avisar-telegram.mjs "⚠️ La tienda dejó de contestar: $resultado. Detalle en $BITACORA") >/dev/null 2>&1 || true
