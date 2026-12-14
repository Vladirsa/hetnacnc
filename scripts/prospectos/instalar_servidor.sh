#!/usr/bin/env bash
# Instala la búsqueda automática de prospectos en el servidor (una sola vez):
#   bash scripts/prospectos/instalar_servidor.sh
# Crea un entorno de Python aparte, instala ScrapeGraphAI + Chromium y deja un
# cron que corre todas las noches a las 2:30 (hora del servidor).
set -euo pipefail
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$AQUI"

command -v python3 >/dev/null || { echo "Falta python3"; exit 1; }
python3 -m venv --help >/dev/null 2>&1 || apt-get install -y python3-venv
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r requirements.txt
# Chromium de Playwright. Sin --with-deps: las librerías del sistema ya están
# (Google Chrome está instalado) y así no depende de que `apt-get update`
# funcione con todos los repositorios del servidor.
if ! .venv/bin/playwright install chromium; then
  echo "!! No se pudo bajar Chromium de Playwright; se intentará con las dependencias del sistema"
  .venv/bin/playwright install-deps chromium || echo "!! Faltan dependencias del sistema (revisa 'apt-get update')"
fi

if [ ! -f .env ]; then
  cat > .env <<'ENV'
# Groq (plan gratuito): crea la llave en https://console.groq.com/keys
LLM_MODEL=groq/llama-3.3-70b-versatile
LLM_API_KEY=PEGA_AQUI_TU_LLAVE_DE_GROQ
# Búsquedas por noche (cada una revisa hasta 10 sitios). Con el plan gratis de
# Groq (8,000 tokens/minuto) conviene pausar entre sitios y usar trozos chicos.
TANDA=20
PAUSA_S=20
MODEL_TOKENS=4000
# Veces por noche que se usa la IA (sólo cuando la página no trae el correo a la vista)
MAX_IA=25
N8N_IMPORTAR_URL=http://127.0.0.1:5678/webhook/hetna-prospectos-importar
# Buscador web (plan gratis, 1,000 créditos al mes): crea la llave en
# https://app.tavily.com, quita el # y pégala aquí.
# TAVILY_API_KEY=tvly-PEGA_AQUI_TU_LLAVE
ENV
  chmod 600 .env
  echo ">> Edita $AQUI/.env y pega tu llave de Groq en LLM_API_KEY"
fi

chmod +x correr_diario.sh
LINEA="30 2 * * * $AQUI/correr_diario.sh"
( crontab -l 2>/dev/null | grep -v 'prospectos/correr_diario.sh' ; echo "$LINEA" ) | crontab -
echo ">> Cron instalado: $LINEA"
echo ">> Para probar ya:  $AQUI/correr_diario.sh && tail -n 40 $AQUI/datos/busqueda.log"
