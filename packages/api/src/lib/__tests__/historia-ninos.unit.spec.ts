import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"

import { descripcionNinos, escenaMiniatura, faltaNinos, validarNinos } from "../fabrica/historia-ninos"
import { assHistoria, avisosHistoria } from "../fabrica/historia"
import { ACCIONES, LUGARES, OBJETOS, RETO_SEG, abrirLienzo, bocaDe, efectosEscena, escenaTuki, producirTuki, variar } from "../fabrica/tuki"
import { chromeBin } from "../fabrica/poster"
import { borradorExplicativo } from "../fabrica/explicativo"
import { cortosDeHistoria } from "../fabrica/historia-cortos"
import { ffmpegDisponible } from "../fabrica/video"

const frase = Array.from({ length: 19 }, (_, i) => `palabra${i}`).join(" ") + "."
const guion = (retos: number[] = [18], partes = 5): any => ({
  tema: "Barcos", titulo_seo: "¿Por qué flota un barco de acero?", miniatura: "¡No se hunde!", descripcion: "Tuki tiene un misterio. {{liga}}", hashtags: ["#ciencia"],
  partes: Array.from({ length: partes }, (_, p) => ({ nombre: `Parte ${p + 1}`, escenas: Array.from({ length: 8 }, (_, e) => ({ narracion: frase, lugar: "puerto", accion: "habla", objetos: e % 2 ? [] : [{ id: "barco", efecto: "flota" }], letrero: "", reto: retos.includes(p * 8 + e) })) })),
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
  it("sólo deja pasar lo que se puede dibujar", () => {
    expect(escenaTuki({ lugar: "marte", accion: "vuela", objetos: [{ id: "barco", efecto: "explota" }, { id: "barco", efecto: "flota" }, { id: "espada", efecto: "gira" }], letrero: "x".repeat(30) }))
      .toEqual({ lugar: "laboratorio", accion: "habla", objetos: [{ id: "barco", efecto: "quieto" }] })
    expect(escenaTuki({ accion: "fuera", objetos: [] }).accion).toBe("habla") // nunca una pantalla vacía
    const g: any = validarNinos(guion())
    expect(g.escenas[0]).toMatchObject({ lugar: "puerto", objetos: [{ id: "barco", efecto: "flota" }] })
    expect(escenaMiniatura(g, "tornillo", 0).objetos[0].id).toBe("tornillo")
    expect(escenaMiniatura(g, "a big ship", 1).objetos[0].id).toBe("barco")
    expect(faltaNinos({ ...g, escenas: g.escenas.map((e: any) => ({ ...e, objetos: [] })) })).toMatch(/objetos/)
  })
  it("no repite la misma acción en dos escenas seguidas", () => {
    const v = variar(Array.from({ length: 12 }, () => ({ accion: "habla", objetos: [] })))
    v.forEach((e, i) => { if (i) expect(e.accion).not.toBe(v[i - 1].accion); expect(e.accion).not.toBe("senala") })
  })
  it("la boca se abre con la voz y se cierra en el silencio", () => {
    const pcm = new Float32Array(48000 * 2)
    for (let i = 0; i < 48000; i++) pcm[i] = Math.sin(i / 20) * 0.4
    const b = bocaDe(pcm, 60)
    expect(b[15]).toBeGreaterThan(0.8)
    expect(b[50]).toBeLessThan(0.05)
    expect(bocaDe(new Float32Array(4800), 3)).toEqual([0, 0, 0])
    const fx = efectosEscena({ objetos: [{ id: "tornillo", efecto: "hunde" }], accion: "habla" }, 4, 3)
    const fuerza = (a: number, z: number) => fx.slice(a * 48000, z * 48000).reduce((n, x) => n + Math.abs(x), 0)
    expect(fuerza(1.45, 1.75)).toBeGreaterThan(fuerza(0.5, 0.8)) // la salpicadura suena cuando toca el agua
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

;(ffmpegDisponible() && chromeBin() ? describe : describe.skip)("animación con Chrome", () => {
  it("el catálogo del guion es el mismo que sabe dibujar anim.js y nada truena", async () => {
    const l = await abrirLienzo()
    try {
      const c = await l.corre("CATALOGO")
      expect([...c.objetos].sort()).toEqual([...OBJETOS].sort())
      expect([...c.lugares].sort()).toEqual([...LUGARES].sort())
      const boca = Array(120).fill(0.5)
      for (const [i, accion] of ACCIONES.entries()) {
        await l.escena({ dur: 4, lugar: LUGARES[i % LUGARES.length], accion, objetos: [{ id: OBJETOS[i], efecto: "hunde" }, { id: OBJETOS[i + 13], efecto: "cruza" }], boca })
        expect((await l.cuadro(1.7)).equals(await l.cuadro(2.3))).toBe(false) // siempre hay movimiento
      }
    } finally { l.cerrar() }
  }, 60_000)

  it("el reto deja segundos para pensar y el video sale completo", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "historia-ninos-prueba-"))
    const ff = (a: string[]) => { const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", ...a]); if (r.status) throw new Error(String(r.stderr)) }
    try {
      const barco = [{ id: "barco", efecto: "flota" }]
      const g: any = { ninos: true, escenas: [
        { capitulo: "A", narracion: "Mira ese barco enorme.", lugar: "puerto", accion: "senala", objetos: barco },
        { capitulo: "A", narracion: "¿Flota por ligero, por hueco o por rápido?", lugar: "puerto", accion: "piensa", objetos: barco, reto: true },
        { capitulo: "B", narracion: "¡Por hueco!", lugar: "cocina", accion: "sorpresa", objetos: barco },
        { capitulo: "Final", cierre: true, narracion: "¡Misterio resuelto!", titulo: "¡Misterio resuelto!", sub: "Tuki ya busca el siguiente" },
      ] }
      const voces: string[] = []
      for (const i of g.escenas.keys()) { const v = path.join(dir, `v${i}.mp3`); ff(["-f", "lavfi", "-i", `sine=f=${300 + i * 90}:d=2`, v]); voces.push(v) }
      const r: any = await producirTuki(g, voces, dir)
      expect(r.inicios[2] - r.inicios[1] - (r.inicios[1] - r.inicios[0])).toBeCloseTo(RETO_SEG, 1)
      const p = spawnSync("ffprobe", ["-v", "error", "-count_packets", "-show_entries", "stream=codec_type,width,height,nb_read_packets,duration", "-of", "json", r.archivo], { encoding: "utf8" })
      const [v, a] = JSON.parse(p.stdout).streams
      expect(v).toMatchObject({ width: 1920, height: 1080 })
      expect(Number(v.nb_read_packets) / 30).toBeCloseTo(r.segundos, 1) // ningún cuadro perdido
      expect(Math.abs(a.duration - r.segundos)).toBeLessThan(0.2)
      if (process.env.HISTORIA_SALIDA) fs.copyFileSync(r.archivo, path.join(process.env.HISTORIA_SALIDA, "ninos.mp4"))
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  }, 180_000)
})
