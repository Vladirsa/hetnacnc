// @ts-nocheck
// Animación de Tuki, Mila y Rocco para el modo niños: movimiento de verdad a 30 cuadros por segundo,
// sin pagar video con IA. El guion escoge lugar, acción y objetos de un catálogo;
// assets/tuki/anim.js dibuja cada cuadro en el Chrome del servidor y FFmpeg los une.
// La boca sigue el volumen de la voz y los efectos de sonido se calculan aquí.
import { spawn } from "child_process"
import fs from "fs"
import os from "os"
import path from "path"

import { capitulosYoutube } from "./explicativo"
import { assHistoria, escF, unirHistoria } from "./historia"
import { chromeBin } from "./poster"
import { carpetaFuentes } from "./render"
import { ffmpegBin } from "./video"

export const FPS_TUKI = 30
export const RETO_SEG = 6
export const PAUSA = 0.35
const HZ = 48000

// Tienen que ser los mismos nombres que en assets/tuki/anim.js (lo revisa una prueba)
export const LUGARES = ["laboratorio", "puerto", "ciudad", "campo", "fabrica", "cocina", "espacio", "bajo_agua", "parque", "selva", "escuela", "castillo", "playa", "recamara"]
export const ACCIONES = ["habla", "saluda", "camina", "corre", "senala", "salta", "piensa", "sorpresa", "celebra", "baila", "lupa", "asustado", "flota", "rie", "aplaude", "mareado", "fuera"]
export const EFECTOS = ["quieto", "gira", "rebota", "vuela", "cae", "cruza", "tiembla", "crece", "hunde", "flota", "late", "columpia", "zigzag"]
export const OBJETOS = [
  "tornillo", "engrane", "iman", "foco", "pila", "rayo", "globo", "balon", "moneda", "helado", "dulce", "pizza", "celular", "control",
  "dinosaurio", "hueso", "volcan", "tiburon", "pez", "planeta", "tierra", "luna", "sol", "cohete", "avion", "barco", "tren", "carro", "bicicleta",
  "montana_rusa", "puente", "triangulo", "cuadrado", "elevador", "hielo", "gota", "fuego", "lupa", "corazon", "cerebro", "germen", "inodoro", "satelite", "extraterrestre",
  "casa", "caja", "bola_plastilina", "barco_plastilina", "flecha_arriba", "flecha_abajo", "signo_pregunta",
  "perro", "gato", "leon", "elefante", "pajaro", "mariposa", "abeja", "tortuga", "rana", "ballena", "arana", "huevo", "manzana", "libro", "reloj", "corona", "diente", "ojo", "arbol", "flor",
]

/** Lo que se ve en una escena, sólo con cosas que existen en el catálogo. Pura. */
export function escenaTuki(e: any) {
  const uno = (x: any, lista: string[], def: string) => (lista.includes(x) ? x : def)
  const vistos = new Set<string>()
  const objetos = (Array.isArray(e?.objetos) ? e.objetos : [])
    .filter((o: any) => OBJETOS.includes(o?.id) && !vistos.has(o.id) && vistos.add(o.id))
    .slice(0, 3)
    .map((o: any) => ({ id: o.id, efecto: uno(o.efecto, EFECTOS, "quieto") }))
  let accion = uno(e?.accion, ACCIONES, "habla")
  if (accion === "fuera" && !objetos.length) accion = "habla" // no dejar la pantalla vacía
  const letrero = String(e?.letrero || "").replace(/\s+/g, " ").trim()
  return { lugar: uno(e?.lugar, LUGARES, "laboratorio"), accion, objetos, ...(letrero && letrero.length <= 24 ? { letrero } : {}) }
}

const OTRAS = ["senala", "salta", "habla", "piensa", "aplaude", "baila", "lupa"]
/** Que dos escenas seguidas no se vean igual: cambia la acción repetida y alterna el lado. Pura. */
export function variar(escenas: any[]) {
  let v = 0
  let antes = ""
  return escenas.map((e, i) => {
    // En el reto siempre está pensando, igual que el niño
    let accion = e.reto ? "piensa" : e.accion
    if (!e.reto && !e.cierre && accion === antes && accion !== "fuera") {
      do accion = OTRAS[v++ % OTRAS.length]
      while (accion === antes || (accion === "senala" && !e.objetos.length))
    }
    antes = accion
    return { ...e, accion, voltea: Math.floor(i / 2) % 2 === 1 }
  })
}

/** Qué tan abierta va la boca en cada cuadro, según el volumen de la voz (0 a 1). Pura. */
export function bocaDe(pcm: Float32Array, cuadros: number, hz = HZ, fps = FPS_TUKI): number[] {
  const n = Math.round(hz / fps)
  const v = Array.from({ length: cuadros }, (_, i) => {
    let s = 0
    const a = i * n
    const b = Math.min(pcm.length, a + n)
    for (let k = a; k < b; k++) s += pcm[k] * pcm[k]
    return b > a ? Math.sqrt(s / (b - a)) : 0
  })
  const fuerte = [...v].sort((a, b) => b - a)[Math.floor(v.filter((x) => x > 0.005).length * 0.08)] || 0
  if (fuerte < 0.005) return v.map(() => 0)
  let y = 0
  return v.map((x) => {
    const k = Math.max(0, Math.min(1, (x / fuerte - 0.12) / 0.88))
    y += (k - y) * (k > y ? 0.75 : 0.5) // abre rápido, cierra un poco más lento
    return +y.toFixed(2)
  })
}

// ---------------------------------------------------------------------
// Sonido
// ---------------------------------------------------------------------

export const decodificar = (f: string) =>
  new Promise<Float32Array>((ok, mal) => {
    const p = spawn(ffmpegBin(), ["-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", String(HZ), "-"])
    const t = setTimeout(() => p.kill("SIGKILL"), 120_000)
    const partes: Buffer[] = []
    p.stdout.on("data", (d) => partes.push(d))
    p.on("error", mal)
    p.on("close", (c) => {
      clearTimeout(t)
      const b = Buffer.concat(partes)
      if (c || b.length < 4) return mal(new Error("Una de las voces llegó vacía."))
      ok(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))))
    })
  })

/** Tono que va de f0 a f1 y se apaga. */
function tono(a: Float32Array, t: number, f0: number, f1: number, dur: number, vol: number, k = 7) {
  let fase = 0
  for (let i = 0, i0 = Math.round(t * HZ); i < dur * HZ && i0 + i < a.length; i++) {
    const u = i / HZ
    fase += (2 * Math.PI * f0 * Math.pow(f1 / f0, u / dur)) / HZ
    a[i0 + i] += Math.sin(fase) * Math.exp(-u * k) * Math.min(1, u * 300) * vol
  }
}
/** Soplido o salpicadura: ruido suavizado. */
function ruido(a: Float32Array, t: number, dur: number, vol: number, suave: number, sube = false) {
  let y = 0
  for (let i = 0, i0 = Math.round(t * HZ); i < dur * HZ && i0 + i < a.length; i++) {
    const u = i / HZ / dur
    y += (Math.random() * 2 - 1 - y) * suave
    a[i0 + i] += y * vol * (sube ? Math.sin(u * Math.PI) : Math.exp(-u * 5) * Math.min(1, u * 60))
  }
}

/** Los efectos de una escena, sincronizados con lo que hace anim.js. */
export function efectosEscena(e: any, dur: number, voz: number): Float32Array {
  const a = new Float32Array(Math.round(dur * HZ))
  if (e.entra) ruido(a, 0, 0.4, 0.5, 0.12, true)
  e.objetos.forEach((o: any, i: number) => {
    const t = 0.3 + i * 0.45 // = apar(i)
    if (o.efecto === "hunde" || o.efecto === "flota") {
      const g = 1.45 + i * 0.45 // = CAE_AGUA
      tono(a, g - 0.45, 1300, 500, 0.45, 0.06, 1)
      ruido(a, g, 0.8, 0.5, 0.35)
      tono(a, g, 240, 90, 0.3, 0.22)
      if (o.efecto === "hunde") for (let k = 0; k < 7; k++) tono(a, g + 0.3 + k * 0.12, 380 + ((k * 137) % 260), 1000, 0.07, 0.07, 14)
    } else if (o.efecto === "cae") { tono(a, t, 1200, 400, 0.55, 0.06, 1); tono(a, t + 0.55, 170, 70, 0.22, 0.35, 14) }
    else if (o.efecto === "cruza") ruido(a, 0.1, 1.1, 0.4, 0.06, true)
    else {
      tono(a, t, 420, 1100, 0.12, 0.14, 12)
      if (o.efecto === "vuela") ruido(a, t + 0.7, 1.2, 0.45, 0.07, true)
      if (o.efecto === "crece") tono(a, t + 0.2, 260, 760, 0.8, 0.07, 1.5)
      if (o.efecto === "tiembla") for (let k = 0; k < 8; k++) tono(a, t + 0.5 + k * 0.08, 95, 75, 0.07, 0.14, 10)
    }
  })
  if (e.accion === "sorpresa") tono(a, 0.35, 260, 900, 0.28, 0.14, 5)
  if (e.accion === "salta") for (let t = 0; t < Math.min(dur, 2.2); t += Math.PI / 4.4) tono(a, t, 200, 460, 0.18, 0.09, 9)
  if (e.letrero) tono(a, 0.72, 880, 1320, 0.2, 0.08, 9)
  if (e.accion === "celebra") [523, 659, 784, 1047].forEach((f, k) => tono(a, 0.1 + k * 0.11, f, f, 0.45, 0.1, 6))
  if (e.reto) {
    const n = Math.min(5, Math.floor(dur - voz))
    for (let s = n; s > 0; s--) tono(a, dur - s, 760, 740, 0.12, 0.14, 22)
  }
  return a
}

/** WAV mono de 16 bits con la voz y los efectos. */
function wav(voz: Float32Array, fx: Float32Array) {
  const b = Buffer.alloc(44 + fx.length * 2)
  b.write("RIFF", 0); b.writeUInt32LE(36 + fx.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(fx.length * 2, 40)
  for (let i = 0; i < fx.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, (voz[i] || 0) + fx[i] * 0.7)) * 32767), 44 + i * 2)
  return b
}

/** ¿Se oye? Una voz muda pasaría sin aviso, porque la música la taparía. Pura. */
export function seOye(pcm: Float32Array, minimo = 0.02) {
  for (let i = 0; i < pcm.length; i++) if (Math.abs(pcm[i]) > minimo) return true
  return false
}

// ---------------------------------------------------------------------
// Dibujo: un Chrome por lienzo, manejado por tubería (sin puertos abiertos ni paquetes extra)
// ---------------------------------------------------------------------

const recurso = (f: string) => path.join(path.dirname(carpetaFuentes()), "tuki", f)

export async function abrirLienzo() {
  const bin = chromeBin()
  if (!bin) throw new Error("No hay Chrome en el servidor")
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-tuki-"))
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-first-run", "--mute-audio", `--user-data-dir=${perfil}`, "--remote-debugging-pipe", "about:blank"]
  const nice = fs.existsSync("/usr/bin/nice")
  const p = spawn(nice ? "/usr/bin/nice" : bin, nice ? ["-n", "10", bin, ...args] : args, { detached: true, stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] })
  const espera = new Map<number, { ok: Function; mal: Function; t: any }>()
  let muerto: Error | null = null
  const caer = (e: Error) => { muerto ??= e; for (const x of espera.values()) { clearTimeout(x.t); x.mal(e) } espera.clear() }
  p.on("error", caer)
  p.on("close", () => caer(new Error("Chrome se cerró antes de terminar el video")))
  p.stdio[3]!.on("error", caer)
  let partes: Buffer[] = []
  p.stdio[4]!.on("data", (d: Buffer) => {
    for (let k; (k = d.indexOf(0)) >= 0; d = d.subarray(k + 1)) {
      const m = JSON.parse(Buffer.concat([...partes, d.subarray(0, k)]).toString())
      partes = []
      const x = espera.get(m.id)
      if (!x) continue
      espera.delete(m.id)
      clearTimeout(x.t)
      m.error ? x.mal(new Error(`Chrome: ${m.error.message}`)) : x.ok(m.result)
    }
    if (d.length) partes.push(d)
  })
  let n = 0
  let sessionId: string | undefined
  const manda = (method: string, params: any = {}) =>
    new Promise<any>((ok, mal) => {
      if (muerto) return mal(muerto)
      const id = ++n
      espera.set(id, { ok, mal, t: setTimeout(() => { espera.delete(id); mal(new Error("Chrome tardó demasiado")) }, 60_000) })
      ;(p.stdio[3] as any).write(JSON.stringify({ id, method, params, sessionId }) + "\0")
    })
  const cerrar = () => {
    try { process.kill(-p.pid!, "SIGKILL") } catch {}
    fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
  const corre = async (expression: string) => {
    const r = await manda("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(`Animación: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`.slice(0, 300))
    return r.result?.value
  }
  try {
    const { targetId } = await manda("Target.createTarget", { url: "about:blank" })
    sessionId = (await manda("Target.attachToTarget", { targetId, flatten: true })).sessionId
    const fuente = fs.readFileSync(path.join(carpetaFuentes(), "Archivo-900.ttf")).toString("base64")
    await corre(`(async () => { document.body.innerHTML = '<canvas id="c" width="1920" height="1080"></canvas>'; const f = new FontFace("Archivo", "url(data:font/ttf;base64,${fuente})", { weight: "900" }); document.fonts.add(await f.load()) })()`)
    await corre(fs.readFileSync(recurso("anim.js"), "utf8") + "\n;0")
  } catch (e) { cerrar(); throw e }
  return {
    escena: (e: any) => corre(`window.ESC = ${JSON.stringify(e)}; 0`),
    cuadro: async (t: number) => Buffer.from(await corre(`dibuja(ESC, ${t.toFixed(4)}), document.getElementById("c").toDataURL("image/jpeg", 0.9).slice(23)`), "base64"),
    corre,
    cerrar,
  }
}

/** Un cuadro suelto (miniaturas). */
export async function cuadroTuki(e: any, t = 1.6): Promise<Buffer> {
  const l = await abrirLienzo()
  try { await l.escena({ dur: 4, fija: true, ...e }); return await l.cuadro(t) } finally { l.cerrar() }
}

/** Dibuja una escena completa y la manda a FFmpeg conforme sale: no llena el disco. */
async function pintar(l: any, e: any, cuadros: number, ass: string, salida: string) {
  await l.escena(e)
  const p = spawn(ffmpegBin(), ["-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS_TUKI), "-i", "-",
    "-vf", `ass='${escF(ass)}':fontsdir='${escF(carpetaFuentes())}',scale=out_range=tv,format=yuv420p`, "-frames:v", String(cuadros),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-maxrate", "3500k", "-bufsize", "7000k", "-r", String(FPS_TUKI), salida], { stdio: ["pipe", "ignore", "pipe"] })
  let err = ""
  p.stderr!.on("data", (d) => (err = (err + d).slice(-400)))
  p.stdin!.on("error", () => null)
  const fin = new Promise<void>((ok, mal) => { p.on("error", mal); p.on("close", (c) => (c === 0 ? ok() : mal(new Error(`FFmpeg: ${err || c}`)))) })
  fin.catch(() => null)
  try {
    for (let i = 0; i < cuadros && p.exitCode === null; i++) if (!p.stdin!.write(await l.cuadro(i / FPS_TUKI))) await Promise.race([new Promise((r) => p.stdin!.once("drain", r)), fin])
    p.stdin!.end()
    await fin
  } finally { if (p.exitCode === null) p.kill("SIGKILL") }
}

/** Las escenas tal como se dibujan: el video largo y sus cortos tienen que salir iguales. Pura. */
export const prepararEscenas = (g: any) =>
  variar(g.escenas.map((e: any) => (e.cierre ? { ...e, lugar: "parque", accion: "celebra", objetos: [] } : { ...e, ...escenaTuki(e) })))

/** Dibuja las escenas en varios lienzos a la vez. */
export async function pintarTodo(trabajos: any[], videos: string[]) {
  // Las escenas largas primero, para que los lienzos terminen casi juntos
  trabajos.sort((a, b) => b.cuadros - a.cuadros)
  const lienzos = Math.max(1, Math.min(3, trabajos.length, Math.floor(os.cpus().length / 2)))
  let fallo: Error | null = null
  await Promise.all(Array.from({ length: lienzos }, async () => {
    let l: any = null
    try {
      l = await abrirLienzo()
      for (let x; !fallo && (x = trabajos.shift()); ) await pintar(l, x.e, x.cuadros, x.ass, videos[x.i])
    } catch (e) { fallo ??= e as Error } finally { l?.cerrar() }
  }))
  if (fallo) throw fallo
}

/** Del guion y las voces al MP4 animado. No usa IA ni gasta: se puede probar con archivos propios. */
export async function producirTuki(g: any, voces: string[], dir: string, musica?: string | null) {
  const escenas = prepararEscenas(g)
  const videos = escenas.map((_: any, i: number) => path.join(dir, `e${i}.mp4`))
  const audios = escenas.map((_: any, i: number) => path.join(dir, `a${i}.wav`))
  const caps: { nombre: string; inicio: number }[] = []
  const trabajos: any[] = []
  let t = 0
  let parte = 0
  for (const [i, e] of escenas.entries()) {
    const pcm = await decodificar(voces[i])
    if (!seOye(pcm)) throw new Error(`La voz de la escena ${i + 1} llegó en silencio. Haz el video otra vez.`)
    const voz = pcm.length / HZ
    const cuadros = Math.ceil((voz + PAUSA + (e.reto ? RETO_SEG : 0) + (e.cierre ? 1.2 : 0)) * FPS_TUKI)
    const dur = cuadros / FPS_TUKI
    const nueva = e.capitulo !== escenas[i - 1]?.capitulo
    if (nueva) parte++
    caps.push({ nombre: e.capitulo, inicio: t })
    const letrero = nueva && parte > 1 && !e.cierre ? { n: parte, nombre: e.capitulo } : null
    if (letrero || e.reto || e.cierre || e.gancho) delete e.letrero // ahí arriba ya va otro texto
    e.entra = nueva && i > 0
    const ass = path.join(dir, `s${i}.ass`)
    fs.writeFileSync(ass, assHistoria(e, { voz, dur, parte: letrero, sinMarca: true }))
    fs.writeFileSync(audios[i], wav(pcm, efectosEscena(e, dur, voz)))
    trabajos.push({ i, cuadros, ass, e: { personaje: g.personaje, dur, voz, reloj: t, lugar: e.lugar, accion: e.accion, objetos: e.objetos, letrero: e.letrero, voltea: e.voltea, entra: e.entra, reto: e.reto, cierre: e.cierre, gancho: e.gancho, boca: bocaDe(pcm, cuadros) } })
    t += dur
  }
  await pintarTodo(trabajos, videos)
  const archivo = await unirHistoria(dir, videos, audios, t, musica)
  return { archivo, segundos: +t.toFixed(1), capitulos: capitulosYoutube(caps, t), inicios: caps.map((c) => +c.inicio.toFixed(3)) }
}
