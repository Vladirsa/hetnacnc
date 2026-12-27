#!/usr/bin/env bash
# Agente «Cazador de talleres»: busca talleres CNC con señales de querer más
# clientes (último mes), los califica y los manda a n8n (Telegram + campaña
# para los que publicaron correo de empresa). Lo llama cron; ver README.md.
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$AQUI"
mkdir -p datos
exec > >(tee -a "datos/cazador_talleres.log") 2>&1
echo "===== $(date '+%F %T') ====="
[ -f "$AQUI/.env" ] || { echo "Falta $AQUI/.env: corre instalar_servidor.sh"; exit 1; }
set -a; source "$AQUI/.env"; set +a
source "$AQUI/token_n8n.sh"
"$AQUI/.venv/bin/python" cazar_talleres.py --enviar "${N8N_CAZADOR_TALLERES_URL:-http://127.0.0.1:5678/webhook/hetna-cazador-talleres}"
