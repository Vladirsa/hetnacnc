import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"

import {
  MAX_SEG, MIN_SEG, PLANTILLA, analizar, argsCorto, assCorto, colocarApoyos, colorAss, datosVideo, diaLibre, elegirCuadros, encuadre, faltaParaProgramar,
  leerEscenas, leerSilencios, normalizarCortes, prepararImagen, renderCorto, segmentosSinTexto, siguienteEstado, sinEncimar, subsDeSegmento, tituloYDescripcion,
  corteTikTok, faltaParaTikTok, tramosDeHabla, tramosPunch, validarCorto, versionTikTok,
} from "../fabrica/cortos-video"
import { ffmpegDisponible } from "../fabrica/video"

const encimados = (s: { ini: number; fin: number }[]) => s.some((a, i) => s.some((b, j) => i < j && Math.min(a.fin, b.fin) - Math.max(a.ini, b.ini) > 0))

describe("cortos desde un video: análisis", () => {
  it("lee los silencios de la salida de FFmpeg (y cierra el que llega al final)", () => {
    const salida = "[silencedetect @ 0x1] silence_start: 3.2\n[silencedetect @ 0x1] silence_end: 4.9 | silence_duration: 1.7\nruido\n[silencedetect @ 0x1] silence_start: 58\n"
    expect(leerSilencios(salida, 60)).toEqual([{ ini: 3.2, fin: 4.9 }, { ini: 58, fin: 60 }])
    expect(leerSilencios("", 60)).toEqual([])
  })
  it("lee los cambios de escena sin repetir y en orden", () => {
    expect(leerEscenas("[Parsed_showinfo_2 @ 0x] n:0 pts:1 pts_time:12.5 x\n[Parsed_showinfo_2 @ 0x] n:1 pts:2 pts_time:4.004\npts_time:12.5")).toEqual([4, 12.5])
  })
  it("lo que no es silencio es habla", () => {
    expect(tramosDeHabla([{ ini: 0, fin: 2 }, { ini: 10, fin: 12 }], 30)).toEqual([{ ini: 2, fin: 10 }, { ini: 12, fin: 30 }])
    expect(tramosDeHabla([], 30)).toEqual([{ ini: 0, fin: 30 }])
  })
})

describe("cortos desde un video: elegir momentos sin transcripción", () => {
  // Alguien habla 28 s y calla 2 s, diez veces (5 min)
  const silencios = Array.from({ length: 10 }, (_, k) => ({ ini: k * 30 + 28, fin: k * 30 + 30 }))
  it("saca momentos de 20 a 55 s que no se enciman, en orden y a lo más N", () => {
    const r = segmentosSinTexto(silencios, [], 300, { n: 5 })
    expect(r).toHaveLength(5)
    for (const s of r) {
      expect(s.fin - s.ini).toBeGreaterThanOrEqual(MIN_SEG)
      expect(s.fin - s.ini).toBeLessThanOrEqual(MAX_SEG)
      expect(s.fin).toBeLessThanOrEqual(300)
    }
    expect(encimados(r)).toBe(false)
    expect(r.map((s) => s.ini)).toEqual([...r.map((s) => s.ini)].sort((a, b) => a - b))
  })
  it("empieza donde alguien retoma la palabra y termina en una pausa", () => {
    const r = segmentosSinTexto(silencios, [], 300, { n: 10 })
    expect(r.every((s) => s.ini === 0 || silencios.some((p) => p.fin === s.ini))).toBe(true)
    expect(r.every((s) => silencios.some((p) => Math.abs(p.ini + 0.25 - s.fin) < 0.01))).toBe(true)
  })
  it("prefiere los tramos con más voz y descarta los que son casi puro silencio", () => {
    // 0–40 habla, 40–100 silencio, 100–160 habla
    const r = segmentosSinTexto([{ ini: 40, fin: 100 }], [], 160, { n: 5 })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((s) => s.actividad >= 0.5)).toBe(true)
    expect(r.some((s) => s.ini >= 40 && s.fin <= 100)).toBe(false)
  })
  it("sin pausas usa los cambios de escena o corta a los 40 s", () => {
    const r = segmentosSinTexto([], [38.5, 71], 200, { n: 3 })
    expect(r[0]).toMatchObject({ ini: 0, fin: 38.5 })
    expect(encimados(r)).toBe(false)
    expect(segmentosSinTexto([], [], 200, { n: 1 })[0]).toMatchObject({ ini: 0, fin: 40 })
  })
  it("un video mudo o muy corto no da momentos", () => {
    expect(segmentosSinTexto([{ ini: 0, fin: 120 }], [], 120)).toEqual([])
    expect(segmentosSinTexto([], [], 12)).toEqual([])
  })
  it("sinEncimar respeta la preferencia", () => {
    const r = sinEncimar([{ ini: 10, fin: 40 }, { ini: 30, fin: 60 }, { ini: 60, fin: 90 }], 5)
    expect(r).toEqual([{ ini: 10, fin: 40 }, { ini: 60, fin: 90 }])
  })
})

describe("cortos desde un video: momentos de la transcripción", () => {
  it("ajusta a 20–55 s, descarta lo que no cabe y lo encimado, y no pasa de N", () => {
    const r = normalizarCortes([
      { inicio: 10, fin: 18, gancho: "corto" }, // se alarga a 20 s
      { inicio: 15, fin: 50, gancho: "encimado" },
      { inicio: 100, fin: 190, gancho: "largo" }, // se recorta a 55 s
      { inicio: 295, fin: 300, gancho: "al final" }, // se recorre hacia atrás
      { inicio: NaN, fin: 5, gancho: "malo" },
      { inicio: 200, fin: 230, gancho: "bien" },
    ] as any, 300, { n: 4 })
    expect(r.map((c: any) => c.gancho)).toEqual(["corto", "largo", "bien", "al final"])
    // El orden en que llegan es la preferencia: con N = 2 se quedan los dos primeros que caben
    expect(normalizarCortes([{ inicio: 200, fin: 230 }, { inicio: 10, fin: 40 }, { inicio: 100, fin: 130 }], 300, { n: 2 }).map((c) => c.ini)).toEqual([10, 200])
    expect(r[0]).toMatchObject({ ini: 10, fin: 30 })
    expect(r[1]).toMatchObject({ ini: 100, fin: 155 })
    expect(encimados(r)).toBe(false)
    expect(normalizarCortes([{ inicio: 295, fin: 300 }], 300)[0]).toMatchObject({ ini: 280, fin: 300 })
    expect(normalizarCortes([{ inicio: 0, fin: 5 }], 12)).toEqual([])
  })
  it("los subtítulos salen sólo de la transcripción, con tiempos relativos al momento", () => {
    const segs = [{ inicio: 5, fin: 9, texto: "antes" }, { inicio: 9.5, fin: 14, texto: " La fresa se quema " }, { inicio: 28, fin: 33, texto: "sale del corte" }, { inicio: 40, fin: 44, texto: "después" }, { inicio: 15, fin: 16, texto: "  " }]
    expect(subsDeSegmento(segs, 10, 30)).toEqual([{ texto: "La fresa se quema", inicio: 0, fin: 4 }, { texto: "sale del corte", inicio: 18, fin: 20 }])
    expect(subsDeSegmento([], 10, 30)).toEqual([])
  })
  it("el título es la primera línea del texto de YouTube y nunca lleva la liga", () => {
    expect(tituloYDescripcion("Por qué se quema tu fresa\nBaja el avance.\n{{liga}}")).toEqual({ titulo: "Por qué se quema tu fresa", descripcion: "Baja el avance.\n{{liga}}" })
    expect(tituloYDescripcion("", "Gancho")).toEqual({ titulo: "Gancho", descripcion: "" })
  })
})

describe("cortos desde un video: plan del render", () => {
  it("decide el encuadre", () => {
    expect(encuadre(1080, 1920)).toBe("cubrir")
    expect(encuadre(1920, 1080)).toBe("fondo_borroso")
    expect(encuadre(1080, 1080)).toBe("fondo_borroso")
    expect(encuadre(0, 0)).toBe("fondo_borroso")
  })
  it("las tomas de apoyo duran 1.5–3 s, no se enciman, van después del gancho y no pasan del 35 %", () => {
    for (const dur of [20, 27.5, 40, 55]) {
      const a = colocarApoyos(dur, 10)
      expect(a.length).toBeGreaterThan(0)
      expect(a.reduce((s, x) => s + x.dura, 0)).toBeLessThanOrEqual(dur * 0.35 + 0.001)
      for (const [k, x] of a.entries()) {
        expect(x.dura).toBeGreaterThanOrEqual(1.5)
        expect(x.dura).toBeLessThanOrEqual(3)
        expect(x.desde).toBeGreaterThanOrEqual(PLANTILLA.gancho_seg)
        expect(x.desde + x.dura).toBeLessThanOrEqual(dur - 2)
        if (k) expect(x.desde).toBeGreaterThanOrEqual(a[k - 1].desde + a[k - 1].dura + 1)
      }
    }
    expect(colocarApoyos(40, 2)).toHaveLength(2)
    expect(colocarApoyos(40, 0)).toEqual([])
    // Aunque se pida una plantilla abusiva, el tope del 35 % manda
    const abusiva = colocarApoyos(20, 50, { dura: 3, cada: 3, desde: 2, min: 1.5, max: 3, max_fraccion: 0.35 })
    expect(abusiva.reduce((s, x) => s + x.dura, 0)).toBeLessThanOrEqual(7)
  })
  it("los acercamientos cubren todo el corto sin huecos y se pegan a los cambios de escena", () => {
    const t = tramosPunch(30, [8.2, 21])
    expect(t[0].desde).toBe(0)
    expect(t[t.length - 1].hasta).toBe(30)
    for (const [k, x] of t.entries()) { if (k) expect(x.desde).toBe(t[k - 1].hasta); expect(x.hasta - x.desde).toBeGreaterThanOrEqual(1.5) }
    expect(t.some((x) => x.desde === 8.2)).toBe(true)
    expect(new Set(t.map((x) => x.zoom)).size).toBeGreaterThan(1)
    expect(tramosPunch(3)).toEqual([{ desde: 0, hasta: 3, zoom: 1 }])
  })
  it("elige cuadros detallados, fuera del momento y separados", () => {
    const c = [{ t: 12, peso: 900 }, { t: 14, peso: 800 }, { t: 50, peso: 700 }, { t: 54, peso: 650 }, { t: 90, peso: 100 }]
    expect(elegirCuadros(c, { ini: 5, fin: 30 }, 2)).toEqual([50, 90])
    expect(elegirCuadros(c, { ini: 100, fin: 130 }, 3, [50])).toEqual([12, 90])
    expect(elegirCuadros([], { ini: 0, fin: 20 }, 3)).toEqual([])
  })
  it("arma los argumentos de FFmpeg (horizontal, con apoyos, logo y música)", () => {
    const { args, total, filtro } = argsCorto({
      origen: "/v/in.mp4", ini: 12.5, dur: 30, ancho: 1920, alto: 1080, salida: "/t/out.mp4", ass: "/t/c.ass", fuentes: "/f",
      apoyos: [{ archivo: "/t/a.png", desde: 4.5, dura: 2.2 }, { archivo: "/t/b.png", desde: 12.5, dura: 2.2 }],
      tramos: tramosPunch(30), logo: { archivo: "/m/logo.png", ancho: 800, alto: 200 }, musica: "/m/pista.mp3",
    })
    expect(total).toBe(32.2)
    expect(args.slice(0, 6)).toEqual(["-ss", "12.50", "-t", "30.00", "-i", "/v/in.mp4"])
    expect(args.filter((a) => a === "-i")).toHaveLength(5)
    expect(args[args.length - 1]).toBe("/t/out.mp4")
    expect(args.join(" ")).toContain("-map [vout] -map [aout]")
    expect(filtro).toContain("boxblur")
    expect(filtro).toContain("zoompan")
    expect(filtro).toContain("xfade=transition=fade")
    expect(filtro).toContain("0xFFD21F")
    expect(filtro).toContain("sidechaincompress")
    expect(filtro).toContain("ass='/t/c.ass'")
    // La segunda toma entra deslizándose
    expect(filtro).toContain("W*(1-(t-12.50)/0.3)")
  })
  it("vertical y sin extras: sin fondo borroso ni música, y el audio es el original", () => {
    const { args, filtro } = argsCorto({ origen: "in.mp4", ini: 0, dur: 20, ancho: 1080, alto: 1920, salida: "o.mp4", ass: "c.ass", fuentes: "f", apoyos: [], tramos: [{ desde: 0, hasta: 20, zoom: 1 }], logo: null, musica: null })
    expect(filtro).not.toContain("boxblur")
    expect(filtro).not.toContain("sidechaincompress")
    expect(filtro).not.toContain("concat")
    expect(args.join(" ")).toContain("-map [vout] -map [voz]")
    expect(args.filter((a) => a === "-i")).toHaveLength(1)
  })
  it("textos: subtítulos amarillos sólo con transcripción; sin ella, gancho y cintilla", () => {
    expect(colorAss("FFD21F")).toBe("&H001FD2FF")
    const con = assCorto({ subs: [{ texto: "la fresa se quema por el avance", inicio: 0, fin: 4 }], gancho: "Tu fresa se quema", cintilla: "Tu fresa se quema", cta: "Cotiza gratis", dur: 30, total: 32.2 })
    expect(con.subtitulos).toBeGreaterThan(0)
    expect(con.ass).toContain("Style: Sub,Archivo ExtraBold,112,&H001FD2FF")
    expect(con.ass).toContain("TU FRESA SE QUEMA")
    expect(con.ass).not.toContain(",Cintilla,,")
    expect(con.ass).toContain("hetnacnc.com")
    const sin = assCorto({ subs: [], gancho: "", cintilla: "", cta: "Cotiza gratis", dur: 30, total: 32.2 })
    expect(sin.subtitulos).toBe(0)
    expect(sin.ass).not.toContain(",Gancho,,")
    expect(sin.ass).toContain("Cotiza gratis")
    const titulo = assCorto({ subs: [], gancho: "Mi {título}", cintilla: "Mi título", cta: "x", dur: 30, total: 32.2 })
    expect(titulo.ass).toContain(",Cintilla,,")
    expect(titulo.ass).toContain("MI TÍTULO")
  })
})

describe("cortos desde un video: revisión y estados", () => {
  const bien = { duracion: 32, video: true, audio: true, volumenMaxDb: -3, ancho: 1080, alto: 1920 }
  it("revisa duración, tamaño y que el audio se oiga", () => {
    expect(validarCorto(bien)).toEqual([])
    expect(validarCorto({ ...bien, duracion: 9 })[0]).toContain("mínimo 15 s")
    expect(validarCorto({ ...bien, ancho: 1920, alto: 1080 })[0]).toContain("1080×1920")
    expect(validarCorto({ ...bien, audio: false })).toEqual(["no tiene audio"])
    expect(validarCorto({ ...bien, volumenMaxDb: -70 })).toEqual(["el audio no se oye (silencio)"])
    expect(validarCorto({ ...bien, volumenMaxDb: null })).toEqual(["el audio no se oye (silencio)"])
  })
  it("sólo permite los pasos válidos", () => {
    expect(siguienteEstado("procesando", "hecho")).toBe("listo")
    expect(siguienteEstado("procesando", "fallo")).toBe("error")
    expect(siguienteEstado("listo", "programar")).toBe("programado")
    expect(siguienteEstado("listo", "descartar")).toBe("descartado")
    expect(siguienteEstado("error", "rehacer")).toBe("procesando")
    expect(siguienteEstado("error", "programar")).toBeNull()
    expect(siguienteEstado("procesando", "programar")).toBeNull()
    expect(siguienteEstado("programado", "descartar")).toBeNull()
    expect(siguienteEstado("descartado", "rehacer")).toBeNull()
    expect(siguienteEstado("raro", "hecho")).toBeNull()
  })
  it("no se programa sin título, sin archivo o si no está listo", () => {
    expect(faltaParaProgramar({ estado: "listo", titulo: "Hola", video_url: "https://x/a.mp4" })).toBeNull()
    expect(faltaParaProgramar({ estado: "listo", titulo: " ", video_url: "https://x/a.mp4" })).toContain("título")
    expect(faltaParaProgramar({ estado: "listo", titulo: "Hola", video_url: "https://x/a.mp4", falta_texto: true })).toContain("título")
    expect(faltaParaProgramar({ estado: "listo", titulo: "Hola" })).toContain("archivo")
    expect(faltaParaProgramar({ estado: "procesando", titulo: "Hola", video_url: "x" })).toContain("no está listo")
    expect(faltaParaProgramar({ estado: "programado", titulo: "Hola", video_url: "x" })).toContain("ya está programado")
  })
  it("a TikTok sólo va un corto listo, y repetirlo se confirma", () => {
    const c = { estado: "listo", video_url: "x" }
    expect(faltaParaTikTok(c)).toBeNull()
    expect(faltaParaTikTok({ ...c, estado: "programado" }, "error")).toBeNull()
    expect(faltaParaTikTok({ ...c, estado: "procesando" })).toMatch(/no está listo/)
    expect(faltaParaTikTok({ estado: "listo" })).toMatch(/no está listo/)
    expect(faltaParaTikTok(c, "enviando", true)).toMatch(/ya se está enviando/)
    for (const e of ["bandeja", "publicada", "dudoso"]) {
      expect(faltaParaTikTok(c, e)).toMatch(/Confirma/)
      expect(faltaParaTikTok(c, e, true)).toBeNull()
    }
    // Se corta antes de que empiece el fundido hacia la tarjeta
    expect(corteTikTok(30 + PLANTILLA.cierre_seg - PLANTILLA.fundido_cierre)).toBeLessThan(30 - PLANTILLA.fundido_cierre)
  })
  it("uno por día: se recorre al siguiente día libre", () => {
    const d = new Date("2026-03-10T01:00:00Z") // 9 de marzo, 19 h en México
    expect(diaLibre(d, []).toISOString()).toBe(d.toISOString())
    expect(diaLibre(d, ["2026-03-10T02:00:00Z"]).toISOString()).toBe("2026-03-11T01:00:00.000Z")
    expect(diaLibre(d, ["2026-03-10T02:00:00Z", new Date("2026-03-11T01:00:00Z"), null as any]).toISOString()).toBe("2026-03-12T01:00:00.000Z")
  })
})

// Render de verdad con FFmpeg sobre un video sintético (se salta si el equipo no tiene FFmpeg)
const conFfmpeg = ffmpegDisponible() ? describe : describe.skip
conFfmpeg("cortos desde un video: render real", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cortos-prueba-"))
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))
  it("analiza un video horizontal de 70 s y arma un corto vertical que pasa la revisión", async () => {
    const origen = path.join(dir, "largo.mp4")
    // Tres escenas distintas y un tono que calla 1.5 s cada 12 s (hace de voz con pausas)
    const g = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi", "-i", "testsrc2=s=1280x720:r=30:d=25", "-f", "lavfi", "-i", "smptebars=s=1280x720:r=30:d=20", "-f", "lavfi", "-i", "testsrc=s=1280x720:r=30:d=25",
      "-f", "lavfi", "-i", "aevalsrc='0.4*sin(2*PI*220*t)*gt(mod(t,12),1.5)':s=48000:d=70",
      "-filter_complex", "[0:v][1:v][2:v]concat=n=3:v=1:a=0,format=yuv420p[v]", "-map", "[v]", "-map", "3:a", "-c:v", "libx264", "-preset", "ultrafast", "-g", "30", "-c:a", "aac", "-shortest", origen], { encoding: "utf8" })
    expect(g.status).toBe(0)
    const dv = await datosVideo(origen)
    expect(dv).toMatchObject({ video: true, audio: true, ancho: 1280, alto: 720 })
    const t0 = Date.now()
    const salidaAnalisis = await analizar(origen, true)
    const tAnalisis = Date.now() - t0
    const silencios = leerSilencios(salidaAnalisis, dv.duracion)
    const escenas = leerEscenas(salidaAnalisis)
    expect(silencios.length).toBeGreaterThanOrEqual(4)
    expect(escenas.some((e) => Math.abs(e - 25) < 1.5)).toBe(true)
    const segs = segmentosSinTexto(silencios, escenas, dv.duracion, { n: 5 })
    expect(segs.length).toBeGreaterThanOrEqual(2)
    const seg = segs[0]
    const dur = +(seg.fin - seg.ini).toFixed(2)
    // Apoyos: un cuadro del mismo video y una "foto del dueño"
    const foto = path.join(dir, "foto-dueno.jpg")
    spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "mandelbrot=s=1600x1200", "-frames:v", "1", foto])
    const apoyoFoto = path.join(dir, "foto.png"), apoyoCuadro = path.join(dir, "cuadro.png")
    await prepararImagen(foto, apoyoFoto)
    await prepararImagen(origen, apoyoCuadro, 50)
    const huecos = colocarApoyos(dur, 2)
    expect(huecos).toHaveLength(2)
    const salida = path.join(dir, "corto.mp4")
    const t1 = Date.now()
    const info = await renderCorto({
      origen, ini: seg.ini, dur, ancho: dv.ancho, alto: dv.alto, salida, dir, logo: require("../fabrica/estudio").logoMarca(), musica: null,
      apoyos: [{ archivo: apoyoFoto, ...huecos[0] }, { archivo: apoyoCuadro, ...huecos[1] }],
      escenas: escenas.filter((e) => e > seg.ini && e < seg.fin).map((e) => e - seg.ini),
      textos: { subs: [{ texto: "prueba de subtítulos con tiempos", inicio: 2.5, fin: 6 }], gancho: "Gancho de prueba", cintilla: "Gancho de prueba" },
    })
    const tRender = Date.now() - t1
    expect(info).toMatchObject({ video: true, audio: true, ancho: 1080, alto: 1920 })
    expect(info.duracion).toBeGreaterThanOrEqual(MIN_SEG)
    expect(info.duracion).toBeLessThanOrEqual(MAX_SEG + PLANTILLA.cierre_seg)
    expect(Math.abs(info.duracion - (dur + PLANTILLA.cierre_seg - PLANTILLA.fundido_cierre))).toBeLessThan(0.3)
    expect(info.subtitulos).toBeGreaterThan(0)
    // Versión para TikTok: mismo corto, sin la tarjeta final (logo, llamada a la acción y hetnacnc.com)
    const tt = path.join(dir, "tiktok.mp4")
    const v = await versionTikTok(salida, tt)
    expect(v).toMatchObject({ video: true, audio: true, ancho: 1080, alto: 1920 })
    expect(v.duracion).toBeLessThanOrEqual(dur - PLANTILLA.fundido_cierre + 0.05)
    // El corto termina en la tarjeta (franja de arriba lisa, sin detalle); su versión para TikTok, no
    const detalle = (f: string) => {
      const x = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-sseof", "-0.2", "-i", f, "-frames:v", "1", "-vf", "crop=1080:400:0:700,scale=54:20,format=gray", "-f", "rawvideo", "-"])
      const b = [...x.stdout]
      expect(b.length).toBe(1080)
      return new Set(b).size
    }
    if (process.env.CORTOS_COPIA) fs.copyFileSync(tt, `${process.env.CORTOS_COPIA}.tiktok.mp4`)
    expect(detalle(tt)).toBeGreaterThan(20)
    if (process.env.CORTOS_INFORME) {
      fs.writeFileSync(process.env.CORTOS_INFORME, JSON.stringify({ origen_seg: dv.duracion, analisis_ms: tAnalisis, silencios: silencios.length, escenas, segmentos: segs, corto: { ...info, peso_mb: +(fs.statSync(salida).size / 1048576).toFixed(2), render_ms: tRender } }, null, 1))
      if (process.env.CORTOS_COPIA) fs.copyFileSync(salida, process.env.CORTOS_COPIA)
    }
  }, 600_000)
})
