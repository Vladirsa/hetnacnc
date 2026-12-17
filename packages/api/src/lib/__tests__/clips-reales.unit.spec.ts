import { elegirClips, estimadoEspecial, puedeGastarFal, temaClipDe, tramoDe, validarSalida, TOPE_FAL_MES } from "../fabrica/clips-reales"

const clip = (id: string, tema: string, segundos = 10) => ({ id, url: `https://x/${id}.mp4`, tema, segundos }) as any
const fijo = () => 0.5

describe("estudio: banco de clips reales", () => {
  it("elige primero los clips del tema y completa con otros sin repetir", () => {
    const banco = [clip("a", "falla"), clip("b", "consejo"), clip("c", "falla"), clip("d", "taller")]
    const r = elegirClips(banco, "falla", 3, fijo)
    expect(r).toHaveLength(3)
    expect(r.slice(0, 2).map((c) => c.tema)).toEqual(["falla", "falla"])
    expect(new Set(r.map((c) => c.id)).size).toBe(3)
  })
  it("si no hay clips del tema, usa cualquier tema", () => {
    const r = elegirClips([clip("a", "consejo"), clip("b", "taller"), clip("c", "negocio")], "principiante", 3, fijo)
    expect(r.map((c) => c.id).sort()).toEqual(["a", "b", "c"])
  })
  it("no usa clips sin liga o sin duración y no pasa del banco", () => {
    const r = elegirClips([clip("a", "falla"), { id: "x", url: "", tema: "falla", segundos: 5 } as any, clip("z", "falla", 0)], "falla", 4, fijo)
    expect(r.map((c) => c.id)).toEqual(["a"])
  })
  it("lee el tema del guion", () => {
    expect(temaClipDe("Tu CNC no hace home: revisa el sensor")).toBe("falla")
    expect(temaClipDe("Antes de comprar tu primera CNC")).toBe("principiante")
    expect(temaClipDe("Cómo cobrar un corte láser")).toBe("negocio")
    expect(temaClipDe("Borde pulido en acrílico")).toBe("consejo")
  })
  it("el tramo cabe en el clip", () => {
    const t = tramoDe(10, 4, fijo)
    expect(t.dura).toBe(4)
    expect(t.desde + t.dura).toBeLessThanOrEqual(10)
    expect(tramoDe(3, 5, fijo)).toEqual({ desde: 0, dura: 3 })
  })
})

describe("estudio: tope de gasto en IA al mes", () => {
  const antes = process.env.ESTUDIO_TOPE_FAL_MES
  afterEach(() => {
    if (antes === undefined) delete process.env.ESTUDIO_TOPE_FAL_MES
    else process.env.ESTUDIO_TOPE_FAL_MES = antes
  })
  it("por omisión son 5 USD y se puede cambiar", () => {
    delete process.env.ESTUDIO_TOPE_FAL_MES
    expect(TOPE_FAL_MES()).toBe(5)
    process.env.ESTUDIO_TOPE_FAL_MES = "12"
    expect(TOPE_FAL_MES()).toBe(12)
    process.env.ESTUDIO_TOPE_FAL_MES = "nada"
    expect(TOPE_FAL_MES()).toBe(5)
  })
  it("deja gastar mientras quepa y frena al pasarse", () => {
    expect(puedeGastarFal(1, 2, 5).ok).toBe(true)
    expect(puedeGastarFal(4, 2, 5).ok).toBe(false)
    expect(puedeGastarFal(0, 0.1, 0).ok).toBe(false)
    expect(puedeGastarFal(4, 2, 5).motivo).toMatch(/tope/)
  })
  it("estima el especial por escenas", () => {
    expect(estimadoEspecial(3)).toBeCloseTo(3 * (0.07 + 0.25), 2)
  })
})

describe("estudio: revisión del video antes de publicar", () => {
  const bueno = { duracion: 24, video: true, audio: true, volumenMaxDb: -3, subtitulos: 6, clips: 4 }
  it("acepta un video completo", () => {
    expect(validarSalida(bueno)).toEqual([])
  })
  it("rechaza corto, sin clips, sin voz o sin subtítulos", () => {
    expect(validarSalida({ ...bueno, duracion: 12 }).join()).toMatch(/15 s/)
    expect(validarSalida({ ...bueno, clips: 1 }).join()).toMatch(/clips/)
    expect(validarSalida({ ...bueno, audio: false }).join()).toMatch(/audio/)
    expect(validarSalida({ ...bueno, volumenMaxDb: null }).join()).toMatch(/no se oye/)
    expect(validarSalida({ ...bueno, volumenMaxDb: -60 }).join()).toMatch(/no se oye/)
    expect(validarSalida({ ...bueno, subtitulos: 0 }).join()).toMatch(/subtítulos/)
    expect(validarSalida({ ...bueno, video: false }).join()).toMatch(/video/)
  })
})
