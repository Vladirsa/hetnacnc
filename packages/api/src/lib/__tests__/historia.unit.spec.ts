import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"

import { FPS_H, META_SEG, MIN_PALABRAS, aplicarRevision, assHistoria, avisosHistoria, cuadrosHistoria, faltaHistoria, miniaturaHistoria, producirHistoria, rellenar, validarHistoria } from "../fabrica/historia"
import { textosRedes } from "../fabrica/explicativo"
import { ffmpegDisponible } from "../fabrica/video"

const frase = (n: number) => Array.from({ length: n }, (_, i) => `palabra${i}`).join(" ") + "."
const guion = (partes = 7, escenas = 8, n = 25): any => ({
  tema: "Tornillos", titulo_seo: "¿Por qué los tornillos aprietan a la derecha?", miniatura: "¿Por qué así?", descripcion: "Un misterio. {{liga}}", hashtags: ["#cnc", "tor nillos"], cierre: 0,
  partes: Array.from({ length: partes }, (_, p) => ({ nombre: `Parte ${p + 1}`, escenas: Array.from({ length: escenas }, () => ({ narracion: frase(n), imagen: "a screw" })) })),
})

describe("historia larga: guion", () => {
  it("lo pasa a escenas con su parte, agrega el cierre y avisa que las imágenes son de IA", () => {
    const g: any = validarHistoria(guion())
    expect(g).toMatchObject({ historia: true, formato: "largo", partes: 7, palabras: 1400, hashtags: ["cnc", "tornillos"] })
    expect(g.escenas).toHaveLength(57)
    expect(g.escenas[56]).toMatchObject({ cierre: true, capitulo: "Cierre" })
    expect(g.escenas[56].narracion).not.toContain("*")
    expect(textosRedes(g).youtube).toContain("inteligencia artificial")
    expect(faltaHistoria(g)).toBeNull()
  })
  it("rechaza lo corto, lo de pocas partes y lo que perdería el final", () => {
    expect(faltaHistoria(validarHistoria(guion(6, 6, 20)))).toMatch(/corto: 720/)
    expect(faltaHistoria(validarHistoria(guion(2, 30, 25)))).toMatch(/2 partes/)
    expect(faltaHistoria(validarHistoria(guion(8, 10, 25)))).toMatch(/demasiadas/)
    expect(faltaHistoria(validarHistoria({}))).toMatch(/corto: 0/)
    expect(MIN_PALABRAS).toBeGreaterThan(1200)
  })
  it("la revisión corrige la escena indicada, no toca el cierre y guarda las dudas", () => {
    const g: any = validarHistoria(guion())
    const cierre = g.escenas[56].narracion
    aplicarRevision(g, { correcciones: [{ escena: 2, narracion: "Esto es lo correcto." }, { escena: 57, narracion: "No debe cambiar esto." }, { escena: 999, narracion: "No existe esta escena." }], dudas: ["La fecha"] })
    expect(g.escenas[1].narracion).toBe("Esto es lo correcto.")
    expect(g.escenas[56].narracion).toBe(cierre)
    expect(g).toMatchObject({ corregidas: 1, dudas: ["La fecha"], palabras: 1379 })
  })
})

describe("historia larga: tiempos, subtítulos y avisos", () => {
  it("alarga las pausas sólo un poco para pasar de 8 minutos", () => {
    const seg = (d: number[]) => cuadrosHistoria(d).reduce((a, b) => a + b, 0) / FPS_H
    expect(seg(Array(57).fill(7.8))).toBeGreaterThanOrEqual(META_SEG)
    expect(seg(Array(57).fill(10))).toBeLessThan(57 * 10.5) // ya pasa: sin relleno
    expect(seg(Array(57).fill(5))).toBeLessThan(57 * 6.5) // muy corto: no se rellena de más
  })
  it("la imagen que falta usa la vecina", () => {
    expect(rellenar([null, "b", null, null, "e"])).toEqual(["b", "b", "b", "e", "e"])
  })
  it("letrero de la parte, subtítulos y cierre", () => {
    const e = { narracion: "Uno dos tres cuatro cinco seis siete ocho nueve diez.", capitulo: "La pista" }
    const a = assHistoria(e, { voz: 4, dur: 4.5, parte: { n: 2, nombre: "La pista" } })
    expect(a).toContain("PARTE 2")
    expect(a.match(/,Sub,,/g)).toHaveLength(2)
    expect(assHistoria(e, { voz: 4, dur: 4.5 })).not.toContain("PARTE")
    expect(assHistoria({ ...e, cierre: true, titulo: "Cotiza", sub: "Gratis" }, { voz: 4, dur: 4.5 })).toContain("FinalWeb")
  })
  it("avisa si no llegó a 8 minutos y qué datos comprobar", () => {
    expect(avisosHistoria({ segundos: 455, dudas: ["El año"] })).toMatch(/7:35[\s\S]*El año/)
    expect(avisosHistoria({ segundos: 520 })).toBe("")
  })
})

const con = ffmpegDisponible() ? it : it.skip
con("arma un video real: 1920×1080, audio y video parejos, capítulos y miniatura", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "historia-prueba-"))
  const ff = (a: string[]) => { const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", ...a]); if (r.status) throw new Error(String(r.stderr)) }
  try {
    const completo = Number(process.env.HISTORIA_ESCENAS || 0) // HISTORIA_ESCENAS=8 → duración real
    const g: any = validarHistoria(guion(completo ? 7 : 3, completo || 1))
    const imgs: string[] = [], voces: string[] = []
    for (const i of g.escenas.keys()) {
      const img = path.join(dir, `i${i}.jpg`), v = path.join(dir, `v${i}.mp3`)
      ff(["-f", "lavfi", "-i", `testsrc2=s=2880x1620:r=1,hue=h=${i * 40}`, "-frames:v", "1", img])
      ff(["-f", "lavfi", "-i", `sine=f=${300 + i * 5}:d=${completo ? 8.6 : 1.2}`, v])
      if (!g.escenas[i].cierre) imgs.push(img)
      voces.push(v)
    }
    const musica = path.join(dir, "musica")
    ff(["-f", "lavfi", "-i", "sine=f=120:d=3", "-f", "mp3", musica])
    const t0 = Date.now()
    const r = await producirHistoria(g, imgs, voces, dir, musica)
    const p = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,duration", "-of", "json", r.archivo], { encoding: "utf8" }).stdout).streams
    const v = p.find((s: any) => s.codec_type === "video"), a = p.find((s: any) => s.codec_type === "audio")
    expect([v.width, v.height]).toEqual([1920, 1080])
    expect(Math.abs(v.duration - r.segundos)).toBeLessThan(0.2)
    expect(Math.abs(a.duration - v.duration)).toBeLessThan(0.2)
    const mini = await miniaturaHistoria(g.miniatura_texto, imgs[0], dir)
    expect(fs.statSync(mini).size).toBeLessThan(2 * 1024 * 1024)
    if (completo) {
      expect(r.capitulos).toHaveLength(7) // el cierre de prueba dura menos de 10 s: no es capítulo
      console.log(`${r.segundos} s · ${(fs.statSync(r.archivo).size / 1e6).toFixed(0)} MB · ${((Date.now() - t0) / 60000).toFixed(1)} min`)
    }
    if (process.env.HISTORIA_SALIDA) { fs.copyFileSync(r.archivo, path.join(process.env.HISTORIA_SALIDA, "historia.mp4")); fs.copyFileSync(mini, path.join(process.env.HISTORIA_SALIDA, "mini.jpg")) }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}, 1_500_000)
