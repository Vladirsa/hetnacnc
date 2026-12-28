import { exigirPerfil, faltaParaTikTok, ligasTaller } from "../tiktok-perfil"

const perfil = { estado: "Jalisco", ciudad: "Zapopan", servicios: ["Corte láser"], galeria: ["a", "b", "c"] }

describe("TikTok ligado al perfil del taller", () => {
  it("un perfil completo y aprobado no tiene faltantes", () => {
    expect(faltaParaTikTok({ status: "open", metadata: { perfil } })).toEqual([])
    expect(() => exigirPerfil([])).not.toThrow()
  })
  it("dice qué falta y no deja subir", () => {
    const f = faltaParaTikTok({ status: "open", metadata: { perfil: { ...perfil, servicios: [], galeria: ["a"] } } })
    expect(f.map((x) => x.es)).toEqual(["servicios", "3 fotos en tu galería"])
    expect(() => exigirPerfil(f)).toThrow(/servicios, 3 fotos/)
  })
  it("sin aprobar o sin datos falta todo; fuera de México no pide estado", () => {
    expect(faltaParaTikTok(null)).toHaveLength(4)
    expect(faltaParaTikTok({ status: "open", metadata: { perfil: { ...perfil, estado: "", fuera_mx: true } } })).toEqual([])
  })
  it("la liga del perfil lleva medición y la del texto va limpia", () => {
    const l = ligasTaller("taller-uno")
    expect(l.texto).toBe("hetnacnc.com/mx/talleres/taller-uno")
    expect(new URL(l.perfil).searchParams.get("utm_source")).toBe("tiktok")
  })
})
