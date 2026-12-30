#!/usr/bin/env bash
#
# Despliega hetnacnc.com desde main. Un solo comando, siempre el mismo.
#
# Por qué existe: el 19 de octubre el sitio se cayó tres veces en una tarde.
# Ninguna falla fue del código que se estaba publicando. Fueron secuencias
# improvisadas -- un build que faltó, una rama que no era, un pull que se
# abortó a medias y nadie leyó. Este guion hace siempre los mismos pasos en
# el mismo orden, y se detiene en el primero que falle en vez de seguir.
#
# Las tres reglas que lo gobiernan:
#
#   1. Sólo despliega desde main. Si el servidor está en otra rama, se para.
#   2. Sólo avanza en línea recta (--ff-only). Si el servidor tiene commits
#      propios, se para y lo dice -- nunca mezcla a tus espaldas, que es
#      justo como se formaron las tres ramas divergentes.
#   3. Si el build falla, NO reinicia nada. El sitio se queda sirviendo lo
#      que ya tenía, que funciona.
#
# Uso, en el VPS (srv2007412). El repo vive aquí:
#
#   cd /root/hetnacnc
#   ./scripts/desplegar.sh
#
# La comprobación final reintenta hasta 150 segundos antes de darse por
# vencida. Si la máquina está cargada y hace falta más, se le sube:
#
#   DESPLIEGUE_ESPERA=300 ./scripts/desplegar.sh
#
# Desde /root a secas falla con "not a git repository": hay que entrar primero.
# No hace falta empujar nada desde el servidor -- el guion hace el pull de main
# él solo.
#
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"

RAMA_ESPERADA="main"
SITIO="${SITIO_URL:-https://hetnacnc.com}"

rojo()  { printf '\033[31m%s\033[0m\n' "$*"; }
verde() { printf '\033[32m%s\033[0m\n' "$*"; }
paso()  { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

# Con qué código se sale al abortar. scripts/auto-desplegar.sh lo usa para saber
# si vale la pena reintentar el mismo commit:
#   75  otro despliegue tiene el candado: ni empezó, se reintenta
#   78  el servidor no está listo (otra rama, cambios sin guardar…): ni empezó
#   1   falló ya construyendo o publicando: el mismo commit volvería a fallar
CODIGO_ABORTO=78
abortar() {
  rojo "✗ $1"
  [ $# -gt 1 ] && printf '\n  %s\n' "$2"
  exit "$CODIGO_ABORTO"
}

# Un solo despliegue a la vez. El 11 de noviembre dos despliegues se pisaron:
# uno construía en la carpeta que el otro ya estaba sirviendo y el sitio quedó
# sin sus archivos JavaScript. El candado se suelta solo al terminar el guion.
exec 9>/tmp/hetna-desplegar.lock
flock -n 9 || CODIGO_ABORTO=75 abortar "Ya hay otro despliegue corriendo." \
  "Espera a que termine; para verlo: ps aux | grep desplegar | grep -v grep"

# --- Que el sitio no se aliente mientras se construye ---
#
# El build corre en la misma máquina que la tienda y el API. El 22 dic 2026, con
# un despliegue al parecer en marcha, las páginas tardaban de 4 a 10 s.
#
# `nice` solo NO basta: Linux reparte el procesador por sesión (autogroup), y el
# build (SSH o cron) y el sitio (pm2) están en sesiones distintas. Medido con el
# sitio exigido: 65 % del procesador sin nada, 64 % con nice, 99 % bajando la
# sesión completa. Por eso se bajan las dos cosas, y al terminar se regresa.
# Nada de esto detiene el despliegue si el sistema no lo permite.
prioridad_sesion() { { echo "$1" > /proc/self/autogroup; } 2>/dev/null || true; }

# La prioridad tampoco bastó: el 29 dic 2026, mientras se construía, el API tardó
# más de 5 s por consulta y las páginas de 10 a 35 s. La prioridad sólo reparte
# dentro del mismo grupo de systemd (con Docker en la máquina, SSH, cron y pm2
# suelen quedar en grupos distintos), y `ionice` no hace nada en muchos discos
# virtuales. Un tope sí vale siempre: a la construcción se le quita un procesador
# completo, que queda libre para la tienda, el API y la base de datos. Tarda más
# en publicarse, pero los clientes no lo sienten.
# DESPLIEGUE_PROCESADOR=150 cambia el tope (100 = un procesador); 0 lo quita.
FRENO=()
procesadores="$(nproc 2>/dev/null || echo 1)"
tope_cpu="${DESPLIEGUE_PROCESADOR:-$(( procesadores > 1 ? (procesadores - 1) * 100 : 70 ))}"
if [[ "$tope_cpu" =~ ^[1-9][0-9]*$ ]] \
  && systemd-run --no-ask-password --scope --quiet --collect -p "CPUQuota=${tope_cpu}%" true >/dev/null 2>&1; then
  FRENO=(systemd-run --no-ask-password --scope --quiet --collect -p "CPUQuota=${tope_cpu}%")
fi
FRENO+=(nice -n 15)
if ionice -c3 true 2>/dev/null; then FRENO+=(ionice -c3); fi
despacio() { "${FRENO[@]}" "$@"; }

# Anota cada 5 s, mientras se construye, cuánto tarda el sitio en contestar y
# cómo está la máquina; al terminar lo dice en un renglón. Sólo lee.
MEDICION="" MEDIDOR=""
medir_empieza() {
  MEDICION="$(mktemp 2>/dev/null)" || { MEDICION=""; return 0; }
  # 9>&-: si no, el medidor se quedaría con el candado del despliegue
  (
    set +e
    while :; do
      t="$(LC_ALL=C curl -s -o /dev/null -w '%{time_total}' --max-time 20 http://127.0.0.1:3000/robots.txt 2>/dev/null)" || t=falla
      # Sin llave publicable responde 400: alcanza para saber si el API atiende
      a="$(LC_ALL=C curl -s -o /dev/null -w '%{time_total}' --max-time 20 http://127.0.0.1:9000/store/regions 2>/dev/null)" || a=falla
      awk -v t="${t:-falla}" -v a="${a:-falla}" '
        /^MemTotal:/ { mt = $2 } /^MemAvailable:/ { ma = $2 } /^SwapTotal:/ { st = $2 } /^SwapFree:/ { sf = $2 }
        /^cpu / { for (i = 2; i <= 9; i++) c += $i; robo = $9 }
        END { printf "%s %d %d %d %.0f %.0f %s\n", t, ma / 1024, mt / 1024, (st - sf) / 1024, robo, c, a }
      ' /proc/meminfo /proc/stat >> "$MEDICION" 2>/dev/null
      sleep 5
    done
  ) 9>&- >/dev/null 2>&1 &
  MEDIDOR=$!
}
medir_termina() {
  [ -n "$MEDIDOR" ] && { kill "$MEDIDOR"; wait "$MEDIDOR"; } 2>/dev/null
  MEDIDOR=""
  [ -n "$MEDICION" ] || return 0
  LC_ALL=C sort -g "$MEDICION" 2>/dev/null | LC_ALL=C awk '
    $1 == "falla" { fallas++ } $1 != "falla" { v[++n] = $1 }
    $7 == "falla" { mudo++ } $7 != "falla" { if ($7 + 0 > api) api = $7 + 0; if ($7 + 0 > 2) lentas++ }
    { if (!m || $2 < m) m = $2; mt = $3; if ($4 > sw) sw = $4
      if (!c0 || $6 < c0) { c0 = $6; r0 = $5 } if ($6 > c1) { c1 = $6; r1 = $5 } }
    END {
      if (!NR) exit
      robo = (c1 > c0) ? 100 * (r1 - r0) / (c1 - c0) : 0
      printf "   medición: "
      if (n) printf "el sitio contestó en %.2f s (lo normal) y %.2f s (lo peor)", v[int((n + 1) / 2)], v[n]
      if (n && fallas) printf "; "
      if (fallas) printf "%d de %d veces no contestó", fallas, NR
      printf " · el API, %.2f s lo peor (%d de %d veces pasó de 2 s y %d no contestó)", api, lentas, NR, mudo
      printf " · memoria libre mínima %d de %d MB · swap %d MB · procesador que quitó el proveedor %.0f %%\n", m, mt, sw, robo
    }' || true
  rm -f "$MEDICION"; MEDICION=""
}
# También si el build falla o se cancela: ni medidor suelto ni sesión lenta
trap 'medir_termina || true; ensayo_termina || true; prioridad_sesion 0' EXIT

# --- La tienda nueva se ensaya en un puerto privado antes de publicarla ---
#
# El 22 dic 2026, al cambiar de versión: un archivo dio 502 y, durante unos 10
# minutos, el inicio tardó hasta 25 s, porque la tienda nueva arrancaba vacía y
# armaba el catálogo y las fotos mientras atendía clientes. Ahora eso se hace
# antes, en 127.0.0.1:3001 y con prioridad baja; lo que arma queda en su carpeta
# (cache/) y al publicarla ya está hecho.
PUERTO_ENSAYO="${DESPLIEGUE_PUERTO_ENSAYO:-3001}"
ENSAYO=""
GALLETA_ENSAYO='Cookie: _medusa_cache_id=despliegue; hetna_lang=es'
ensayo_empieza() {
  ( cd apps/storefront && exec "${FRENO[@]}" node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$PUERTO_ENSAYO" ) \
    9>&- > /tmp/hetna-ensayo.log 2>&1 &
  ENSAYO=$!
}
ensayo_termina() {
  [ -n "$ENSAYO" ] || return 0
  { kill "$ENSAYO"; wait "$ENSAYO"; } 2>/dev/null
  ENSAYO=""
}

# Espera a que una tienda conteste 200 en /mx: espera_tienda <puerto> <segundos>
espera_tienda() {
  local desde codigo
  desde="$(date +%s)"
  while :; do
    codigo="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 -H "$GALLETA_ENSAYO" "http://127.0.0.1:$1/mx" 2>/dev/null || true)"
    [ "$codigo" = "200" ] && return 0
    [ $(( $(date +%s) - desde )) -ge "$2" ] && { echo "   (contestó ${codigo:-000})"; return 1; }
    sleep 1
  done
}

# Si la tienda nueva no contesta, se anota cómo estaba ANTES de apagarla: el
# 30 dic 2026 el reload falló, se prendió desde cero y no quedó nada que mirar.
# Sólo lee, y nada de esto puede detener el despliegue.
anota_tienda_caida() {
  (
    set +e +o pipefail
    echo "   -- cómo estaba a las $(date +%T) --"
    timeout 10 pm2 jlist 2>/dev/null | timeout 10 node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{for(const p of JSON.parse(d.slice(d.indexOf("[{"))))if(/^hetna-/.test(p.name))console.log(`${p.name}: ${p.pm2_env.status}, ${p.pm2_env.restart_time} reinicios, ${Math.round(p.monit.memory/1048576)} MB, ${p.monit.cpu} % de procesador`)}catch{console.log("pm2 no contestó")}})'
    echo "robots.txt: $(curl -s -o /dev/null -w '%{http_code} en %{time_total} s' --max-time 5 http://127.0.0.1:3000/robots.txt)"
    if command -v bun >/dev/null 2>&1; then JS=bun; else JS=node; fi
    timeout 30 "$JS" scripts/donde-se-atoro.mjs 2>&1 | cut -c1-400
    uptime
    free -m | head -3
    ps -eo pid,pcpu,pmem,etimes,comm --sort=-pcpu | head -6
    for bitacora in "${PM2_HOME:-$HOME/.pm2}"/logs/hetna-web-*.log; do
      [ -n "$(find "$bitacora" -mmin -10 2>/dev/null)" ] && { echo "$bitacora:"; tail -n 15 "$bitacora" | cut -c1-200; }
    done
    echo "   -- fin --"
  ) 2>&1 | sed 's/^/     /' || true
}

# --- Cómo corre la tienda en pm2 ---
#
# En modo "cluster" pm2 prende la versión nueva y sólo entonces apaga la
# anterior: nadie se queda sin respuesta. En modo "fork" (como estaba) la apaga
# primero. Medido con 1,700 peticiones seguidas durante el cambio: 146 fallas en
# fork, 0 en cluster.
dato_tienda() { # dato_tienda exec_mode | status
  pm2 jlist 2>/dev/null | DATO="$1" node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{const p=JSON.parse(d.slice(d.indexOf("[{"))).find(x=>x.name==="hetna-web");process.stdout.write(String((p&&p.pm2_env[process.env.DATO])||""))}catch{}})' || true
}
# Las variables que el proceso de la tienda tiene en pm2 (en memoria; ni se
# imprimen ni se guardan). Se leen antes de tocarlo: si algo falla y hay que
# prenderla otra vez, no se pierde ninguna.
VARIABLES_TIENDA=""
variables_tienda() {
  pm2 jlist 2>/dev/null | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const v={};try{const p=JSON.parse(d.slice(d.indexOf("[{"))).find(x=>x.name==="hetna-web");for(const [k,x] of Object.entries((p&&p.pm2_env&&p.pm2_env.env)||{}))if(typeof x==="string")v[k]=x}catch{}process.stdout.write(Buffer.from(JSON.stringify(v)).toString("base64"))})' || true
}
# Prende la tienda desde cero, con esas variables y las de esta sesión.
prender_tienda() { # prender_tienda cluster | fork
  MODO="$1" VARIABLES="$VARIABLES_TIENDA" node -e '
    const { spawnSync } = require("child_process")
    let antes = {}
    try { antes = JSON.parse(Buffer.from(process.env.VARIABLES || "", "base64").toString()) } catch {}
    for (const k of ["PM2_USAGE", "NODE_APP_INSTANCE", "PM2_INTERACTOR_PROCESSING", "unique_id", "INIT_CWD"]) delete antes[k]
    const env = { ...antes, ...process.env }
    delete env.MODO
    delete env.VARIABLES
    spawnSync("pm2", ["delete", "hetna-web"], { env, stdio: "ignore" })
    const args = process.env.MODO === "cluster"
      ? ["start", "node_modules/next/dist/bin/next", "--name", "hetna-web", "-i", "1", "--kill-timeout", "15000", "--", "start"]
      : ["start", "bun run start", "--name", "hetna-web", "--kill-timeout", "15000"]
    process.exit(spawnSync("pm2", args, { env, cwd: "apps/storefront", stdio: ["ignore", "ignore", "inherit"] }).status ?? 1)
  ' 9>&-
}

# --- 1. ¿Estamos donde debemos? ---

paso "Revisando el estado del repositorio"

rama="$(git branch --show-current)"
if [ "$rama" != "$RAMA_ESPERADA" ]; then
  abortar "El servidor está en la rama '$rama', no en '$RAMA_ESPERADA'." \
    "Producción vive en $RAMA_ESPERADA. Cámbiate con: git checkout $RAMA_ESPERADA"
fi

# Archivos que el propio build reescribe en cada corrida. Están rastreados en
# git, así que después de construir el árbol siempre queda "sucio" por ellos --
# si contaran como cambios, este guion bloquearía todos los despliegues desde
# el segundo. No son trabajo de nadie: se regeneran solos.
GENERADOS=(
  "packages/api/.mercur/routes.d.ts"
  # `bun install` reescribe el lockfile en el servidor (los parches de Mercur
  # le cambian entradas): se descarta antes de instalar, nunca es trabajo.
  "bun.lock"
)

sucios="$(git status --porcelain --untracked-files=no)"
for g in "${GENERADOS[@]}"; do
  sucios="$(printf '%s\n' "$sucios" | grep -v -F -- "$g" || true)"
done
sucios="$(printf '%s' "$sucios" | sed '/^[[:space:]]*$/d')"

if [ -n "$sucios" ]; then
  printf '%s\n' "$sucios"
  abortar "Hay cambios sin guardar en el servidor." \
    "Guárdalos con un commit o descártalos antes de desplegar. Editar archivos directo en el servidor es como empiezan las ramas divergentes."
fi

# Los generados se descartan para que el avance en línea recta no choque con
# ellos. Van a volver a escribirse en el build de más abajo.
for g in "${GENERADOS[@]}"; do
  git checkout -- "$g" 2>/dev/null || true
done

# --- 2. Traer lo nuevo, sin mezclar nunca ---

paso "Trayendo $RAMA_ESPERADA"

# Al rearrancar con la versión nueva (abajo) se conserva el commit de antes
antes="${HETNA_ANTES:-$(git rev-parse HEAD)}"
git fetch origin "$RAMA_ESPERADA"

if ! git merge-base --is-ancestor HEAD "origin/$RAMA_ESPERADA"; then
  abortar "El servidor tiene commits que no están en origin/$RAMA_ESPERADA." \
    "Eso es una rama divergente. Súbelos (git push origin $RAMA_ESPERADA) o descártalos; no los mezcles aquí."
fi

git merge --ff-only "origin/$RAMA_ESPERADA"
despues="$(git rev-parse HEAD)"

if [ "$antes" = "$despues" ]; then
  echo "   Ya estaba al día en $(git log --oneline -1)"
else
  echo "   $(git rev-list --count "$antes..$despues") commit(s) nuevos:"
  # -10 en git log y no `| head -10`: con pipefail, head cerraba el tubo,
  # git log moría por SIGPIPE y el guion se salía en silencio sin construir
  # (pasó el 21 nov 2026 con 17 commits nuevos).
  git log --oneline -10 "$antes..$despues" | sed 's/^/     /'
fi

# Si lo nuevo trae cambios a este mismo guion, se vuelve a arrancar con la
# versión nueva: bash ya tenía leída la vieja y seguiría corriéndola (pasó el
# 27 nov 2026: el paso 8 nuevo no corrió en el despliegue que lo trajo). Se
# suelta el candado para que la versión nueva lo pueda tomar.
if [ "$antes" != "$despues" ] && [ -z "${HETNA_REARRANQUE:-}" ] \
  && ! git diff --quiet "$antes" "$despues" -- scripts/desplegar.sh; then
  echo "   desplegar.sh cambió: sigo con la versión nueva"
  flock -u 9; exec 9>&-
  HETNA_REARRANQUE=1 HETNA_ANTES="$antes" exec bash "$RAIZ/scripts/desplegar.sh" "$@"
fi

# --- 3. Construir. Si truena, aquí se acaba. ---

CODIGO_ABORTO=1

prioridad_sesion 15
# Si las fotos del despliegue anterior siguen optimizándose, se dejan: éste las
# retoma al final, y así no compiten las dos cosas por la máquina.
pkill -f 'scripts/calentar-fotos.mjs' 2>/dev/null || true

paso "Revisando que no falte ningún import de componente"
# Barato y antes de todo lo demás: este repo publica con
# `typescript: { ignoreBuildErrors: true }`, así que un <Componente> sin
# importar compila y tumba la página al dibujarla. Ya pasó una vez.
node scripts/revisar-jsx.mjs

paso "Instalando dependencias"
# El lockfile bueno es el de GitHub: si la corrida anterior lo tocó, se vuelve
# a dejar como viene del repositorio antes de instalar.
git checkout -- bun.lock 2>/dev/null || true
despacio bun install

# Relieves con "Profundidad con IA" (packages/api/src/lib/relieve-ia): modelo
# Depth Anything V2 Small (Apache-2.0, ~95 MB), versión fija y revisada por su
# huella. Se baja una sola vez; si falla, sólo avisa y el relieve sigue por brillo.
MODELO_IA="${RELIEVE_IA_MODELO:-$HOME/.hetna/modelos/depth-anything-v2-small.onnx}"
MODELO_IA_SHA="afb6a5c28f3b6bf1618c6e43f02073ef9dfdc70e937502d51603e57b0a1df10c"
MODELO_IA_URL="https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model.onnx"
if ! { [ -f "$MODELO_IA" ] && echo "$MODELO_IA_SHA  $MODELO_IA" | sha256sum -c --status 2>/dev/null; }; then
  paso "Bajando el modelo de IA para relieves (una sola vez)"
  mkdir -p "$(dirname "$MODELO_IA")"
  if curl -fsSL --retry 3 -o "$MODELO_IA.tmp" "$MODELO_IA_URL" && echo "$MODELO_IA_SHA  $MODELO_IA.tmp" | sha256sum -c --status; then
    mv "$MODELO_IA.tmp" "$MODELO_IA" && verde "✓ Modelo de IA listo"
  else
    rm -f "$MODELO_IA.tmp"
    rojo "   ⚠ No se pudo bajar el modelo de IA: el relieve sigue por brillo hasta la próxima vez"
  fi
fi

# La Fábrica de contenido (Marketing HETNA) arma los videos con FFmpeg. Si el
# servidor no lo tiene, se instala una sola vez. Si no se puede, sólo avisa:
# el resto del sitio no depende de esto.
if ! command -v ffmpeg >/dev/null 2>&1; then
  paso "Instalando FFmpeg (videos de la Fábrica de contenido)"
  (apt-get install -y ffmpeg >/dev/null 2>&1 || (apt-get update >/dev/null 2>&1 && apt-get install -y ffmpeg >/dev/null 2>&1)) \
    && verde "✓ FFmpeg instalado" \
    || printf '\033[33m%s\033[0m\n' "No se pudo instalar FFmpeg; los cortos de video no se producirán hasta instalarlo (apt-get install -y ffmpeg)."
fi

# Licitaciones de gobierno: ComprasMX no tiene API abierta, así que el job
# diario abre su sitio público con un navegador sin ventana (Chromium de
# playwright-core). Se instala una sola vez. Si no se puede, sólo avisa:
# lo demás del sitio no depende de esto.
# Va en /opt/ms-playwright para que lo encuentre el proceso de la API sin
# importar con qué usuario corra.
export PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright
if ! ls /opt/ms-playwright/chromium_headless_shell-* >/dev/null 2>&1 && ! ls /opt/ms-playwright/chromium-* >/dev/null 2>&1; then
  paso "Instalando el navegador para licitaciones de gobierno (Chromium)"
  # Ruta directa: playwright-core no deja hacer require.resolve de su cli.js
  PW_CLI=""
  for c in "$RAIZ/packages/api/node_modules/playwright-core/cli.js" "$RAIZ/node_modules/playwright-core/cli.js"; do
    [ -f "$c" ] && PW_CLI="$c" && break
  done
  if [ -n "$PW_CLI" ] && node "$PW_CLI" install --with-deps chromium >/dev/null 2>&1; then
    chmod -R a+rX /opt/ms-playwright 2>/dev/null || true
    verde "✓ Chromium instalado"
  else
    printf '\033[33m%s\033[0m\n' "No se pudo instalar Chromium; las licitaciones de gobierno no se actualizarán hasta instalarlo."
  fi
fi

# Voz de respaldo para los videos (Piper, licencia MIT, corre en CPU): si
# RunPod no responde, la voz se hace aquí. Voces es_MX y en_US. Si no se puede
# descargar, sólo avisa. (Autorizado por el dueño el 11 nov 2026.)
PIPER_DIR=/opt/piper
if [ ! -x "$PIPER_DIR/piper/piper" ]; then
  paso "Instalando la voz de respaldo (Piper)"
  mkdir -p "$PIPER_DIR/voces" \
    && curl -fsSL https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_x86_64.tar.gz | tar -xz -C "$PIPER_DIR" \
    && verde "✓ Piper instalado" \
    || printf '\033[33m%s\033[0m\n' "No se pudo instalar Piper; los videos usarán sólo la voz de RunPod."
fi
if [ -x "$PIPER_DIR/piper/piper" ]; then
  for v in es/es_MX/claude/high/es_MX-claude-high en/en_US/lessac/medium/en_US-lessac-medium; do
    f="$PIPER_DIR/voces/$(basename "$v").onnx"
    if [ ! -s "$f" ]; then
      curl -fsSL -o "$f" "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/$v.onnx" \
        && curl -fsSL -o "$f.json" "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/$v.onnx.json" \
        && verde "✓ Voz $(basename "$v")" || { rm -f "$f"; printf '\033[33m%s\033[0m\n' "No se pudo bajar la voz $(basename "$v")."; }
    fi
  done
fi

# Videos animados de la Fábrica (HyperFrames, Apache-2.0) + Chrome sin pantalla
# para hacerlos. HyperFrames queda en /opt/hyperframes y Chrome en ~/.cache/hyperframes, fuera del sitio. Los videos se
# hacen uno a la vez con prioridad mínima; si esto no se instala, la Fábrica
# sigue con los videos de FFmpeg. (Chrome autorizado por el dueño el 11 nov 2026.)
HF_DIR=/opt/hyperframes
HF_VERSION=0.8.217
# Plan B si no se puede bajar el Chrome de HyperFrames: Google Chrome estable
# (.deb oficial; apt instala solo sus librerías). Deja la ruta en chrome-path.
hf_chrome_google() {
  local deb=/tmp/google-chrome-stable.deb
  curl -fsSL -o "$deb" https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb >>"$HF_LOG" 2>&1 \
    && apt-get install -y "$deb" >>"$HF_LOG" 2>&1 \
    && command -v google-chrome-stable >/dev/null 2>&1 \
    && command -v google-chrome-stable > "$HF_DIR/chrome-path"
  local r=$?
  rm -f "$deb"
  return $r
}
# Nada de aquí puede detener el despliegue: si falla, sólo avisa y la Fábrica sigue con FFmpeg.
if [ "$(cat "$HF_DIR/.version" 2>/dev/null)" != "$HF_VERSION" ]; then
  paso "Instalando HyperFrames $HF_VERSION y Chrome (videos animados)"
  mkdir -p "$HF_DIR"
  HF_LOG="$HF_DIR/instalacion.log"
  HF_CHROME=""
  HF_PASO="librerías"
  : > "$HF_LOG"
  # Librerías de Chrome sin pantalla. Una por una: en Ubuntu 24 varias se llaman
  # con "t64" al final (libatk1.0-0t64…) y si se piden juntas y una no existe,
  # no se instala ninguna.
  apt-get update >>"$HF_LOG" 2>&1 || true
  for pkg in libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2 libatspi2.0-0 libxshmfence1 fonts-liberation; do
    apt-get install -y "$pkg" >>"$HF_LOG" 2>&1 || apt-get install -y "${pkg}t64" >>"$HF_LOG" 2>&1 || echo "falta librería: $pkg" >>"$HF_LOG"
  done
  if HF_PASO="npm" \
    && (cd "$HF_DIR" && { [ -f package.json ] || echo '{"name":"hetna-hyperframes","private":true}' > package.json; } \
      && npm install --no-audit --no-fund --omit=dev "hyperframes@$HF_VERSION" gsap@3.15.0 >>"$HF_LOG" 2>&1) \
    && HF_PASO="descargar Chrome" \
    && { rm -f "$HF_DIR/chrome-path"; \
         (cd "$HF_DIR" && HF_CLI_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 node_modules/.bin/hyperframes browser ensure >>"$HF_LOG" 2>&1) \
         || { echo "== plan B: Google Chrome estable ==" >>"$HF_LOG"; hf_chrome_google; }; } \
    && HF_PASO="arrancar Chrome" \
    && HF_CHROME="$(cat "$HF_DIR/chrome-path" 2>/dev/null || (cd "$HF_DIR" && HF_CLI_TELEMETRY_DISABLED=1 node_modules/.bin/hyperframes browser path 2>>"$HF_LOG" | tail -1))" \
    && [ -n "$HF_CHROME" ] \
    && "$HF_CHROME" --headless=new --no-sandbox --version >>"$HF_LOG" 2>&1; then
    echo "$HF_VERSION" > "$HF_DIR/.version"
    verde "✓ HyperFrames y Chrome listos ($HF_CHROME)"
  else
    printf '\033[33m%s\033[0m\n' "✗ No se pudo instalar HyperFrames/Chrome (paso: $HF_PASO); los videos seguirán con FFmpeg. Detalle: $HF_LOG"
    if [ -n "$HF_CHROME" ] && [ -x "$HF_CHROME" ]; then
      ldd "$HF_CHROME" 2>/dev/null | grep "not found" | sed 's/^/✗ Chrome necesita: /' | head -8 || true
    fi
    grep -aiE "falta librería|npm ERR|error|fail|denied|timed out|ENOTFOUND|ECONN" "$HF_LOG" 2>/dev/null | tail -6 | sed 's/^/✗ /' || true
  fi
fi

paso "Construyendo (si esto falla, el sitio NO se toca)"
# La tienda se construye en la carpeta que NO está sirviendo (.next-a o
# .next-b) y se cambia de carpeta al reiniciar. Antes se construía encima de
# .next mientras el sitio la usaba: se caían páginas durante el build y a veces
# el build mismo tronaba con "ENOENT pages-manifest.json".
DIST_ACTUAL="$(cat apps/storefront/.dist-actual 2>/dev/null || echo .next)"
# La carpeta que de verdad sirve la tienda es la del proceso de pm2, no la del
# archivo (un reinicio a mano puede cambiar una sin la otra). Si no coinciden
# manda pm2: construir encima de la carpeta en uso borra los archivos que el
# sitio está sirviendo.
DIST_PM2="$(pm2 jlist 2>/dev/null | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{const p=JSON.parse(d).find(x=>x.name==="hetna-web");const e=(p&&p.pm2_env)||{};process.stdout.write(e.NEXT_DIST_DIR||(e.env&&e.env.NEXT_DIST_DIR)||"")}catch{}})' || true)"
if [ -n "$DIST_PM2" ] && [ "$DIST_PM2" != "$DIST_ACTUAL" ]; then
  rojo "   ! .dist-actual decía $DIST_ACTUAL pero la tienda sirve desde $DIST_PM2: se usa $DIST_PM2"
  DIST_ACTUAL="$DIST_PM2"
fi
if [ "$DIST_ACTUAL" = ".next-a" ]; then DIST_NUEVA=".next-b"; else DIST_NUEVA=".next-a"; fi
rm -rf "apps/storefront/$DIST_NUEVA"
export NEXT_DIST_DIR="$DIST_NUEVA"
echo "   tienda: sirviendo desde $DIST_ACTUAL, construyendo en $DIST_NUEVA"
# turbo construye a la vez el panel, el de vendedores y la tienda. Medido el 22
# dic 2026: juntos piden 6.9 GB de memoria; el más pesado solo, 3.7 GB. Si no
# sobra memoria la máquina se pone a usar el disco y todo se alenta, así que con
# menos de 10 GB libres van uno por uno (tarda más, pero no lo sienten los
# clientes). DESPLIEGUE_A_LA_VEZ=2 lo fija a mano.
libre_mb="$(awk '/^MemAvailable:/ { printf "%d", $2 / 1024 }' /proc/meminfo 2>/dev/null || true)"
a_la_vez="${DESPLIEGUE_A_LA_VEZ:-}"
[ -n "$a_la_vez" ] || { [ "${libre_mb:-0}" -lt 10000 ] && a_la_vez=1 || a_la_vez=10; }
echo "   memoria libre: ${libre_mb:-?} MB; paquetes a la vez: $a_la_vez; tope de procesador: $([ "${FRENO[0]}" = systemd-run ] && echo "${tope_cpu} de ${procesadores}00 %" || { [ "$tope_cpu" = 0 ] && echo "quitado" || echo "no se pudo poner"; })"
medir_empieza
despacio bun run build --concurrency="$a_la_vez"
medir_termina || true
# Las fotos ya optimizadas (AVIF/WebP de /_next/image) viven en <dist>/cache/images.
# Al construir en la otra carpeta se perdían en cada despliegue y el primer
# visitante de cada producto esperaba a que el servidor las volviera a hacer
# (hasta 3 s por foto en el catálogo). Se copian a la carpeta nueva.
if [ -d "apps/storefront/$DIST_ACTUAL/cache/images" ]; then
  mkdir -p "apps/storefront/$DIST_NUEVA/cache"
  cp -a "apps/storefront/$DIST_ACTUAL/cache/images" "apps/storefront/$DIST_NUEVA/cache/" 2>/dev/null \
    && verde "   ✓ fotos optimizadas conservadas" || rojo "   ! no se pudieron copiar las fotos optimizadas (se rehacen solas)"
fi

# Los archivos de las páginas (JavaScript y estilos) llevan su huella en el
# nombre. Quien ya tiene una página abierta sigue pidiendo los de la versión
# anterior: se guardan los de los últimos 2 días para que no le den 404.
if [ -d "apps/storefront/$DIST_ACTUAL/static" ]; then
  (cd "apps/storefront/$DIST_ACTUAL" && find static -type f -mtime -2 -print0 \
    | xargs -0 -r cp -a -n --parents -t "$RAIZ/apps/storefront/$DIST_NUEVA") 2>/dev/null || true
fi

# --- 4. Base de datos ---

paso "Aplicando migraciones"
(cd packages/api && ./node_modules/.bin/medusa db:migrate)

# La base del foro va aparte (HETNA_FORO_DB, en Supabase). Corre sólo las
# migraciones de infra/foro que falten. Si la base del foro no responde, avisa
# y sigue: el sitio no se queda sin publicar por el foro.
paso "Aplicando migraciones del foro"
node scripts/migrar-foro.mjs --suave

# --- 5. Reiniciar, ya con todo verificado ---

paso "Reiniciando los procesos"
# Primero el API y, sólo cuando ya contesta, la tienda. Antes se reiniciaban
# juntos: la tienda queda lista en ~1 s pero Medusa tarda decenas de segundos,
# y en ese hueco cada página que pide datos daba 500 ("fetch failed" y
# "la API no contestó al pedir las regiones" en pm2 logs hetna-web). Lo
# detectó la prueba k6 del 11 de noviembre: 11 de 14 productos con 500/502.
# Así la tienda vieja sigue sirviendo (con lo que tenga en caché) y la nueva
# arranca con el API ya arriba.
#
# --kill-timeout: pm2 esperaba sólo 1.6 s (su valor por omisión) antes de
# matar el proceso a la fuerza. Next y Medusa, al recibir SIGINT, dejan de
# aceptar conexiones y terminan las peticiones en curso; si pm2 los mata antes,
# esa página llega cortada (el "sin respuesta" de la medición k6 del 11 nov a
# las 20:30:55). Con 15 s terminan y salen solos; sólo tardan más si hay
# peticiones pendientes. pm2 guarda el valor en el proceso.
#
# Si nada del API cambió desde la última vez que se reinició (código, paneles,
# dependencias ni sus .env), se deja como está: reiniciarlo deja decenas de
# segundos sin carrito, cuentas ni pagos. DESPLIEGUE_API=1 lo obliga.
huella_api() {
  {
    git rev-parse HEAD:packages HEAD:apps/admin HEAD:apps/vendor HEAD:package.json HEAD:bun.lock
    find packages/api -maxdepth 1 -type f -name '.env*' -print0 | sort -z | xargs -0 -r sha256sum
    # los paneles se sirven del disco, pero su página de entrada se lee al arrancar
    find packages/api/.medusa apps/admin/dist apps/vendor/dist -type f -name '*.html' -print0 2>/dev/null | sort -z | xargs -0 -r sha256sum
  } | sha256sum | cut -d' ' -f1
}
MARCA_API="$(git rev-parse --git-dir)/hetna-api-desplegada"
huella_nueva="$(huella_api || true)"
salud_api="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:9000/health 2>/dev/null || true)"
if [ "${DESPLIEGUE_API:-0}" != "1" ] && [ -n "$huella_nueva" ] && [ "$salud_api" = "200" ] \
  && [ "$(cat "$MARCA_API" 2>/dev/null || true)" = "$huella_nueva" ]; then
  verde "   ✓ El API no cambió: sigue atendiendo, no se reinicia"
else
  rm -f "$MARCA_API"
  pm2 restart hetna-api --update-env --kill-timeout 15000
fi
echo "   esperando a que el API conteste antes de cambiar la tienda…"
inicio_api="$(date +%s)"
while :; do
  codigo_api="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:9000/health 2>/dev/null || true)"
  # /health puede contestar antes de que carguen las rutas de la tienda. Sin
  # llave publicable /store/regions responde 400: eso ya prueba que cargaron.
  if [ "$codigo_api" = "200" ]; then
    codigo_rutas="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:9000/store/regions 2>/dev/null || true)"
    case "$codigo_rutas" in 200|400|401) break ;; *) codigo_api="rutas:${codigo_rutas:-000}" ;; esac
  fi
  [ $(( $(date +%s) - inicio_api )) -ge "${DESPLIEGUE_ESPERA:-150}" ] && break
  sleep 2
done
if [ "$codigo_api" = "200" ]; then
  verde "   ✓ API arriba en $(( $(date +%s) - inicio_api ))s"
  [ -z "$huella_nueva" ] || echo "$huella_nueva" > "$MARCA_API"
else
  rojo "   ✗ El API no contestó (${codigo_api:-000}); se reinicia la tienda de todos modos"
fi

# --- Ensayo: la tienda nueva, en su puerto privado ---
libre_mb="$(awk '/^MemAvailable:/ { printf "%d", $2 / 1024 }' /proc/meminfo 2>/dev/null || true)"
AVISOS="apps/storefront/.avisos-cache"
: > "$AVISOS" 2>/dev/null || true
if [ "${DESPLIEGUE_ENSAYO:-1}" = "0" ]; then
  echo "   ensayo omitido (DESPLIEGUE_ENSAYO=0)"
elif [ "${libre_mb:-0}" -lt 1500 ]; then
  rojo "   ! sólo ${libre_mb:-?} MB de memoria libre: se publica sin ensayar"
elif [ "$codigo_api" != "200" ]; then
  rojo "   ! sin API no se puede ensayar: se publica directo"
else
  paso "Ensayando la tienda nueva (los clientes siguen en la anterior)"
  ensayo_empieza
  if ! espera_tienda "$PUERTO_ENSAYO" 90; then
    tail -5 /tmp/hetna-ensayo.log 2>/dev/null | sed 's/^/     /' || true
    abortar "La tienda nueva no contesta bien. NO se publicó: el sitio sigue con la anterior." \
      "Bitácora: /tmp/hetna-ensayo.log. Para publicar sin ensayo: DESPLIEGUE_ENSAYO=0 bash scripts/desplegar.sh"
  fi
  verde "   ✓ la tienda nueva contesta"
  if command -v bun >/dev/null 2>&1; then JS=bun; else JS=node; fi
  echo "   armando catálogo y fotos (hasta ${DESPLIEGUE_ENSAYO_SEGUNDOS:-240}s)…"
  CALENTAR_BASE="http://127.0.0.1:$PUERTO_ENSAYO" CALENTAR_LIMITE="${DESPLIEGUE_ENSAYO_SEGUNDOS:-240}" CALENTAR_PAUSA="${DESPLIEGUE_ENSAYO_PAUSA:-0.3}" \
    "$JS" scripts/calentar-fotos.mjs "$SITIO" 2>&1 | sed 's/^/   /' || rojo "   ! no se pudo armar todo; se arma con las visitas"
  # Al final, para que sea reciente: deja en disco la copia del catálogo y del menú
  # con la que arranca la tienda nueva (lib/hetna/memo-disco.ts)
  curl -s -o /dev/null --max-time 40 -H "$GALLETA_ENSAYO" "http://127.0.0.1:$PUERTO_ENSAYO/mx/tienda" 2>/dev/null || true
  sleep 1
  ensayo_termina || true
fi
# De aquí en adelante, a velocidad normal
prioridad_sesion 0

paso "Cambiando a la tienda nueva ($(date +%T))"
# NEXT_DIST_DIR va en el entorno: hetna-web arranca ya desde la carpeta nueva
VARIABLES_TIENDA="$(variables_tienda)"
if [ "$(dato_tienda exec_mode)" = "cluster_mode" ] && [ "$(dato_tienda status)" = "online" ]; then
  pm2 reload hetna-web --update-env --kill-timeout 15000 || true
  if espera_tienda 3000 60; then verde "   ✓ cambiada sin apagarla"; else
    rojo "   ! no quedó bien con reload: se prende desde cero"
    anota_tienda_caida
    prender_tienda cluster || true
  fi
else
  echo "   primera vez en modo sin corte: se apaga y se prende (unos segundos, sólo ahora)"
  prender_tienda cluster || true
fi
if ! espera_tienda 3000 60; then
  rojo "   ! la tienda no contesta en modo cluster: se regresa al modo de antes"
  anota_tienda_caida
  prender_tienda fork || true
  espera_tienda 3000 60 || true
fi

# Un cambio de precio o producto hecho durante el ensayo le llegó sólo a la
# tienda anterior: se le repite a la nueva.
if [ -s "$AVISOS" ]; then
  node -e '
    const fs = require("fs"), path = require("path"), dir = "apps/storefront"
    const etiquetas = [...new Set(fs.readFileSync(process.argv[1], "utf8").split("\n").filter(Boolean).flatMap((l) => { try { return JSON.parse(l).tags } catch { return [] } }))]
    let secreto = process.env.REVALIDATE_SECRET || ""
    for (const f of [".env.production.local", ".env.local", ".env.production", ".env"]) {
      if (secreto) break
      try {
        const m = /^\s*(?:export\s+)?REVALIDATE_SECRET\s*=\s*(.*)$/m.exec(fs.readFileSync(path.join(dir, f), "utf8"))
        if (m) secreto = m[1].trim().replace(/^(["\x27])(.*)\1$/, "$2")
      } catch {}
    }
    if (!etiquetas.length || !secreto) process.exit(etiquetas.length ? 1 : 0)
    fetch("http://127.0.0.1:3000/api/revalidate", { method: "POST", headers: { "content-type": "application/json", "x-revalidate-secret": secreto }, body: JSON.stringify({ tags: etiquetas }) })
      .then((r) => { if (!r.ok) throw 0; console.log(`   ✓ ${etiquetas.length} cambio(s) de catálogo hechos durante el ensayo, pasados a la tienda nueva`) })
      .catch(() => process.exit(1))
  ' "$AVISOS" || rojo "   ! no se pudieron pasar los cambios de catálogo del ensayo: vuelve a guardar el producto que hayas cambiado en estos minutos"
fi
# Microcaché de nginx (infra/nginx/CACHE-PAGINAS.md): las copias guardadas
# apuntan a los archivos /_next/static del build anterior y hay que tirarlas,
# pero SÓLO cuando la tienda nueva ya contesta. Mientras Next arranca, esas
# copias son lo único que nginx puede servir; vaciarlas antes dejó 14 s con
# 502/500 en la medición k6 del 11 de noviembre. Si la microcaché no está
# instalada, la carpeta no existe y esto no hace nada.
if [ -d /var/cache/nginx/hetna-paginas ]; then
  inicio_web="$(date +%s)"
  while :; do
    codigo_web="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
      -H 'Cookie: _medusa_cache_id=despliegue; hetna_lang=es' http://127.0.0.1:3000/mx 2>/dev/null || true)"
    [ "$codigo_web" = "200" ] && break
    [ $(( $(date +%s) - inicio_web )) -ge 90 ] && break
    sleep 1
  done
  # Sin root (usuario hetna, docs/seguridad/usuario-sin-root.md) se usa la única
  # regla de sudo que tiene: borrar las copias de esta carpeta.
  # hetna-fichas: segunda zona (inicio, fichas y categorías), desde dic 2026.
  for carpeta in /var/cache/nginx/hetna-paginas /var/cache/nginx/hetna-fichas; do
    [ -d "$carpeta" ] || continue
    if [ "$(id -u)" = 0 ]; then
      find "$carpeta" -type f -delete 2>/dev/null || true
    else
      sudo -n /usr/bin/find "$carpeta" -type f -delete 2>/dev/null || true
    fi
  done
  echo "   microcaché de nginx vaciada (tienda nueva: ${codigo_web:-000} en $(( $(date +%s) - inicio_web ))s)"
fi
echo "$DIST_NUEVA" > apps/storefront/.dist-actual
# Que un reinicio del servidor arranque con la misma carpeta
pm2 save >/dev/null 2>&1 || true

# --- 6. Comprobar que de verdad quedó arriba ---

paso "Comprobando el sitio"

# Se espera a que arranquen reintentando, no con una espera fija.
#
# Antes esto era `sleep 15` y UN intento por ruta. El 24 de octubre dio por
# caído un sitio que estaba perfectamente bien: el API de Medusa tarda más que
# eso en estar listo (carga módulos, enlaces, workflows y subscribers), y ese
# despliegue venía con el build en frío. La comprobación midió antes de tiempo,
# imprimió 500 y 502, y nos mandó a revertir un despliegue bueno.
#
# Una falsa alarma aquí es peor que no comprobar nada: un guion que grita
# "se cayó" cuando no se cayó enseña a desconfiar de él, y entonces el día que
# de verdad se caiga nadie le va a creer. Así que ahora insiste hasta el plazo
# y sólo falla si se le acaba.
ESPERA_MAXIMA="${DESPLIEGUE_ESPERA:-150}"   # segundos
ESPERA_ENTRE=5

fallas=0
# /mx/cam ya no: desde el 28 de octubre redirige (308) a /mx/herramientas-cnc.
# /mx/taller tampoco: desde el 30 de octubre redirige (308) a la página del
# Cotizador, que es la que se revisa ahora, junto con el Laboratorio CAM.
for ruta in "/" "/mx/servicios/cotizador-cnc" "/mx/herramientas-cnc" "/mx/laboratorio-cam"; do
  inicio="$(date +%s)"
  codigo=""
  listo=0

  while :; do
    # `curl` ya escribe 000 cuando no pudo ni conectarse, así que NO se le
    # añade otro con `|| echo`: eso imprimía "000000" y confundía al leerlo.
    # El `|| true` es para que un fallo de curl no aborte el guion (set -e).
    codigo="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$SITIO$ruta" 2>/dev/null || true)"
    [ -n "$codigo" ] || codigo="000"
    # Cualquier 2xx o 3xx es un sitio que responde: 307 es el redirect de
    # idioma o el envío al login, y 308 una dirección que se mudó (el 30 de
    # octubre /mx/taller empezó a dar 308 y el guion dio por caído un sitio
    # que estaba bien). Con el API caído, la tienda da 500, no un redirect.
    if [[ "$codigo" =~ ^[23][0-9][0-9]$ ]]; then
      listo=1
      break
    fi
    transcurrido=$(( $(date +%s) - inicio ))
    if [ "$transcurrido" -ge "$ESPERA_MAXIMA" ]; then
      break
    fi
    # Se dice en qué va, para que una espera larga no parezca un cuelgue.
    echo "   … $ruta → $codigo (reintentando, ${transcurrido}s de ${ESPERA_MAXIMA}s)"
    sleep "$ESPERA_ENTRE"
  done

  if [ "$listo" = "1" ]; then
    verde "   ✓ $ruta → $codigo"
  else
    rojo  "   ✗ $ruta → $codigo (sigue mal después de ${ESPERA_MAXIMA}s)"
    fallas=$((fallas + 1))
  fi
done

# El API se revisa directo, sin pasar por la tienda: así un 500 de la tienda
# se puede distinguir de un API que no levantó.
inicio="$(date +%s)"
while :; do
  codigo="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://127.0.0.1:9000/health 2>/dev/null || true)"
  [ "$codigo" = "200" ] && break
  [ $(( $(date +%s) - inicio )) -ge "$ESPERA_MAXIMA" ] && break
  sleep "$ESPERA_ENTRE"
done
if [ "$codigo" = "200" ]; then
  verde "   ✓ API (127.0.0.1:9000/health) → 200"
else
  rojo  "   ✗ API (127.0.0.1:9000/health) → ${codigo:-000}"
  fallas=$((fallas + 1))
fi

# Los archivos JavaScript de la página, pedidos como los pide un navegador
# (paréntesis codificados, %28/%29). El 11 de noviembre las páginas daban 200
# pero sus archivos 404: este guion dijo "Listo" con el sitio sin JavaScript.
# Requiere infra/nginx/hetna-next-static.conf.
archivos="$(curl -s --max-time 20 -H 'Cookie: _medusa_cache_id=despliegue; hetna_lang=es' "$SITIO/mx" \
  | grep -oE '/_next/static/chunks/[^"\\]+\.js' | sort -u | head -12 || true)"
if [ -z "$archivos" ]; then
  rojo  "   ✗ No se encontraron archivos JavaScript en $SITIO/mx"
  fallas=$((fallas + 1))
else
  malos=0
  for a in $archivos; do
    a="$(printf '%s' "$a" | sed 's/(/%28/g; s/)/%29/g')"
    c="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$SITIO$a" 2>/dev/null || true)"
    [ "$c" = "200" ] || { malos=$((malos + 1)); rojo "   ✗ $c $a"; }
  done
  if [ "$malos" -eq 0 ]; then
    verde "   ✓ archivos JavaScript de la página → 200 ($(echo "$archivos" | wc -l) revisados)"
  else
    fallas=$((fallas + 1))
  fi
fi

if [ "$fallas" -gt 0 ]; then
  rojo ""
  rojo "El sitio no responde bien después de reiniciar."
  echo "  Revisa primero si de verdad hay un error, no sólo un arranque lento:"
  echo "    pm2 logs hetna-web --lines 40 --nostream"
  echo "    pm2 logs hetna-api --lines 40 --nostream"
  echo "  Si los logs NO tienen excepciones, lo más probable es que todavía"
  echo "  estuviera arrancando. Comprueba a mano antes de revertir:"
  echo "    curl -s -o /dev/null -w '%{http_code}\n' $SITIO/"
  echo "  Volver (sólo si hay un error de verdad):"
  # Sólo se ofrece volver a una carpeta con un build completo (BUILD_ID):
  # volver a una incompleta deja el sitio peor que como está.
  if [ -f "apps/storefront/$DIST_ACTUAL/BUILD_ID" ]; then
    echo "  La tienda anterior sigue intacta en $DIST_ACTUAL. Volver a ella al instante:"
    echo "    cd $RAIZ && echo $DIST_ACTUAL > apps/storefront/.dist-actual && NEXT_DIST_DIR=$DIST_ACTUAL pm2 reload hetna-web --update-env && pm2 save"
  else
    echo "  No hay una tienda anterior completa en $DIST_ACTUAL (falta BUILD_ID): no vuelvas a ella."
  fi
  echo "  Volver todo (código y API):"
  echo "    git reset --hard $antes && bash scripts/desplegar.sh"
  exit 1
fi

# Qué commit quedó publicado de verdad. HEAD no sirve para saberlo: un `git pull`
# a mano, o un despliegue que se paró a la mitad, lo mueven sin publicar nada.
echo "$despues" > "$(git rev-parse --git-dir)/hetna-desplegado" || rojo "   ⚠ No se pudo anotar el commit publicado"

# --- 7. Calentar la caché de productos y categorías ---
#
# Cada despliegue arranca la tienda con la caché de fetch vacía (vive dentro de
# .next-a / .next-b); el ensayo ya llenó casi toda. Visitar una vez cada ficha y categoría la llena, y la
# tienda guarda además la última copia buena de cada ficha en memoria
# (lib/data/products.ts). Así, la próxima vez que el API se reinicie, esas
# páginas se sirven igual en vez de dar error. Una por una, sin prisa: es
# tráfico real al VPS. DESPLIEGUE_CALENTAR=0 lo salta.
if [ "${DESPLIEGUE_CALENTAR:-1}" != "0" ]; then
  paso "Calentando la caché de productos y categorías"
  # El mapa del sitio va por tipos (lib/seo/mapa-sitio.ts): productos y categorías
  rutas="$( { curl -s --max-time 20 "$SITIO/sitemaps/productos.xml"; curl -s --max-time 20 "$SITIO/sitemaps/categorias.xml"; } \
    | grep -oE '<loc>[^<]+/(products|categories)(/[^<]*)?</loc>' \
    | sed -E 's#</?loc>##g' | sort -u || true)"
  rutas="$SITIO/mx $SITIO/us $rutas"
  ok=0; mal=0
  for url in $rutas; do
    # Con las cookies de un visitante que ya volvió: así la tienda no responde
    # con Set-Cookie y la microcaché de nginx (si está) también guarda la copia.
    # En /us sin hetna_lang, que es como llega un visitante nuevo de EE. UU.
    galleta="_medusa_cache_id=calentar-cache"
    case "$url" in */us|*/us/*) ;; *) galleta="$galleta; hetna_lang=es" ;; esac
    pagina="$(mktemp)"
    respuesta="$(LC_ALL=C curl -s -o "$pagina" -w '%{http_code} %{time_total}' --max-time 30 -A 'Mozilla/5.0 (hetna-calentar)' -H "Cookie: $galleta" "$url" 2>/dev/null || true)"
    codigo="${respuesta%% *}"
    # Descansa lo mismo que tardó: así a los clientes les queda media máquina
    sleep "$(LC_ALL=C awk -v t="${respuesta##* }" 'BEGIN { t += 0; print (t > 3 ? 3 : t) }')" || true
    if [ "$codigo" = "200" ]; then ok=$((ok + 1)); else mal=$((mal + 1)); echo "   ✗ $codigo $url"; fi
    rm -f "$pagina"
  done
  if [ "$mal" -gt 0 ]; then verde "   ✓ $ok páginas en caché ($mal con error)"; else verde "   ✓ $ok páginas en caché"; fi
fi

# --- 8. Fotos optimizadas ---
#
# La primera vez que alguien ve una foto en un ancho, el servidor la convierte a
# AVIF (~1.2 s por foto). scripts/calentar-fotos.mjs pide, de cada ficha y
# categoría, justo los anchos que escogen un celular y una computadora, para que
# el visitante ya las encuentre hechas. Va en segundo plano (tarda unos minutos
# la primera vez; después sólo hace las fotos nuevas). DESPLIEGUE_FOTOS=0 lo salta.
if [ "${DESPLIEGUE_FOTOS:-1}" != "0" ]; then
  if command -v bun >/dev/null 2>&1; then JS=bun; else JS=node; fi
  # 9>&-: si no, se quedaba con el candado y un despliegue en esos minutos decía
  # "Ya hay otro despliegue corriendo"
  nohup "$JS" scripts/calentar-fotos.mjs "$SITIO" > /tmp/hetna-calentar-fotos.log 2>&1 9>&- &
  verde "   ✓ optimizando fotos en segundo plano (resultado en /tmp/hetna-calentar-fotos.log)"
fi

# --- 9. Aviso a Bing y demás buscadores (IndexNow) ---
#
# Google se entera por el mapa del sitio; Bing (y con él Copilot y la búsqueda
# de ChatGPT), Yandex, Seznam y Naver aceptan que se les avise al momento.
# scripts/indexnow-nuevas.mjs manda sólo las páginas nuevas o cambiadas desde el
# último aviso (la primera vez, todas). En segundo plano y sin tumbar nada si
# falla. DESPLIEGUE_INDEXNOW=0 lo salta.
if [ "${DESPLIEGUE_INDEXNOW:-1}" != "0" ]; then
  if command -v bun >/dev/null 2>&1; then JS=bun; else JS=node; fi
  nohup "$JS" scripts/indexnow-nuevas.mjs "$SITIO" > /tmp/hetna-indexnow.log 2>&1 9>&- &
  verde "   ✓ avisando páginas nuevas a Bing en segundo plano (resultado en /tmp/hetna-indexnow.log)"
fi

paso "Listo"
verde "$(git log --oneline -1)"
