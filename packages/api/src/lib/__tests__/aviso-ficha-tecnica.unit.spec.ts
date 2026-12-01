import { correoFichaTecnica, tieneFichaTecnica } from "../aviso-ficha-tecnica"

describe("aviso para llenar la ficha técnica", () => {
  it("sólo cuenta como llena si tiene algún dato", () => {
    expect(tieneFichaTecnica(null)).toBe(false)
    expect(tieneFichaTecnica({})).toBe(false)
    expect(tieneFichaTecnica({ tecnica: { tolerancia: "", volumenes: [], urgentes: false, turnos: 0 } })).toBe(false)
    expect(tieneFichaTecnica({ tecnica: { tolerancia: "±0.05 mm" } })).toBe(true)
    expect(tieneFichaTecnica({ tecnica: { formatos: ["DXF"] } })).toBe(true)
    expect(tieneFichaTecnica({ tecnica: { confidencialidad: true } })).toBe(true)
  })
  it("el correo lleva al panel y a su página, sin HTML del nombre", () => {
    const html = correoFichaTecnica("Taller <Uno>", "taller-uno")
    expect(html).toContain("/perfil-taller")
    expect(html).toContain("/mx/talleres/taller-uno?tab=capacidades")
    expect(html).not.toContain("<Uno>")
  })
})
