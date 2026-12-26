import { cambiarTitulo, elegirOpcion, validarOpciones } from "../fabrica/historia-opciones"

const o = (titulo: string, x = {}) => ({ angulo: "dato", titulo, texto: "Mira esto", imagen: "a screw", ...x })

describe("tres títulos y miniaturas", () => {
  it("quita lo repetido, lo incompleto y lo que se cortaría", () => {
    const r = validarOpciones({ opciones: [o("Uno"), o("uno"), o("Dos", { texto: "" }), o("x".repeat(101)), o("Tres", { angulo: "otro" }), o("Cuatro", { texto: "un texto demasiado largo para una miniatura" }), o("Cinco"), o("Seis")] })
    expect(r.map((x: any) => x.titulo)).toEqual(["Uno", "Tres", "Cinco"])
    expect(r[1].angulo).toBe("pregunta")
    expect(validarOpciones(null)).toEqual([])
  })
  it("cambia sólo el título del inicio y respeta lo que el dueño reescribió", () => {
    const r = cambiarTitulo({ youtube: "Viejo\nTexto que dice Viejo", facebook: "El mío\n\nOtro" }, "Viejo", "Nuevo")
    expect(r).toEqual({ textos: { youtube: "Nuevo\nTexto que dice Viejo", facebook: "El mío\n\nOtro" }, intactos: ["facebook"] })
  })

  const base = (post: any, filas = 1) => {
    const cambios: any = {}
    const knex: any = (tabla: string) => {
      const q: any = {
        where: () => q, whereIn: () => q,
        first: async () => (tabla === "hetna_estudio" ? { estado: "listo", video_url: "v", post_id: post ? "p" : null, guion: { historia: true, titulo_seo: "Viejo", opciones: [{ titulo: "Viejo", miniatura: "a" }, { titulo: "Nuevo", miniatura: "b" }] } } : post),
        update: async (x: any) => { cambios[tabla === "hetna_estudio" ? "guion" : "post"] = x; return filas },
      }
      return q
    }
    knex.raw = (_: string, v: any[]) => JSON.parse(v[0])
    return { knex, cambios }
  }
  const post = (estado: string, youtube = "Viejo\nTexto") => ({ id: "p", estado, textos: { youtube }, texto_base: "Viejo\n\nTexto" })

  it("si sigue pendiente, cambia la publicación", async () => {
    const { knex, cambios } = base(post("borrador"))
    expect((await elegirOpcion(knex, "h", 1)).publicacion).toBe("cambiada")
    expect(JSON.parse(cambios.post.textos).youtube).toBe("Nuevo\nTexto")
    expect(cambios.post.texto_base).toBe("Nuevo\n\nTexto")
    expect(cambios.guion.guion).toEqual({ opcion: 1, miniatura: "b", titulo_seo: "Nuevo" })
  })
  it("si ya salió, empezó a salir o el título es del dueño, lo dice y no finge el cambio", async () => {
    const a = base(post("publicada"))
    expect((await elegirOpcion(a.knex, "h", 1)).publicacion).toBe("ya_salio")
    expect(a.cambios.post).toBeUndefined()
    expect(a.cambios.guion.guion.titulo_seo).toBeUndefined()
    expect((await elegirOpcion(base(post("programada"), 0).knex, "h", 1)).publicacion).toBe("ya_salio")
    expect((await elegirOpcion(base(post("borrador", "El mío\nTexto")).knex, "h", 1)).publicacion).toBe("a_mano")
    expect((await elegirOpcion(base(null).knex, "h", 1)).publicacion).toBe("sin_publicacion")
    await expect(elegirOpcion(base(null).knex, "h", 7)).rejects.toThrow("No encontré")
  })
})
