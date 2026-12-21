import { pendientesEn, piezasDeArticulos, piezasDeHerramientas, rotar, tokenMuseValido, validarRegistro } from "../muse"

const TOKEN = "t".repeat(32)
const req = (h: Record<string, string> = {}, query: Record<string, string> = {}) => ({ headers: h, query })

describe("Token de Muse", () => {
  const antes = process.env.MUSE_TOKEN
  afterEach(() => { process.env.MUSE_TOKEN = antes as any; if (antes === undefined) delete process.env.MUSE_TOKEN })

  it("sin MUSE_TOKEN la capa queda apagada, aunque venga un token", () => {
    delete process.env.MUSE_TOKEN
    expect(tokenMuseValido(req({ "x-muse-token": "" }))).toBe(false)
    expect(tokenMuseValido(req({ "x-muse-token": TOKEN }))).toBe(false)
  })
  it("un token corto no se acepta (apagado)", () => {
    process.env.MUSE_TOKEN = "corto"
    expect(tokenMuseValido(req({ "x-muse-token": "corto" }))).toBe(false)
  })
  it("acepta cabecera, Bearer o ?token=, y rechaza uno distinto", () => {
    process.env.MUSE_TOKEN = TOKEN
    expect(tokenMuseValido(req({ "x-muse-token": TOKEN }))).toBe(true)
    expect(tokenMuseValido(req({ authorization: `Bearer ${TOKEN}` }))).toBe(true)
    expect(tokenMuseValido(req({}, { token: TOKEN }))).toBe(true)
    expect(tokenMuseValido(req({ "x-muse-token": "x".repeat(32) }))).toBe(false)
    expect(tokenMuseValido(req())).toBe(false)
    // otro token de la casa no sirve para Muse
    process.env.N8N_REDES_TOKEN = TOKEN
    delete process.env.MUSE_TOKEN
    expect(tokenMuseValido(req({ "x-muse-token": TOKEN }))).toBe(false)
  })
})

describe("Registro de publicaciones", () => {
  it("acepta un registro completo y lo deja limpio", () => {
    const v = validarRegistro({ id: "herramienta:celosias", destino: "  Grupo <b>CNC</b> México ", red: "grupos_facebook", url: "https://facebook.com/groups/1/posts/2", nota: "ok\n\n<script>x</script>" })
    expect(v.ok).toBe(true)
    if (v.ok) {
      expect(v.datos.destino).toBe("Grupo b CNC /b México")
      expect(v.datos.destino).not.toMatch(/[<>]/)
      expect(v.datos.estado).toBe("publicado")
      expect(v.datos.nota).not.toMatch(/[<>]/)
    }
  })
  it("rechaza id, destino o red inválidos", () => {
    expect(validarRegistro({ destino: "g", red: "facebook" }).ok).toBe(false)
    expect(validarRegistro({ id: "a b", destino: "g", red: "facebook" }).ok).toBe(false)
    expect(validarRegistro({ id: "x", red: "facebook" }).ok).toBe(false)
    expect(validarRegistro({ id: "x", destino: "g", red: "myspace" }).ok).toBe(false)
  })
  it("una liga que no es https se descarta", () => {
    const v = validarRegistro({ id: "x", destino: "g", red: "reddit", url: "javascript:alert(1)" })
    expect(v.ok && v.datos.url).toBeNull()
  })
})

describe("Qué falta por publicar en un grupo", () => {
  const ahora = new Date("2026-12-21T12:00:00Z")
  const piezas = [{ id: "a" }, { id: "b" }, { id: "c" }]
  const hace = (d: number) => new Date(ahora.getTime() - d * 86_400_000).toISOString()

  it("quita lo ya publicado u omitido en ese grupo (sin distinguir mayúsculas), no en otros", () => {
    const reg = [{ item_id: "a", destino: "Grupo CNC", estado: "publicado", created_at: hace(1) }, { item_id: "b", destino: "otro", estado: "publicado", created_at: hace(1) }, { item_id: "c", destino: "grupo cnc", estado: "bloqueado", created_at: hace(1) }]
    expect(pendientesEn(piezas, reg, "GRUPO CNC", false, ahora).map((p) => p.id)).toEqual(["b"])
  })
  it("el contenido evergreen vuelve a los 90 días; las solicitudes no", () => {
    const reg = [{ item_id: "a", destino: "g", estado: "publicado", created_at: hace(100) }, { item_id: "b", destino: "g", estado: "publicado", created_at: hace(10) }]
    expect(pendientesEn(piezas, reg, "g", true, ahora).map((p) => p.id)).toEqual(["a", "c"])
    expect(pendientesEn(piezas, reg, "g", false, ahora).map((p) => p.id)).toEqual(["c"])
  })
  it("la rotación diaria cambia por dónde se empieza", () => {
    expect(rotar([1, 2, 3], new Date("2026-12-21T12:00:00Z"))[0]).not.toBe(rotar([1, 2, 3], new Date("2026-12-22T12:00:00Z"))[0])
  })
})

describe("Contenido para publicar", () => {
  it("una pieza por herramienta, con liga a la tienda y sin precios ni promesas de descuento", () => {
    const piezas = piezasDeHerramientas()
    expect(piezas.length).toBeGreaterThan(20)
    for (const p of piezas) {
      expect(p.liga).toMatch(/^https:\/\/.+\/mx\/disenar\//)
      expect(p.texto).toContain(p.liga)
      expect(p.texto).not.toMatch(/\$\s?\d|descuento|gratis|%/i)
    }
    expect(new Set(piezas.map((p) => p.id)).size).toBe(piezas.length)
  })
  it("los artículos traen su liga y se descartan los incompletos", () => {
    const [a, ...resto] = piezasDeArticulos([{ slug: "afilar-fresas", title: "Cómo afilar fresas", excerpt: "Pasos\n\ncortos" }, { slug: "", title: "x" } as any])
    expect(resto).toHaveLength(0)
    expect(a.liga).toMatch(/\/mx\/foro-cnc\/blog\/afilar-fresas$/)
    expect(a.texto).toContain("Pasos cortos")
  })
})
