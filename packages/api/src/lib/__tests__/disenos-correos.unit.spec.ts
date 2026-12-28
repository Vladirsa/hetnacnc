import { correoDiseno, ligaDiseno, sinMandar, whatsappDiseno } from "../disenos-correos"

describe("embudo de diseños", () => {
  it("cada tipo tiene correo con asunto y botón", () => {
    for (const tipo of ["diseno_espera", "regalo_sin_usar", "creditos_bajos", "sin_volver"] as const) {
      const c = correoDiseno(tipo, { nombre: "Ana", diseno: "Cocina <L>", herramienta: "cocina", saldo: 1 })
      expect(c.asunto.length).toBeGreaterThan(5)
      expect(c.html).toContain(`utm_campaign=${tipo}`)
      expect(c.html).not.toContain("<L>")
    }
  })
  it("el WhatsApp lleva liga con su campaña y la de créditos va a la página de créditos", () => {
    expect(whatsappDiseno("sin_volver", { diseno: "Closet", herramienta: "mueble" }).url).toContain("utm_campaign=sin_volver")
    expect(whatsappDiseno("creditos_bajos", { saldo: 0 }).url).toContain("/mx/user/creditos")
    expect(whatsappDiseno("creditos_bajos", { saldo: 0 }).cuerpo).toMatch(/\$\d+/)
  })
  it("la liga abre el diseño guardado en su herramienta", () => {
    expect(ligaDiseno("mueble", "dis_abc123")).toMatch(/\/mx\/cam\/muebles\?modo=avanzado&abrir=dis_abc123$/)
    expect(ligaDiseno("cuarto", "dis_abc123")).toMatch(/\/mx\/cam\/muebles\?modo=cuarto&abrir=dis_abc123$/)
    expect(ligaDiseno("moldura", "dis_abc123")).toContain("/mx/cam/accesorios?modo=molduras&abrir=dis_abc123")
    expect(ligaDiseno("cocina", "x y<z>")).not.toContain("abrir=")
    const c = correoDiseno("diseno_espera", { diseno: "Closet", herramienta: "mueble", ref: "dis_abc123" })
    expect(c.html).toContain("abrir=dis_abc123")
    expect(c.html).toContain("utm_campaign=diseno_espera")
    expect(c.html).toMatch(/maquilar/)
    expect(whatsappDiseno("sin_volver", { diseno: "Closet", herramienta: "mueble", ref: "dis_abc123" }).url).toMatch(/abrir=dis_abc123&utm_source=whatsapp/)
  })
  it("«sin mandar» suma presupuesto y maquila sólo si sus tablas existen", async () => {
    const knex = (hay: string[]) => ({ schema: { hasTable: async (t: string) => hay.includes(t) } })
    const solo = await sinMandar(knex([]), "d")
    expect(solo).toContain("credit_ledger_entry")
    expect(solo).not.toContain("hetna_estimado")
    const todo = await sinMandar(knex(["hetna_actividad_diseno", "hetna_presupuesto_uso", "hetna_estimado", "hetna_solicitud"]), "d")
    expect(todo).toContain("hetna_presupuesto_uso pu where pu.customer_id = d.customer_id")
    expect(todo).toContain("e.email = lower(c.email) and e.created_at >= d.actualizado")
    expect(todo).toContain("hetna_actividad_diseno ad where ad.customer_id = d.customer_id and ad.ultimo >= d.actualizado")
    expect(todo).toContain("lower(s.contacto->>'email') = lower(c.email)")
    const u = await sinMandar(knex(["hetna_estimado"]), "u")
    expect(u).toContain("lower(u.correo)")
  })
})
