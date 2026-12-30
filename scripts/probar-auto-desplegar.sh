#!/usr/bin/env bash
#
# Prueba de scripts/auto-desplegar.sh en un repositorio de mentiras (carpeta
# temporal): no toca el sitio, ni construye, ni manda avisos. Usa los guiones
# reales; al de desplegar sólo se le quita lo que va desde construir.
#
#   bash scripts/probar-auto-desplegar.sh
set -uo pipefail

R="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
cd "$T"
export HETNA_LOGS="$T/logs" HETNA_FALLIDO="$T/fallido" HETNA_VENTANA=""
export GIT_AUTHOR_NAME=x GIT_AUTHOR_EMAIL=x@x GIT_COMMITTER_NAME=x GIT_COMMITTER_EMAIL=x@x
mkdir -p bin src/scripts
printf '#!/bin/sh\necho "$2" >> "%s/telegram"\n' "$T" > bin/bun
chmod +x bin/bun
export PATH="$T/bin:$PATH"
touch telegram publicado

git init -q -b main src
sed "s#/tmp/hetna-#$T/#g" "$R/auto-desplegar.sh" > src/scripts/auto-desplegar.sh
{
  sed '/^# --- 3. Construir/,$d' "$R/desplegar.sh" | sed "s#/tmp/hetna-#$T/#g; /^trap /d; s#^prioridad_sesion() .*#prioridad_sesion() { true; }#"
  echo 'CODIGO_ABORTO=1; [ -f truena ] && abortar "truena el build"'
  echo "echo \"\$despues\" > '$T/publicado'"
  grep 'hetna-desplegado' "$R/desplegar.sh"
} > src/scripts/desplegar.sh
git -C src add -A && git -C src commit -qm inicio
git clone -q src srv

mal=0
cambio() { ( cd src && echo "$1" >> archivo && eval "${2:-true}" && git add -A && git commit -qm "$1" ); }
vuelta() { ( cd srv && bash scripts/auto-desplegar.sh ) >> salida; }
espera() { # espera "qué" <valor real> <valor esperado>
  if [ "$2" = "$3" ]; then echo "✓ $1"; else echo "✗ $1 (salió $2, se esperaba $3)"; mal=1; fi
}
al_dia() { [ "$(cat publicado)" = "$(git -C src rev-parse HEAD)" ] && echo si || echo no; }

cambio dos; vuelta
espera "un cambio nuevo se publica" "$(al_dia)" si

cambio tres
( flock 9; sleep 2 ) 9> desplegar.lock &
sleep 0.3; vuelta
( cd srv && bash scripts/desplegar.sh >/dev/null 2>&1 ); espera "desplegar.sh dice que está ocupado" $? 75
espera "con otro despliegue en marcha, espera" "$(al_dia)" no
wait; vuelta
espera "y lo publica en la siguiente vuelta" "$(al_dia)" si

cambio cuatro; git -C srv pull -q; vuelta
espera "un git pull a mano no lo confunde" "$(al_dia)" si

cambio cinco; echo z >> srv/archivo; vuelta; vuelta
espera "con cambios sin guardar no publica" "$(al_dia)" no
espera "y avisa una sola vez" "$(grep -c '⚠️' telegram)" 1
git -C srv checkout -q archivo; vuelta
espera "al arreglarlo se publica solo" "$(al_dia)" si

cambio seis "touch truena"; vuelta; vuelta
espera "si truena el build no insiste con el mismo commit" "$(grep -c '❌' telegram)" 1
cambio siete "rm truena"; vuelta
espera "y publica con el siguiente" "$(al_dia)" si

antes="$(wc -l < salida)"; vuelta
espera "al día, no hace nada" "$(wc -l < salida)" "$antes"

# El horario de madrugada (HETNA_HORA finge la hora)
unset HETNA_VENTANA
cambio ocho; HETNA_HORA=1200 vuelta; antes="$(wc -l < salida)"; HETNA_HORA=0159 vuelta; HETNA_HORA=0241 vuelta
espera "de día no publica" "$(al_dia)" no
espera "y lo anota una sola vez" "$(wc -l < salida)" "$antes"
HETNA_HORA=0209 vuelta
espera "de madrugada sí publica" "$(al_dia)" si

[ "$mal" -eq 0 ] || { cat salida; exit 1; }
