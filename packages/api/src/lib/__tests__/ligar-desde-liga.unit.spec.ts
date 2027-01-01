import { ligarClienteDesdeLiga, puedeLigarDesdeLiga } from "../licitacion-extra"

describe("ligar la solicitud al abrir la liga del cliente", () => {
  it("sólo liga a una cuenta con el correo del cliente confirmado", () => {
    expect(puedeLigarDesdeLiga("cus_cliente123456", ["cus_cliente123456"])).toBe(true)
    // El dueño de HETNA abre la liga desde su copia de aviso: no se queda con ella
    expect(puedeLigarDesdeLiga("cus_dueno12345678", ["cus_cliente123456"])).toBe(false)
    // El cliente todavía no tiene cuenta con ese correo
    expect(puedeLigarDesdeLiga("cus_dueno12345678", [])).toBe(false)
    expect(puedeLigarDesdeLiga(null, ["cus_cliente123456"])).toBe(false)
  })

  it("no toca la base si no hay sesión o la solicitud ya tiene dueño", async () => {
    const knex: any = () => {
      throw new Error("no debe consultar")
    }
    await expect(ligarClienteDesdeLiga(knex, { id: "sol_1", cliente_id: null, contacto: { email: "a@b.mx" } }, null)).resolves.toBe(false)
    await expect(ligarClienteDesdeLiga(knex, { id: "sol_1", cliente_id: "cus_otro1234567890", contacto: { email: "a@b.mx" } }, "cus_dueno12345678")).resolves.toBe(false)
  })
})
