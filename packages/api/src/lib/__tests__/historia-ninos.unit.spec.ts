import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"

import { PERSONAJE, RETO_SEG, conPersonaje, descripcionNinos, faltaNinos, validarNinos } from "../fabrica/historia-ninos"
import { assHistoria, avisosHistoria, producirHistoria } from "../fabrica/historia"
import { borradorExplicativo } from "../fabrica/explicativo"
import { cortosDeHistoria } from "../fabrica/historia-cortos"
import { ffmpegDisponible } from "../fabrica/video"

const frase = Array.from({ length: 19 }, (_, i) => `palabra${i}`).join(" ") + "."
const guion = (retos: number[] = [18], partes = 5): any => ({
  tema: "Barcos", titulo_seo: "¿Por qué flota un barco de acero?", miniatura: "¡No se hunde!", descripcion: "Tuki tiene un misterio. {{liga}}", hashtags: ["#ciencia"],
  partes: Array.from({ length: partes }, (_, p) => ({ nombre: `Parte ${p + 1}`, escenas: Array.from({ length: 8 }, (_, e) => ({ narracion: frase, imagen: "a steel ship", personaje: e % 2 === 0, reto: retos.includes(p * 8 + e) })) })),
})

describe("modo niños", () => {
  it("quita ventas, marca y ligas, y cierra con el personaje", () => {
    const g: any = validarNinos(guion())
    expect(g).toMatchObject({ historia: true, ninos: true, cierre: null, palabras: 760 })
    expect(faltaNinos(g)).toBeNull()
    expect(g.escenas[40]).toMatchObject({ cierre: true, titulo: "¡Misterio resuelto!" })
    expect(JSON.stringify(g)).not.toMatch(/hetna|cotiza|\{\{liga\}\}|suscr/i)
    const d = descripcionNinos({ ...g, capitulos: ["0:00 Parte 1", "1:00 Parte 2"] })
    expect(d).toContain("0:00 Parte 1\n1:00 Parte 2")
    expect(d).toContain("#ciencia")
  })
  it("deja un solo reto y pide otro guion si falta o quedó corto", () => {
    expect(validarNinos(guion([18, 25])).escenas.filter((e: any) => e.reto)).toHaveLength(1)
    expect(faltaNinos(validarNinos(guion([])))).toMatch(/reto/)
    expect(faltaNinos(validarNinos(guion([39])))).toMatch(/reto/) // en la última no cabe la respuesta
    expect(faltaNinos(validarNinos(guion([3], 2)))).toMatch(/corto/)
  })
  it("describe siempre igual al personaje, sólo cuando sale", () => {
    expect(conPersonaje("a ship", true)).toContain(PERSONAJE.dibujo)
    expect(conPersonaje("Tuki looks at a ship")).toContain(PERSONAJE.dibujo)
    expect(conPersonaje("a ship")).toBe("a ship")
  })
  it("sin marca en pantalla, con cuenta regresiva en el reto y sin aviso de los 8 minutos", () => {
    const e = { narracion: "¿Qué crees?", capitulo: "A", reto: true }
    const a = assHistoria(e, { voz: 2, dur: 8.45, sinMarca: true })
    expect(a).not.toContain("hetnacnc.com")
    expect(a.match(/¡Piensa tu respuesta!/g)).toHaveLength(5)
    expect(assHistoria({ ...e, reto: false, cierre: true, titulo: "t", sub: "s" }, { voz: 2, dur: 3, sinMarca: true })).not.toContain("hetnacnc.com")
    expect(avisosHistoria({ ninos: true, segundos: 300 })).toBe("")
    expect(avisosHistoria({ ninos: true, segundos: 100 })).toContain("corto")
  })
  it("nunca entra al Social Hub ni a los cortos de HETNA", async () => {
    await expect(borradorExplicativo({}, { id: "x", guion: { ninos: true, formato: "largo" }, video_url: "v" })).rejects.toThrow("canal para niños")
    process.env.FAL_KEY ||= "x"; process.env.ANTHROPIC_API_KEY ||= "x"
    const knex: any = () => ({ where: () => ({ first: async () => ({ estado: "listo", video_url: "v", guion: { historia: true, ninos: true } }) }) })
    await expect(cortosDeHistoria({}, knex, "x")).rejects.toThrow()
  })
})

;(ffmpegDisponible() ? it : it.skip)("el reto deja segundos para pensar y el video sale completo", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "historia-ninos-prueba-"))
  const ff = (a: string[]) => { const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", ...a]); if (r.status) throw new Error(String(r.stderr)) }
  try {
    const g: any = { ninos: true, escenas: [{ capitulo: "A", narracion: "Tuki ve un barco enorme." }, { capitulo: "A", narracion: "¿Flota por ligero, por hueco o por rápido?", reto: true }, { capitulo: "B", narracion: "¡Por hueco!" }, { capitulo: "Final", cierre: true, narracion: "¡Misterio resuelto!", titulo: "¡Misterio resuelto!", sub: "Tuki ya busca el siguiente" }] }
    const imgs: string[] = [], voces: string[] = []
    for (const i of g.escenas.keys()) {
      const a = path.join(dir, `i${i}.jpg`), v = path.join(dir, `v${i}.mp3`)
      ff(["-f", "lavfi", "-i", `gradients=s=2880x1620:c0=0x40c0d0:c1=0xffa040:n=2:seed=${i + 1}`, "-frames:v", "1", a])
      ff(["-f", "lavfi", "-i", `sine=f=${300 + i * 90}:d=3`, v])
      imgs.push(a); voces.push(v)
    }
    const r: any = await producirHistoria(g, imgs, voces, dir)
    expect(r.inicios[2] - r.inicios[1] - (r.inicios[1] - r.inicios[0])).toBeCloseTo(RETO_SEG, 1)
    expect(r.segundos).toBeLessThan(22)
    if (process.env.HISTORIA_SALIDA) fs.copyFileSync(r.archivo, path.join(process.env.HISTORIA_SALIDA, "ninos.mp4"))
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}, 120_000)
