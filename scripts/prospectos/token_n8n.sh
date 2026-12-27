# Se usa con «source». Pone en N8N_REDES_TOKEN la contraseña de los webhooks de
# n8n, leída del .env de la API: no hay que copiar ninguna llave a mano.
if [ -z "${N8N_REDES_TOKEN:-}" ]; then
  ENV_API="${ENV_API:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/packages/api/.env}"
  N8N_REDES_TOKEN="$({ grep -E '^N8N_REDES_TOKEN=' "$ENV_API" 2>/dev/null || true; } | head -1 | cut -d= -f2- | tr -d "\"'\r" | xargs)"
  [ -n "$N8N_REDES_TOKEN" ] || echo "⚠ No encontré N8N_REDES_TOKEN en $ENV_API: n8n va a rechazar el envío (403)"
fi
export N8N_REDES_TOKEN
