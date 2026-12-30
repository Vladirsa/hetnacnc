// Dice en qué línea está atorada la tienda (30 dic 2026: dejaba de contestar con
// un procesador al 100 % y el reinicio borraba toda pista).
//
//   bun scripts/donde-se-atoro.mjs            (o node 22+; busca hetna-web en pm2)
//   bun scripts/donde-se-atoro.mjs <pid>
//
// Abre el inspector de Node (sólo en 127.0.0.1) con SIGUSR1, pausa un instante,
// imprime la pila y la deja seguir. No cambia nada ni reinicia nada.
import { execFileSync } from "node:child_process"

const PUERTO = Number(process.env.HETNA_INSPECTOR || 9229)
const pid = Number(process.argv[2] || execFileSync("pm2", ["pid", "hetna-web"], { encoding: "utf8" }).trim().split("\n")[0])
const salir = (texto, codigo = 1) => {
  console.log(texto)
  process.exit(codigo)
}
if (!pid) salir("No encontré el proceso de la tienda en pm2.")
setTimeout(() => salir("El inspector no contestó en 20 s."), 20_000)

process.kill(pid, "SIGUSR1")
let destino
for (let i = 0; i < 20 && !destino; i++) {
  await new Promise((r) => setTimeout(r, 250))
  destino = await fetch(`http://127.0.0.1:${PUERTO}/json/list`)
    .then((r) => r.json())
    .then((l) => l[0]?.webSocketDebuggerUrl)
    .catch(() => undefined)
}
if (!destino) salir(`No se abrió el inspector en el puerto ${PUERTO} (¿lo usa otro proceso?).`)

const ws = new WebSocket(destino)
const guiones = new Map()
const pendientes = new Map()
let numero = 0
let alPausar
const pausa = new Promise((r) => (alPausar = r))
const pide = (method, params) =>
  new Promise((r) => {
    pendientes.set(++numero, r)
    ws.send(JSON.stringify({ id: numero, method, params }))
  })
ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  if (d.id) pendientes.get(d.id)?.(d.result)
  if (d.method === "Debugger.scriptParsed") guiones.set(d.params.scriptId, d.params.url)
  if (d.method === "Debugger.paused") alPausar(d.params.callFrames)
}
await new Promise((r, mal) => ((ws.onopen = r), (ws.onerror = mal)))
await pide("Debugger.enable")
pide("Debugger.pause")
// Un proceso libre no se pausa hasta que llega trabajo: eso también es respuesta
const marcos = await Promise.race([pausa, new Promise((r) => setTimeout(() => r(null), 5_000))])
if (!marcos) salir(`proceso ${pid}: no está ejecutando nada (no está atorado en un ciclo).`, 0)

console.log(`proceso ${pid}, ${marcos.length} niveles; el primero es donde está:`)
for (const [i, f] of marcos.slice(0, 25).entries()) {
  const { scriptId, lineNumber, columnNumber } = f.location
  console.log(`${i} ${f.functionName || "(sin nombre)"}  ${guiones.get(scriptId) || f.url || "?"}:${lineNumber + 1}:${columnNumber}`)
  // El código compilado va en renglones larguísimos: se enseña el pedazo exacto
  if (i < 6) {
    const fuente = (await pide("Debugger.getScriptSource", { scriptId }))?.scriptSource?.split("\n")[lineNumber] || ""
    console.log(`     … ${fuente.slice(Math.max(0, columnNumber - 120), columnNumber + 160)}`)
  }
}
await pide("Debugger.resume")
process.exit(0)
