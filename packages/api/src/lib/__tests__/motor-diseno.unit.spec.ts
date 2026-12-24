import fs from "fs"
import os from "os"
import path from "path"
import { spawnSync } from "child_process"

import { MARCA, anchoSeguro, colorAss, fuentesFaltantes, logoMarca } from "../fabrica/marca-video"
import {
  PLANTILLAS, PLANTILLA_BASE, argsDiseno, assDiseno, bloquesDePalabras, decidirArmado, enfasisDe, inicioCierre, listaPlantillas, nombrePlantilla,
  limpiarRotulos, palabrasEscena, plantillaPara, renderDiseno, renglones, rotuloLimpio, transiciones,
} from "../fabrica/motor-diseno"
import { PLANTILLA as PLANTILLA_CORTO, colorAss as colorAssCorto } from "../fabrica/cortos-video"
import { armar, assEstudio, audioArmado } from "../fabrica/estudio"
import { infoArchivo, validarSalida } from "../fabrica/clips-reales"
import { ffmpegDisponible } from "../fabrica/video"

const P = PLANTILLAS[PLANTILLA_BASE]

describe("marca de los videos", () => {
  it("el amarillo de la marca es el mismo en el video del día y en los cortos", () => {
    expect(MARCA.colores.acento).toBe("FFD21F")
    expect(colorAss(MARCA.colores.acento)).toBe("&H001FD2FF")
    expect(PLANTILLA_CORTO.acento).toBe(MARCA.colores.acento)
    expect(PLANTILLA_CORTO.fondo).toBe(MARCA.colores.fondo)
    expect(PLANTILLA_CORTO.fuente).toBe(MARCA.fuentes.titular)
    expect(colorAssCorto("FFD21F")).toBe(colorAss("FFD21F"))
  })
  it("las letras y el logo de la marca vienen en el repositorio", () => {
    expect(fuentesFaltantes()).toEqual([])
    expect(fuentesFaltantes("/no/existe")).toEqual([...MARCA.archivosFuente])
    const logo = logoMarca()
    expect(logo && logo.ancho > logo.alto).toBe(true)
  })
  it("los márgenes seguros dejan libre la zona de botones", () => {
    expect(MARCA.seguro.abajo).toBeGreaterThanOrEqual(400)
    expect(MARCA.seguro.derecha).toBeGreaterThan(MARCA.seguro.izquierda)
    expect(anchoSeguro()).toBe(780)
  })
})

describe("plantillas del motor de diseño", () => {
  it("hay una plantilla base y se encuentra por id", () => {
    expect(listaPlantillas()).toEqual([{ id: "taller-en-accion", nombre: "Taller en acción" }])
    expect(plantillaPara(null, "taller-en-accion").id).toBe("taller-en-accion")
    expect(nombrePlantilla("taller-en-accion")).toBe("Taller en acción")
    expect(nombrePlantilla("no-existe")).toBeNull()
    expect(nombrePlantilla(null)).toBeNull()
  })
  it("un id desconocido o un tema sin plantilla propia caen en la base", () => {
    expect(plantillaPara("laser", "borrada").id).toBe(PLANTILLA_BASE)
    expect(plantillaPara("laser").id).toBe(PLANTILLA_BASE)
    expect(plantillaPara().id).toBe(PLANTILLA_BASE)
  })
  it("cada plantilla respeta los márgenes seguros y el cierre mínimo", () => {
    for (const p of Object.values(PLANTILLAS)) {
      expect(p.subs.margen_v).toBeGreaterThanOrEqual(MARCA.seguro.abajo)
      expect(p.gancho.y).toBeGreaterThanOrEqual(MARCA.seguro.arriba)
      expect(p.cierre.min_seg).toBeGreaterThanOrEqual(2.5)
      expect(p.subs.max_palabras).toBeLessThanOrEqual(3)
      expect(p.transicion.dura).toBeLessThanOrEqual(0.5)
    }
  })
})

describe("transiciones entre clips", () => {
  it("la escena siguiente queda completa justo cuando empieza su voz", () => {
    const t = transiciones([3, 4, 5], P.transicion)
    expect(t.total).toBe(12)
    expect(t.cortes.map((c) => c.offset)).toEqual([2.7, 6.7])
    expect(t.cortes.map((c) => c.offset + c.dura)).toEqual([3, 7])
    // El primer clip dura su escena; los demás, su escena más la transición
    expect(t.largos).toEqual([3, 4.3, 5.3])
  })
  it("alterna los tipos de transición", () => {
    const t = transiciones([3, 3, 3, 3, 3, 3], P.transicion)
    expect(t.cortes.map((c) => c.tipo)).toEqual(["fade", "slideleft", "fade", "slideup", "fade"])
  })
  it("una escena muy corta acorta su transición", () => {
    const t = transiciones([3, 0.6, 3], P.transicion)
    expect(t.cortes[0].dura).toBe(0.2)
    expect(t.cortes[1].dura).toBe(0.2)
    expect(t.cortes[1].offset).toBe(3.4)
  })
  it("con un solo clip no hay transiciones", () => {
    expect(transiciones([5], P.transicion)).toEqual({ cortes: [], largos: [5], total: 5 })
  })
})

describe("palabras con su tiempo", () => {
  const al = [{ palabra: "El", inicio: 0.05, fin: 0.2 }, { palabra: "láser", inicio: 0.2, fin: 0.7 }, { palabra: "corta", inicio: 0.9, fin: 1.3 }]
  it("usa los tiempos de la voz cuando cuadran con el texto", () => {
    const r = palabrasEscena("El láser corta", 10, 12, al)
    expect(r.real).toBe(true)
    expect(r.palabras).toEqual([{ texto: "El", inicio: 10.05, fin: 10.2 }, { texto: "láser", inicio: 10.2, fin: 10.7 }, { texto: "corta", inicio: 10.9, fin: 11.3 }])
  })
  it("una palabra que la voz deletrea toma el tiempo de todas sus partes", () => {
    const voz = [{ palabra: "El", inicio: 0, fin: 0.2 }, { palabra: "ce", inicio: 0.2, fin: 0.4 }, { palabra: "ene", inicio: 0.4, fin: 0.6 }, { palabra: "ce", inicio: 0.6, fin: 0.8 }, { palabra: "corta", inicio: 0.9, fin: 1.3 }]
    const r = palabrasEscena("El CNC corta", 0, 2, voz, (x) => x.replace(/\bCNC\b/, "ce ene ce"))
    expect(r.real).toBe(true)
    expect(r.palabras[1]).toEqual({ texto: "CNC", inicio: 0.2, fin: 0.8 })
  })
  it("si la alineación no cuadra, NO se inventa: se reparte parejo y se dice", () => {
    const r = palabrasEscena("El láser corta acero", 0, 2, al)
    expect(r.real).toBe(false)
    expect(r.palabras).toHaveLength(4)
    expect(r.palabras[0].inicio).toBe(0.1)
    expect(r.palabras[3].fin).toBeCloseTo(2, 1)
  })
  it("sin alineación se reparte parejo; sin texto no hay palabras", () => {
    expect(palabrasEscena("uno dos", 0, 2).real).toBe(false)
    expect(palabrasEscena("uno dos", 0, 2, []).palabras).toHaveLength(2)
    expect(palabrasEscena("", 0, 2).palabras).toEqual([])
    expect(palabrasEscena("uno", 2, 2).palabras).toEqual([])
  })
  it("los tiempos no se salen de la escena", () => {
    const r = palabrasEscena("uno dos", 0, 1, [{ palabra: "uno", inicio: 0, fin: 0.5 }, { palabra: "dos", inicio: 0.6, fin: 1.8 }])
    expect(r.palabras[1].fin).toBe(1)
  })
})

describe("bloques de subtítulos", () => {
  const w = (texto: string, inicio: number, fin: number) => ({ texto, inicio, fin })
  it("no más de 3 palabras por bloque y cambia en la puntuación", () => {
    const b = bloquesDePalabras([w("Así", 0, 0.2), w("se", 0.2, 0.3), w("corta", 0.3, 0.6), w("bien.", 0.6, 0.9), w("Mira", 1, 1.2), w("esto", 1.2, 1.5)], P.subs)
    expect(b.map((x) => x.palabras.map((p) => p.texto).join(" "))).toEqual(["Así se corta", "bien.", "Mira esto"])
  })
  it("las palabras largas se parten para caber en el ancho seguro", () => {
    const b = bloquesDePalabras([w("Fabricación", 0, 0.5), w("automatizada", 0.5, 1), w("ya", 1, 1.2)], P.subs)
    expect(b.map((x) => x.palabras.length)).toEqual([1, 2])
    for (const x of b) expect(x.palabras.map((p) => p.texto).join(" ").length).toBeLessThanOrEqual(P.subs.max_letras)
  })
  it("una pausa larga abre bloque nuevo", () => {
    const b = bloquesDePalabras([w("uno", 0, 0.3), w("dos", 1.2, 1.5)], P.subs)
    expect(b).toHaveLength(2)
  })
  it("cada bloque termina cuando empieza el siguiente y no se pasa de la escena", () => {
    const b = bloquesDePalabras([w("uno", 0, 0.3), w("dos", 0.3, 0.6), w("tres", 0.6, 0.9), w("cuatro", 0.95, 1.4)], P.subs, 1.5)
    expect(b[0].fin).toBe(0.95)
    expect(b[1].fin).toBe(1.5)
    expect(b.every((x, i) => i === 0 || x.inicio >= b[i - 1].fin)).toBe(true)
  })
})

describe("rótulos, énfasis y cierre", () => {
  it("el rótulo es corto y nunca lleva precios ni promesas", () => {
    expect(rotuloLimpio("El problema.")).toBe("El problema")
    expect(rotuloLimpio("Paso 1")).toBe("Paso 1")
    expect(rotuloLimpio("Ahorra 50%")).toBe("")
    expect(rotuloLimpio("Cotiza gratis hoy")).toBe("")
    expect(rotuloLimpio("Desde $1500")).toBe("")
    expect(rotuloLimpio("Un rótulo demasiado largo para caber")).toBe("")
    expect(rotuloLimpio(null)).toBe("")
    // Emojis, puntuación final, más de 3 palabras y cifras que no sean el número del paso
    expect(rotuloLimpio("  La solución 🔧!! ")).toBe("La solución")
    expect(rotuloLimpio("Esto son cuatro palabras")).toBe("")
    expect(rotuloLimpio("Paso 12")).toBe("")
    expect(rotuloLimpio("3 errores")).toBe("")
    expect(rotuloLimpio("Oferta")).toBe("")
  })
  it("limpiarRotulos: ni gancho ni cierre, sin repetidos seguidos y máximo 3", () => {
    const r = limpiarRotulos([
      { rotulo: "Gancho" }, { rotulo: "El problema" }, { rotulo: "el problema" }, { rotulo: "Ahorra 50%" },
      { rotulo: "La causa" }, { rotulo: "La solución" }, { rotulo: "El resultado" }, { rotulo: "Cierre" },
    ])
    expect(r).toEqual(["", "El problema", "", "", "La causa", "La solución", "", ""])
    expect(limpiarRotulos([{}, {}, {}])).toEqual(["", "", ""])
    expect(limpiarRotulos(null)).toEqual([])
    expect(limpiarRotulos([{ rotulo: "A" }, { rotulo: "Consejo" }])).toEqual(["", ""])
  })
  it("el gancho se parte en renglones que caben, sin cortar palabras", () => {
    expect(renglones("¿TU LÁSER QUEMA LA PIEZA?", 18)).toEqual(["¿TU LÁSER QUEMA LA", "PIEZA?"])
    expect(renglones("FABRICACIONAUTOMATIZADISIMA YA", 18)).toEqual(["FABRICACIONAUTOMATIZADISIMA", "YA"])
    expect(renglones("", 18)).toEqual([])
  })
  it("el acercamiento cae en el arranque de una palabra, lejos de los bordes de la escena", () => {
    const pal = [{ texto: "a", inicio: 10.1, fin: 10.4 }, { texto: "b", inicio: 11.5, fin: 11.9 }, { texto: "c", inicio: 12.4, fin: 12.9 }, { texto: "d", inicio: 13.6, fin: 13.9 }]
    expect(enfasisDe(4, pal, 10, P.zoom)).toBe(2.4)
    expect(enfasisDe(4, [], 10, P.zoom)).toBe(2.2)
    expect(enfasisDe(2, pal, 10, P.zoom)).toBeNull()
  })
  it("la tarjeta final dura toda la última escena y nunca menos de 2.5 s", () => {
    expect(inicioCierre([3, 4, 5], P.cierre)).toBe(7)
    expect(inicioCierre([3, 4, 1.5], P.cierre)).toBe(5.9)
    expect(8.5 - inicioCierre([3, 4, 1.5], P.cierre)).toBeGreaterThanOrEqual(2.5)
    expect(inicioCierre([1], P.cierre)).toBe(0)
  })
})

describe("textos animados (ASS)", () => {
  const textos = {
    gancho: "¿Tu láser quema {la} pieza?",
    escenas: [
      { texto: "¿Tu láser quema la pieza?", inicio: 0, fin: 3, palabras: [{ palabra: "¿Tu", inicio: 0.1, fin: 0.4 }, { palabra: "láser", inicio: 0.4, fin: 0.9 }, { palabra: "quema", inicio: 0.9, fin: 1.4 }, { palabra: "la", inicio: 1.4, fin: 1.6 }, { palabra: "pieza?", inicio: 1.6, fin: 2.2 }], rotulo: "No debe salir" },
      { texto: "Baja la potencia y sube la velocidad", inicio: 3, fin: 7, rotulo: "La solución" },
      { texto: "Cotiza en hetnacnc.com", inicio: 7, fin: 10, rotulo: "Cierre" },
    ],
    cta: "Cotiza tu pieza",
    cierre: 7,
    total: 10,
  }
  const r = assDiseno(textos, P)
  const lineas = r.ass.split("\n").filter((l) => l.startsWith("Dialogue:"))
  it("usa las letras de la marca y deja libres los márgenes seguros", () => {
    const sub = r.ass.split("\n").find((l) => l.startsWith("Style: Sub,"))!.split(",")
    expect(sub[1]).toBe("Archivo ExtraBold")
    expect(Number(sub[19])).toBe(MARCA.seguro.izquierda)
    expect(Number(sub[20])).toBe(MARCA.seguro.derecha)
    expect(Number(sub[21])).toBeGreaterThanOrEqual(MARCA.seguro.abajo)
    expect(Number(sub[16])).toBeGreaterThan(0) // contorno
    expect(Number(sub[17])).toBeGreaterThan(0) // sombra
  })
  it("cada palabra se resalta en amarillo en SU tiempo", () => {
    const sub = lineas.filter((l) => l.includes(",Sub,"))
    expect(sub[0]).toContain("Dialogue: 0,0:00:00.10,0:00:00.40,Sub")
    expect(sub[0]).toContain("{\\c&H1FD2FF&\\fscx114\\fscy114\\t(0,110,\\fscx100\\fscy100)}¿Tu{\\r} láser quema")
    expect(sub[1]).toContain("0:00:00.40,0:00:00.90")
    expect(sub[1]).toContain("¿Tu {\\c&H1FD2FF&")
    expect(r.escenas_con_tiempos).toBe(1)
    expect(r.subtitulos).toBeGreaterThanOrEqual(4)
  })
  it("la última escena (llamada a la acción) no lleva subtítulos y ninguno invade la tarjeta", () => {
    const sub = lineas.filter((l) => l.includes(",Sub,"))
    expect(sub.some((l) => l.includes("hetnacnc"))).toBe(false)
    expect(sub.every((l) => l.split(",")[2] <= "0:00:07.00")).toBe(true)
  })
  it("el gancho entra animado, sin llaves que rompan el formato", () => {
    const g = lineas.find((l) => l.includes(",Gancho,"))!
    expect(g).toContain("\\move(540,")
    expect(g).toContain("\\t(0,260,")
    expect(g).toContain("\\q2")
    expect(g).toContain("¿TU LÁSER QUEMA LA\\NPIEZA?")
    expect(g.split(",")[2]).toBe("0:00:02.40")
  })
  it("los rótulos sólo salen en escenas intermedias que lo traen", () => {
    const rot = lineas.filter((l) => l.includes(",Rotulo,"))
    expect(rot).toHaveLength(1)
    expect(rot[0]).toContain("LA SOLUCIÓN")
    expect(rot[0]).toContain(`\\move(-420,${P.rotulo.y},${MARCA.seguro.izquierda + 20},${P.rotulo.y}`)
    // Por encima de los subtítulos, sin encimarse
    expect(P.rotulo.y).toBeLessThan(MARCA.alto - P.subs.margen_v - 2 * P.subs.tam)
    const sin = assDiseno({ ...textos, escenas: textos.escenas.map(({ rotulo, ...e }) => e) }, P)
    expect(sin.ass).not.toContain(",Rotulo,,")
  })
  it("la llamada a la acción va sobre la tarjeta final, con el sitio", () => {
    const c = lineas.find((l) => l.includes(",Cta,"))!
    expect(c).toContain("Cotiza tu pieza\\N")
    expect(c).toContain("hetnacnc.com")
    expect(c.split(",")[1]).toBe("0:00:07.35")
    expect(c.split(",")[2]).toBe("0:00:10.00")
  })
})

describe("filtro de FFmpeg del motor", () => {
  const base = { clips: ["a.mp4", "b.mp4", "c.mp4"], ds: [3, 4, 5], enfasis: [1.6, 2.2, null], cierre: 7, ass: "/tmp/x.ass", fuentes: "/f", salida: "/tmp/o.mp4", plantilla: P }
  it("encadena las transiciones con sus tiempos", () => {
    const r = argsDiseno({ ...base, logo: null })
    expect(r.filtro).toContain("[c0][c1]xfade=transition=fade:duration=0.30:offset=2.70[x1]")
    expect(r.filtro).toContain("[x1][c2]xfade=transition=slideleft:duration=0.30:offset=6.70[x2]")
    expect(r.total).toBe(12)
    expect(r.args.slice(-3)).toEqual(["-t", "12.00", "/tmp/o.mp4"])
  })
  it("cada clip lleva acercamiento continuo y el de énfasis donde toca", () => {
    const r = argsDiseno({ ...base, logo: null })
    expect(r.filtro).toContain("trim=0:3.00")
    expect(r.filtro).toContain("(1+0.07*t/3.00)*if(gte(t,1.60),1.12,1)")
    // El segundo clip arranca 0.3 s antes que su voz: el énfasis se recorre
    expect(r.filtro).toContain("(1.070-0.07*t/4.30)*if(gte(t,2.50),1.12,1)")
    expect(r.filtro).toContain("trim=0:5.30")
    expect(r.filtro).not.toContain("(1+0.07*t/5.30)*if")
  })
  it("lleva barra de avance, tarjeta final y textos; sin logo no hay marca de agua", () => {
    const r = argsDiseno({ ...base, logo: null })
    expect(r.filtro).toContain("overlay=x='-W+W*t/12.00':y=H-12")
    expect(r.filtro).toContain("enable='gte(t,7.00)'")
    expect(r.filtro).toContain("ass='/tmp/x.ass':fontsdir='/f'[vout]")
    expect(r.filtro).not.toContain("[ma]")
    expect(r.entradasVideo).toBe(3)
  })
  it("con logo: marca de agua hasta el cierre y logo animado después", () => {
    const r = argsDiseno({ ...base, logo: { archivo: "/l.png", ancho: 1722, alto: 461 } })
    expect(r.filtro).toContain(`colorchannelmixer=aa=${P.marca_agua.opacidad}[ma]`)
    expect(r.filtro).toContain("enable='between(t,2.40,7.00)'")
    expect(r.filtro).toContain("enable='gte(t,7.15)'")
    expect(r.entradasVideo).toBe(4)
  })
  it("el audio es el mismo armado de siempre, numerado después del logo", () => {
    const audio = audioArmado(["v0.mp3", "v1.mp3", "v2.mp3"], "m.mp3", [3, 4, 5], 4)
    const r = argsDiseno({ ...base, logo: { archivo: "/l.png", ancho: 1722, alto: 461 }, audio })
    const f = r.args[r.args.indexOf("-filter_complex") + 1]
    expect(f).toContain("[4:a]atrim=0:12.00")
    expect(f).toContain("[5:a]aresample=48000")
    expect(f).toContain("sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400")
    expect(r.args).toEqual(expect.arrayContaining(["-map", "[aout]", "-c:a", "aac"]))
  })
})

describe("cuándo se usa el motor y cuándo el armado de antes", () => {
  it("apagado: el de antes, sin motivo", () => {
    expect(decidirArmado({ motor: false })).toEqual({ usar: "actual", motivo: null })
  })
  it("prendido y bien: el diseño", () => {
    expect(decidirArmado({ motor: true, fallas: [] })).toEqual({ usar: "diseno", motivo: null })
  })
  it("si falla o no pasa la revisión: el de antes, con el motivo anotado", () => {
    const a = decidirArmado({ motor: true, error: "ffmpeg: Invalid argument" })
    expect(a.usar).toBe("actual")
    expect(a.motivo).toContain("ffmpeg: Invalid argument")
    const b = decidirArmado({ motor: true, fallas: ["dura 9.0 s (mínimo 15 s)"] })
    expect(b.usar).toBe("actual")
    expect(b.motivo).toContain("dura 9.0 s")
  })
})

const conFfmpeg = ffmpegDisponible() ? describe : describe.skip
conFfmpeg("render real del motor (necesita FFmpeg)", () => {
  // MOTOR_DISENO_SALIDA=/carpeta deja ahí el video para verlo
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "motor-"))
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))
  const ff = (args: string[]) => { const r = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]); if (r.status !== 0) throw new Error(String(r.stderr)) }

  it("arma un video vertical con voz y música que pasa la revisión", async () => {
    const ds = [3, 4.2, 4.4, 3.6, 3.2]
    const fuentes = ["testsrc2=s=1280x720:r=30", "smptehdbars=s=1920x1080:r=25", "mandelbrot=s=720x1280:r=30", "testsrc=s=1280x720:r=30", "rgbtestsrc=s=640x360:r=24"]
    const clips = fuentes.map((src, i) => { const f = path.join(dir, `c${i}.mp4`); ff(["-f", "lavfi", "-t", String(ds[i] + 0.6), "-i", src, "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", f]); return f })
    // «Voz» sintética: un pitido por palabra, con sus tiempos escritos a mano
    const guion = [
      ["¿Tu", "láser", "quema", "la", "pieza?"],
      ["El", "problema", "es", "la", "potencia", "muy", "alta"],
      ["Baja", "la", "potencia", "y", "sube", "velocidad"],
      ["Prueba", "primero", "en", "un", "retazo"],
      ["Cotiza", "en", "hetnacnc.com"],
    ]
    const voces: string[] = []
    const tiempos = guion.map((pal, i) => pal.map((palabra, k) => ({ palabra, inicio: +(0.15 + k * 0.42).toFixed(2), fin: +(0.15 + k * 0.42 + 0.32).toFixed(2) })))
    guion.forEach((_, i) => {
      const f = path.join(dir, `v${i}.mp3`)
      const expr = tiempos[i].map((t, k) => `between(t,${t.inicio},${t.fin})*sin(2*PI*${330 + 60 * k}*t)`).join("+")
      ff(["-f", "lavfi", "-i", `aevalsrc='0.5*(${expr})':s=44100:d=${(tiempos[i][tiempos[i].length - 1].fin + 0.2).toFixed(2)}`, "-c:a", "libmp3lame", f])
      voces.push(f)
    })
    const musica = path.join(dir, "m.mp3")
    ff(["-f", "lavfi", "-i", "sine=frequency=110:duration=8", "-c:a", "libmp3lame", musica])
    let t = 0
    // Como llegan del guionista (con basura) y revisados igual que en producción
    const rotulos = limpiarRotulos(["Gancho", "El problema.", "La solución 🔧", "Paso 1", "Cierre"].map((rotulo) => ({ rotulo })))
    expect(rotulos).toEqual(["", "El problema", "La solución", "Paso 1", ""])
    const escenas = guion.map((pal, i) => { const e = { texto: pal.join(" "), inicio: t, fin: t + ds[i], palabras: tiempos[i], rotulo: rotulos[i] }; t += ds[i]; return e })
    const t0 = Date.now()
    const r = await renderDiseno({ clips, ds, textos: { gancho: "¿Tu láser quema la pieza?", escenas, cta: "Cotiza tu pieza" }, dir, audio: (idx) => audioArmado(voces, musica, ds, idx) })
    const seg = (Date.now() - t0) / 1000
    const salida = path.join(process.env.MOTOR_DISENO_SALIDA || dir, "motor.mp4")
    fs.writeFileSync(salida, r.mp4)
    const info = await infoArchivo(salida, { subtitulos: r.subtitulos, clips: clips.length })
    if (process.env.MOTOR_DISENO_SALIDA) fs.writeFileSync(path.join(process.env.MOTOR_DISENO_SALIDA, "medidas.json"), JSON.stringify({ seg, bytes: r.mp4.length, info, subtitulos: r.subtitulos, escenas_con_tiempos: r.escenas_con_tiempos }))
    expect(validarSalida(info)).toEqual([])
    expect(Math.abs(info.duracion - 18.4)).toBeLessThan(0.3)
    expect(r.escenas_con_tiempos).toBe(4)
    expect(r.plantilla).toBe("taller-en-accion")
    const pr = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", salida])
    expect(String(pr.stdout).trim()).toBe("1080,1920,30/1")
  }, 300_000)

  it("el respaldo (armado de antes) sale con los mismos clips, voz y música", async () => {
    const ds = [3, 3.2, 3.4, 3, 3]
    const clips = ds.map((d, i) => { const f = path.join(dir, `r${i}.mp4`); ff(["-f", "lavfi", "-t", String(d + 0.4), "-i", "testsrc2=s=1280x720:r=30", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", f]); return f })
    const voces = ds.map((_, i) => { const f = path.join(dir, `rv${i}.mp3`); ff(["-f", "lavfi", "-t", "2", "-i", `sine=frequency=${300 + 40 * i}`, "-c:a", "libmp3lame", f]); return f })
    const musica = path.join(dir, "rm.mp3")
    ff(["-f", "lavfi", "-t", "6", "-i", "sine=frequency=110", "-c:a", "libmp3lame", musica])
    let t = 0
    const subs = ds.map((d, i) => { const x = { texto: `frase de prueba ${i}`, inicio: t + 0.1, fin: t + d }; t += d; return x })
    const ass = assEstudio(subs.slice(0, -1), "Gancho de prueba", { texto: "Cotiza tu pieza", inicio: t - 3, fin: t })
    const t0 = Date.now()
    const mp4 = await armar(clips, ds, voces, musica, ass, dir, { desde: t - 3, hasta: t })
    const seg = (Date.now() - t0) / 1000
    const salida = path.join(dir, "respaldo.mp4")
    fs.writeFileSync(salida, mp4)
    const info = await infoArchivo(salida, { subtitulos: 4, clips: 5 })
    if (process.env.MOTOR_DISENO_SALIDA) fs.writeFileSync(path.join(process.env.MOTOR_DISENO_SALIDA, "respaldo.json"), JSON.stringify({ seg, bytes: mp4.length, info }))
    expect(validarSalida(info)).toEqual([])
  }, 300_000)

  it("sin voz ni música (vista previa de la plantilla) también arma", async () => {
    const ds = [2.6, 2.6, 2.8]
    const clips = ds.map((d, i) => { const f = path.join(dir, `p${i}.mp4`); ff(["-f", "lavfi", "-t", String(d + 0.7), "-i", "testsrc2=s=720x1280:r=30", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", f]); return f })
    let t = 0
    const escenas = ["Así se ven tus videos", "con la plantilla nueva", "y cierran con tu marca"].map((texto, i) => { const e = { texto, inicio: t, fin: t + ds[i], rotulo: i === 1 ? "Ejemplo" : "" }; t += ds[i]; return e })
    const t0 = Date.now()
    const r = await renderDiseno({ clips, ds, textos: { gancho: "Así se ve tu video", escenas, cta: "Texto de ejemplo" }, dir, nombre: "vista" })
    if (process.env.MOTOR_DISENO_SALIDA) fs.writeFileSync(path.join(process.env.MOTOR_DISENO_SALIDA, "vista.json"), JSON.stringify({ seg: (Date.now() - t0) / 1000, bytes: r.mp4.length }))
    expect(r.total).toBe(8)
    expect(r.escenas_con_tiempos).toBe(0)
    expect(r.subtitulos).toBeGreaterThan(0)
    const salida = path.join(dir, "vista-final.mp4")
    fs.writeFileSync(salida, r.mp4)
    const pr = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "csv=p=0", salida])
    expect(String(pr.stdout)).toContain("video")
    expect(String(pr.stdout)).not.toContain("audio")
  }, 300_000)
})
