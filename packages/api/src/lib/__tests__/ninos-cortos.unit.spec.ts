import { spawnSync } from "child_process"
import fs from "fs"
import os from "os"
import path from "path"

import { chromeBin } from "../fabrica/poster"
import { ffmpegDisponible } from "../fabrica/video"
import { conSonido } from "../fabrica/historia"
import { ajustarMomentos } from "../fabrica/historia-cortos"
import { FINAL_CORTO, assCorto, escenasCorto, momentosDeRelleno, producirCortoNinos } from "../fabrica/ninos-cortos"
import { cambiarNinos, cfgNinos } from "../fabrica/ninos-config"
import { gastoNinosMes, ninosDelDia, puedeNinos, siguienteTema, sinNinos, temasHechos } from "../fabrica/ninos-diario"
import { abrirLienzo } from "../fabrica/tuki"
import { validarNinos, sistemaNinos } from "../fabrica/historia-ninos"
import { GANCHOS, TIPOS_GANCHO, ganchoQueToca, textoGancho } from "../fabrica/ninos-ganchos"

const barco = [{ id: "barco", efecto: "quieto" }]
const guion = (): any => ({
  ninos: true, titulo_seo: "¿Por qué flota un barco?", personaje: { id: "mila" },
  escenas: [
    ...["A", "B", "C", "D"].flatMap((capitulo) => Array.from({ length: 4 }, (_, k) => ({ capitulo, narracion: `Frase ${k + 1} de la parte ${capitulo}.`, lugar: "puerto", accion: "habla", objetos: barco, ...(capitulo === "B" && k === 3 ? { reto: true } : {}) }))),
    { capitulo: "Final", cierre: true, narracion: "¡Listo!", titulo: "x", sub: "y" },
  ],
})
const INICIOS = Array.from({ length: 17 }, (_, i) => i * 8)

describe("cortos y video diario para niños", () => {
  it("sin IA salen 3 momentos de partes distintas y nunca de la respuesta", () => {
    const g = guion()
    const m = ajustarMomentos(momentosDeRelleno(g, INICIOS), g, INICIOS, 3)
    expect(m.map((x: any) => [x.desde, x.hasta])).toEqual([[0, 3], [4, 7], [8, 11]])
  })
  it("cada corto conserva tiempos, personaje y reto, y sólo la última escena lleva el remate", () => {
    const e = escenasCorto(guion(), INICIOS.map((t) => t + t * 0.0013), { desde: 4, hasta: 7, titulo: "T", gancho: "G" })
    expect(e.reduce((a: number, x: any) => a + x.cuadros, 0)).toBe(Math.round(32 * 1.0013 * 30))
    expect(e.every((x: any) => x.e.vertical && x.e.personaje.id === "mila" && x.e.titular === "G")).toBe(true)
    expect(e.map((x: any) => x.e.remate)).toEqual([undefined, undefined, undefined, FINAL_CORTO])
    expect(assCorto(e[3].narracion, e[3].e)).toContain("¡Piensa!")
    expect(assCorto(e[0].narracion, e[0].e)).not.toContain("¡Piensa!")
  })
  it("los seis ganchos se turnan y quedan en la primera escena", () => {
    const orden = TIPOS_GANCHO.reduce((a: string[]) => [...a, ganchoQueToca(a[a.length - 1])], [] as string[])
    expect(orden).toEqual(TIPOS_GANCHO)
    expect(ganchoQueToca("error")).toBe("imposible")
    expect(textoGancho("«¿Flota {o} no?»  ")).toBe("¿Flota o no?")
    expect(sistemaNinos({ gancho: "verdad" })).toContain(GANCHOS.verdad)
    const partes = [{ nombre: "A", escenas: [{ narracion: "¿Flota un barco?", lugar: "puerto", accion: "habla", objetos: [] }, { narracion: "Sí.", lugar: "puerto", accion: "habla", objetos: [] }] }]
    const g: any = validarNinos({ titulo_seo: "¿Flota?", gancho: "¿Flota algo tan pesado?", hashtags: [], descripcion: "d", partes }, { gancho: "reto" })
    expect(g.gancho).toEqual({ tipo: "reto", texto: "¿Flota algo tan pesado?" })
    expect(g.escenas[0].gancho).toEqual(g.gancho)
    expect(g.escenas[1].gancho).toBeUndefined()
  })
  it("el diario viene apagado, toma el siguiente tema sin hacer y respeta el tope", () => {
    expect(cfgNinos(null)).toMatchObject({ diario: false, tope: 25 })
    expect(cambiarNinos({ diario: true, tope: 40 }, { voz: "nina" })).toMatchObject({ diario: true, tope: 40 })
    expect(cfgNinos({ tope: -3 }).tope).toBe(25)
    expect(siguienteTema(["¿Uno?", "¿Dos?"], ["uno"])).toBe("¿Dos?")
    expect(siguienteTema(["¿Uno?"], ["¿UNO?"])).toBeUndefined()
    expect(puedeNinos(24, 25).ok).toBe(true)
    expect(puedeNinos(24.5, 25).ok).toBe(false)
  })
})

;(process.env.PRUEBA_PG ? describe : describe.skip)("gasto y temas en Postgres", () => {
  it("separa el gasto de niños del de HETNA y hace uno al día", async () => {
    const knex = require(process.env.PRUEBA_KNEX as string)({ client: "pg", connection: process.env.PRUEBA_PG })
    try {
      const est = require("../fabrica/estudio")
      await est.asegurarEstudio(knex)
      await knex("hetna_estudio").del()
      const fila = (id: string, x: any) => knex("hetna_estudio").insert({ id, dia: "2020-01-01", tipo: "explicativo_largo", estado: "listo", costo_usd: 0.45, ...x, guion: JSON.stringify(x.guion) })
      await fila("a", { guion: { historia: true, ninos: true, pedido: "¿Uno?" } })
      await fila("b", { estado: "error", guion: { historia: true, ninos: true, pedido: "¿Dos?" } })
      await fila("c", { dia: est.diaMx(), costo_usd: 2, guion: { historia: true } })
      expect(await gastoNinosMes(knex)).toBe(1.4)
      expect(await temasHechos(knex)).toEqual(["¿Uno?"])
      expect(await est.gastoDeHoy(knex)).toBe(2)
      expect(Number((await sinNinos(knex("hetna_estudio")).sum({ s: "costo_usd" }).first()).s)).toBe(2)
      const scope = { resolve: () => knex }
      expect((await ninosDelDia(scope)).motivo).toBe("está apagado")
      await est.guardarEstudioCfg(knex, { ninos: { diario: true } })
      await fila("d", { dia: est.diaMx(), guion: { ninos: true } })
      expect((await ninosDelDia(scope)).motivo).toMatch("hoy")
      expect(await est.gastoDeHoy(knex)).toBe(2)
    } finally { await knex.destroy() }
  }, 30_000)
})

;(ffmpegDisponible() && chromeBin() ? describe : describe.skip)("corto con Chrome", () => {
  it("sale vertical, completo, con sonido, y el lienzo vuelve a horizontal", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cortos-ninos-prueba-"))
    try {
      const origen = path.join(dir, "largo.mp4")
      const f = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=s=320x180:r=30:d=12", "-f", "lavfi", "-i", "sine=f=300:d=12", "-shortest", origen])
      if (f.status) throw new Error(String(f.stderr))
      const inicios = INICIOS.map((t) => t / 8)
      const r = await producirCortoNinos(guion(), inicios, { desde: 4, hasta: 6, titulo: "¿Por qué flota?", gancho: "¿Por qué flota?" }, origen, dir)
      const p = spawnSync("ffprobe", ["-v", "error", "-count_packets", "-select_streams", "v", "-show_entries", "stream=width,height,nb_read_packets", "-of", "json", r.archivo], { encoding: "utf8" })
      expect(JSON.parse(p.stdout).streams[0]).toMatchObject({ width: 1080, height: 1920, nb_read_packets: "90" })
      expect(await conSonido(r.archivo)).toBe(true)
      if (process.env.HISTORIA_SALIDA) fs.copyFileSync(r.archivo, path.join(process.env.HISTORIA_SALIDA, "corto-ninos.mp4"))
      // Con arranque hablado: se suma al principio y sigue sonando
      const voz = path.join(dir, "gancho.wav")
      spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=f=500:d=1.75", voz])
      const con = await producirCortoNinos(guion(), inicios, { desde: 4, hasta: 6, titulo: "T", gancho: "T" }, origen, dir, 1, { tipo: "adivina", texto: "¿Quién soy?", voz })
      expect(con.segundos).toBe(r.segundos + 2)
      expect(await conSonido(con.archivo)).toBe(true)
      if (process.env.HISTORIA_SALIDA) fs.copyFileSync(con.archivo, path.join(process.env.HISTORIA_SALIDA, "corto-gancho.mp4"))
      const l = await abrirLienzo()
      try {
        const x = { dur: 4, lugar: "puerto", accion: "habla", objetos: barco }
        const cuadros: Buffer[] = []
        for (const tipo of TIPOS_GANCHO) { await l.escena({ ...x, gancho: { tipo, texto: "¿Flota algo tan pesado como un barco?" } }); cuadros.push(await l.cuadro(1.3)) }
        expect(new Set(cuadros.map((b) => b.toString("base64"))).size).toBe(6)
        if (process.env.HISTORIA_SALIDA) cuadros.forEach((b, i) => fs.writeFileSync(path.join(process.env.HISTORIA_SALIDA!, `g${i}.jpg`), b))
        const e = { dur: 4, lugar: "campo", accion: "habla", objetos: [] }
        await l.escena(e); const antes = await l.cuadro(1)
        await l.escena({ ...e, vertical: true, titular: "Hola" }); await l.cuadro(1)
        await l.escena(e); expect((await l.cuadro(1)).equals(antes)).toBe(true)
      } finally { l.cerrar() }
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
})
