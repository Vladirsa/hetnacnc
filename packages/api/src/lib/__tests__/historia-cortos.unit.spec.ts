import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"

import { CTA_HISTORIA, ajustarMomentos, baseVertical, iniciosDeClaves, iniciosHistoria, ligaHistoria, subsDeEscenas } from "../fabrica/historia-cortos"
import { producirHistoria } from "../fabrica/historia"
import { renderCorto, textoConLargo } from "../fabrica/cortos-video"
import { ffmpegDisponible } from "../fabrica/video"

// 4 partes de 4 escenas de 9 s y el cierre
const g: any = { escenas: [...Array.from({ length: 16 }, (_, i) => ({ capitulo: `P${Math.floor(i / 4) + 1}`, narracion: `Escena ${i + 1} con su frase completa.` })), { capitulo: "Cierre", cierre: true, narracion: "Fin." }] }
const inicios = g.escenas.map((_: any, i: number) => i * 9)
const m = (desde: number, hasta: number, titulo = "¿Por qué?") => ({ desde, hasta, titulo, gancho: "Mira", descripcion: "x" })

describe("cortos de una historia", () => {
  it("acepta de 20 a 55 s, sin encimar y sin la última parte (la respuesta)", () => {
    const r = ajustarMomentos([m(1, 4), m(3, 6), m(12, 14), m(5, 8), m(9, 9), m(0, 3), m(6, 2), m(9, 12, "")], g, inicios)
    expect(r.map((x: any) => [x.desde, x.hasta])).toEqual([[0, 3], [4, 7]])
    expect(r[0]).toMatchObject({ ini: 0, fin: 36 })
  })
  it("si dura de más quita del inicio y si dura de menos agrega antes: la pregunta final se queda", () => {
    expect(ajustarMomentos([m(1, 12)], g, inicios)[0]).toMatchObject({ desde: 6, hasta: 11 })
    expect(ajustarMomentos([m(8, 8)], g, inicios)[0]).toMatchObject({ desde: 5, hasta: 7 })
    expect(ajustarMomentos(null as any, g, inicios)).toEqual([])
  })
  it("subtítulos con tiempos del corto", () => {
    expect(subsDeEscenas(g, inicios, 4, 5)).toEqual([{ texto: g.escenas[4].narracion, inicio: 0, fin: 8.5 }, { texto: g.escenas[5].narracion, inicio: 9, fin: 17.5 }])
  })
  it("ubica las escenas por los cuadros clave o dice que no puede", () => {
    // escenas de 300, 200 y 520 cuadros: hay claves extra cada 250
    const claves = [0, 250, 300, 500, 750, 1000].map((x) => x / 24)
    expect(iniciosDeClaves(claves, 3)!.map((t) => Math.round(t * 24))).toEqual([0, 300, 500])
    expect(iniciosDeClaves(claves, 4)).toBeNull()
  })
  it("al publicar el corto agrega la liga de la historia sólo si ya salió en YouTube", async () => {
    const knex = (resultado: any) => (tabla: string) => ({ where: () => ({ first: async () => (tabla === "hetna_estudio" ? { post_id: "p" } : tabla.includes("config") ? { valor: [{ id: "f", historia: "h", cortos: [{ post_id: "corto" }] }] } : { resultado }) }) })
    expect(await ligaHistoria(knex({ youtube: { ok: false } }), "h")).toBeNull()
    expect(await textoConLargo(knex({ youtube: { ok: true, url: "https://youtu.be/a" } }), "corto", "Título\nTexto")).toContain("Video completo: https://youtu.be/a")
    expect(await textoConLargo(knex(null), "corto", "Texto")).toBe("Texto")
  })
})

;(ffmpegDisponible() ? it : it.skip)("de una historia armada sale un corto vertical con su voz y subtítulos", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "historia-corto-prueba-"))
  const ff = (a: string[]) => { const r = spawnSync("ffmpeg", ["-loglevel", "error", "-y", ...a]); if (r.status) throw new Error(String(r.stderr)) }
  try {
    // 3 escenas de más de 10 s: así aparecen cuadros clave intermedios
    const h: any = { escenas: [...["P1", "P1", "P2"].map((capitulo, i) => ({ capitulo, narracion: `Esta es la frase número ${i + 1} de la prueba, ¿y luego?` })), { capitulo: "Cierre", cierre: true, narracion: "Fin", titulo: "t", sub: "s" }] }
    const imgs: string[] = [], voces: string[] = [], vert: string[] = []
    for (const i of h.escenas.keys()) {
      const a = path.join(dir, `i${i}.jpg`), b = path.join(dir, `w${i}.jpg`), v = path.join(dir, `v${i}.mp3`)
      ff(["-f", "lavfi", "-i", `testsrc2=s=2880x1620:r=1,hue=h=${i * 60}`, "-frames:v", "1", a])
      ff(["-f", "lavfi", "-i", `testsrc2=s=1620x2880:r=1,hue=h=${i * 60}`, "-frames:v", "1", b])
      ff(["-f", "lavfi", "-i", `sine=f=${300 + i * 90}:d=${i === 3 ? 3 : 11 + i}`, v])
      imgs.push(a); vert.push(b); voces.push(v)
    }
    const r: any = await producirHistoria(h, imgs, voces, dir)
    // Los tiempos guardados y los leídos del archivo (historias anteriores) coinciden
    const leidos = iniciosHistoria(h, r.archivo)
    leidos.forEach((t, i) => expect(Math.abs(t - r.inicios[i])).toBeLessThan(0.05))
    const c = { id: "c1", ini: leidos[0], fin: leidos[2], cortes: leidos.slice(0, 3) }
    const base = await baseVertical(c, vert.slice(0, 2), r.archivo, dir)
    const salida = path.join(dir, "corto.mp4")
    const info = await renderCorto({ origen: base, ini: 0, dur: +(c.fin - c.ini).toFixed(2), ancho: 1080, alto: 1920, apoyos: [], logo: null, musica: null, salida, dir, escenas: [c.cortes[1]], textos: { subs: subsDeEscenas(h, leidos, 0, 1), gancho: "Mira esto", cta: CTA_HISTORIA } } as any)
    expect(info).toMatchObject({ ancho: 1080, alto: 1920, audio: true })
    expect(info.subtitulos).toBeGreaterThan(4)
    if (process.env.HISTORIA_SALIDA) fs.copyFileSync(salida, path.join(process.env.HISTORIA_SALIDA, "corto.mp4"))
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}, 300_000)
