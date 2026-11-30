import { claveImagenValida, leerConfig, leerValores, revisarPersonalizacion } from "../personalizacion"

const HOSTS = ["hetnacnc.com"]
// El anillo de AliExpress: superficie (6), lados (1 y 1, opcionales), interior (12) y tipo de letra
const anillo = leerConfig(
  {
    dias: 5,
    campos: [
      { id: "superficie", tipo: "texto", etiqueta: "Superficie del anillo", ayuda: "Grabado profundo en negro", max: 6, imagen: "https://hetnacnc.com/media/anillo.png" },
      { id: "izq", tipo: "texto", etiqueta: "Texto del lado izquierdo", max: 1, obligatorio: false },
      { id: "der", tipo: "texto", etiqueta: "Texto del lado derecho", max: 1, obligatorio: false },
      { id: "interior", tipo: "texto", etiqueta: "Texto interior", max: 12, obligatorio: false },
      { id: "letra", tipo: "opcion", etiqueta: "Tipo de fuente", opciones: [{ nombre: "Arial" }, { nombre: "Script MT Bold", imagen: "https://evil.example.com/x.png" }, { nombre: "Old English" }] },
      { id: "logo", tipo: "imagen", etiqueta: "Tu logo", obligatorio: false },
    ],
  },
  HOSTS
)!

describe("personalización de productos", () => {
  it("limpia la configuración del taller: topes, imágenes sólo de la tienda, opciones", () => {
    expect(anillo.campos.map((c) => c.id)).toEqual(["superficie", "izq", "der", "interior", "letra", "logo"])
    expect(anillo.dias).toBe(5)
    expect(anillo.campos[0].imagen).toBe("https://hetnacnc.com/media/anillo.png")
    expect(anillo.campos[4].opciones).toEqual([{ nombre: "Arial" }, { nombre: "Script MT Bold" }, { nombre: "Old English" }])
    expect(leerConfig({ campos: [] })).toBeNull()
    expect(leerConfig({ campos: [{ tipo: "opcion", etiqueta: "Color", opciones: ["Negro"] }] })).toBeNull() // una sola opción no es elección
    expect(leerConfig({ campos: [{ tipo: "texto", etiqueta: "Nombre", max: 9999 }] })!.campos[0].max).toBe(120)
    expect(leerConfig("x")).toBeNull()
  })

  it("acepta lo que llenó el cliente y guarda etiqueta y valor", () => {
    const r = revisarPersonalizacion(anillo, { superficie: "  ANA  ", interior: "Te amo", letra: "script mt bold" })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valores).toEqual([
      { id: "superficie", tipo: "texto", etiqueta: "Superficie del anillo", valor: "ANA" },
      { id: "interior", tipo: "texto", etiqueta: "Texto interior", valor: "Te amo" },
      { id: "letra", tipo: "opcion", etiqueta: "Tipo de fuente", valor: "Script MT Bold" },
    ])
  })

  it("rechaza lo obligatorio vacío, lo largo, opciones inventadas y campos ajenos", () => {
    expect(revisarPersonalizacion(anillo, { letra: "Arial" })).toEqual({ ok: false, error: 'Escribe "Superficie del anillo".' })
    expect(revisarPersonalizacion(anillo, { superficie: "DEMASIADO", letra: "Arial" })).toMatchObject({ ok: false })
    expect(revisarPersonalizacion(anillo, { superficie: "ANA", letra: "Comic Sans" })).toMatchObject({ ok: false })
    expect(revisarPersonalizacion(anillo, { superficie: "ANA", letra: "Arial", precio: 1 })).toMatchObject({ ok: false })
    expect(revisarPersonalizacion(anillo, undefined)).toMatchObject({ ok: false })
    expect(revisarPersonalizacion(null, { x: 1 })).toMatchObject({ ok: false })
    expect(revisarPersonalizacion(null, undefined)).toEqual({ ok: true, valores: [] })
  })

  it("la imagen sólo puede ser una subida de personalización (nunca otra carpeta)", () => {
    const buena = "personalizacion/2026-11/0123456789abcdef01234567/logo.png"
    expect(claveImagenValida(buena)).toBe(true)
    expect(claveImagenValida("solicitudes/2026-11/0123456789abcdef01234567/plano.png")).toBe(false)
    expect(claveImagenValida("personalizacion/2026-11/0123456789abcdef01234567/x.pdf")).toBe(false)
    expect(claveImagenValida("personalizacion/2026-11/../../talleres/a.png")).toBe(false)
    const r = revisarPersonalizacion(anillo, { superficie: "ANA", letra: "Arial", logo: { clave: buena, nombre: "mi logo.png" } })
    expect(r).toMatchObject({ ok: true })
    if (r.ok) expect(r.valores[2]).toEqual({ id: "logo", tipo: "imagen", etiqueta: "Tu logo", valor: buena, nombre: "mi logo.png" })
    expect(revisarPersonalizacion(anillo, { superficie: "ANA", letra: "Arial", logo: "talleres/2026-11/x/y.png" })).toMatchObject({ ok: false })
  })

  it("al leer un renglón guardado descarta lo que no tiene forma válida", () => {
    expect(leerValores([{ id: "a", tipo: "texto", etiqueta: "Nombre", valor: "Ana" }, { tipo: "imagen", etiqueta: "Logo", valor: "otra/carpeta.png" }, "x"])).toEqual([{ id: "a", tipo: "texto", etiqueta: "Nombre", valor: "Ana" }])
  })

  it("un texto con caracteres latinos no acepta emojis ni símbolos raros, sí acentos, ñ, & y /", () => {
    const adorno = leerConfig({ campos: [{ id: "nombre", tipo: "texto", etiqueta: "Nombre", max: 16, caracteres: "latinos" }] })!
    expect(adorno.campos[0].caracteres).toBe("latinos")
    for (const ok of ["Familia Núñez", "Fernanda & / Ale", "O'Brien", "¡Feliz!"]) expect(revisarPersonalizacion(adorno, { nombre: ok }).ok).toBe(true)
    for (const no of ["Ana 🎉", "Ana ❤️", "李", "Ana\u200b", "a{b}", "x^2", "3×4", "~Ana", "/", "///", " / ", "Ana/Luis/Pepe", "Ana /"]) expect(revisarPersonalizacion(adorno, { nombre: no }).ok).toBe(false)
    // sin la marca, el texto acepta lo que sea (como antes)
    const libre = leerConfig({ campos: [{ id: "nombre", tipo: "texto", etiqueta: "Nombre", max: 16, caracteres: "otra" }] })!
    expect(libre.campos[0].caracteres).toBeUndefined()
    expect(revisarPersonalizacion(libre, { nombre: "Ana 🎉" }).ok).toBe(true)
  })
})
