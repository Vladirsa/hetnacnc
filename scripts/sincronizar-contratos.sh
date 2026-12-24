#!/usr/bin/env bash
# Copia el texto de los contratos del API a la tienda, para que la página pública
# diga exactamente lo mismo que el PDF que se firma. Correr después de editar
# packages/api/src/lib/contratos/{datos,contrato-taller,contrato-cliente,texto}.ts
set -euo pipefail
cd "$(dirname "$0")/.."
ORIGEN=packages/api/src/lib/contratos
DESTINO=apps/storefront/src/lib/hetna/legal/contratos
mkdir -p "$DESTINO"
for f in datos contrato-taller contrato-cliente texto; do
  cp "$ORIGEN/$f.ts" "$DESTINO/$f.ts"
done
echo "✓ Contratos copiados a $DESTINO"
