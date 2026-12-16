import { claveValida, crearCuentaTaller, perfilInicial } from "../cuenta-taller"

const base = { email: "taller@ejemplo.com", password: "secreta123", nombre_taller: "Cortes del Bajío", contacto: "Juan Pérez López", whatsapp: "4421234567", ciudad: "Querétaro", estado_mx: "Querétaro", servicios: ["Corte láser"], materiales: ["MDF"] }

function deps(o: { tienda?: boolean; identidad?: any; registro?: any; login?: boolean; falla?: boolean } = {}) {
  const llamadas: Record<string, any[]> = { register: [], authenticate: [], borrar: [], crear: [] }
  return {
    llamadas,
    d: {
      tiendas: { listSellers: async () => (o.tienda ? [{ id: "sel_1" }] : []) },
      auth: {
        listProviderIdentities: async () => (o.identidad ? [{ auth_identity_id: o.identidad.id }] : []),
        retrieveAuthIdentity: async () => o.identidad,
        register: async (_p: string, x: any) => {
          llamadas.register.push(x)
          return o.registro || { success: true, authIdentity: { id: "auth_nueva" } }
        },
        authenticate: async (_p: string, x: any) => {
          llamadas.authenticate.push(x)
          return { success: !!o.login }
        },
        deleteAuthIdentities: async (ids: string[]) => llamadas.borrar.push(ids),
      },
      crearCuenta: async (input: any) => {
        llamadas.crear.push(input)
        if (o.falla) throw new Error("handle repetido")
        return { id: "sel_nuevo" }
      },
    },
  }
}

describe("cuenta del taller desde /talleres/unete", () => {
  it("correo nuevo: crea acceso y tienda con el mismo flujo de /seller", async () => {
    const { d, llamadas } = deps()
    const r = await crearCuentaTaller(d as any, base)
    expect(r).toEqual({ estado: "creada", seller_id: "sel_nuevo" })
    expect(llamadas.register[0].body).toEqual({ email: base.email, password: base.password })
    const input = llamadas.crear[0]
    expect(input.auth_identity_id).toBe("auth_nueva")
    expect(input.member_email).toBe(base.email)
    expect(input.first_name).toBe("Juan")
    expect(input.last_name).toBe("Pérez López")
    expect(input.seller).toMatchObject({ name: base.nombre_taller, email: base.email, currency_code: "mxn" })
    expect(input.seller.metadata.perfil).toEqual({ tipo_cuenta: "taller", ciudad: "Querétaro", estado: "Querétaro", servicios: ["Corte láser"], materiales: ["MDF"] })
    // La contraseña no se guarda en la tienda
    expect(JSON.stringify(input)).not.toContain(base.password)
  })

  it("ya hay taller con ese correo: no toca nada", async () => {
    const { d, llamadas } = deps({ tienda: true })
    expect(await crearCuentaTaller(d as any, base)).toEqual({ estado: "existente" })
    expect(llamadas.register.length + llamadas.crear.length).toBe(0)
  })

  it("acceso ya ligado a un taller: no toca nada", async () => {
    const { d, llamadas } = deps({ identidad: { id: "auth_1", app_metadata: { member_id: "mem_1" } } })
    expect(await crearCuentaTaller(d as any, base)).toEqual({ estado: "existente" })
    expect(llamadas.authenticate.length + llamadas.crear.length).toBe(0)
  })

  it("cliente con la contraseña correcta: su misma cuenta queda como taller", async () => {
    const { d, llamadas } = deps({ identidad: { id: "auth_cli", app_metadata: { customer_id: "cus_1" } }, login: true })
    expect(await crearCuentaTaller(d as any, base)).toEqual({ estado: "creada", seller_id: "sel_nuevo" })
    expect(llamadas.register.length).toBe(0)
    expect(llamadas.crear[0].auth_identity_id).toBe("auth_cli")
  })

  it("cliente con otra contraseña: no crea nada", async () => {
    const { d, llamadas } = deps({ identidad: { id: "auth_cli", app_metadata: { customer_id: "cus_1" } }, login: false })
    expect(await crearCuentaTaller(d as any, base)).toEqual({ estado: "clave_distinta" })
    expect(llamadas.crear.length).toBe(0)
  })

  it("si falla la tienda, borra el acceso recién creado", async () => {
    const { d, llamadas } = deps({ falla: true })
    await expect(crearCuentaTaller(d as any, base)).rejects.toThrow("handle repetido")
    expect(llamadas.borrar).toEqual([["auth_nueva"]])
  })

  it("si falla la tienda de un cliente, no borra su acceso", async () => {
    const { d, llamadas } = deps({ identidad: { id: "auth_cli", app_metadata: {} }, login: true, falla: true })
    await expect(crearCuentaTaller(d as any, base)).rejects.toThrow()
    expect(llamadas.borrar.length).toBe(0)
  })

  it("contraseña: de 8 a 128 caracteres", () => {
    expect(claveValida("1234567")).toBe(false)
    expect(claveValida("12345678")).toBe(true)
    expect(claveValida("x".repeat(129))).toBe(false)
    expect(claveValida(undefined)).toBe(false)
  })

  it("perfil inicial: sólo el tipo si no dio datos opcionales", () => {
    expect(perfilInicial({ email: "a@b.co", password: "x", nombre_taller: "T" })).toEqual({ tipo_cuenta: "taller" })
  })

  it("proveedor: tipo de cuenta y lo que vende quedan en su perfil", () => {
    expect(perfilInicial({ email: "a@b.co", password: "x", nombre_taller: "T", tipo_cuenta: "proveedor", vende: ["Materiales"] })).toEqual({ tipo_cuenta: "proveedor", vende: ["Materiales"] })
    expect(perfilInicial({ email: "a@b.co", password: "x", nombre_taller: "T", tipo_cuenta: "ambos" }).tipo_cuenta).toBe("ambos")
    // Un valor raro no se cuela: queda como taller
    expect(perfilInicial({ email: "a@b.co", password: "x", nombre_taller: "T", tipo_cuenta: "admin" }).tipo_cuenta).toBe("taller")
  })
})

describe("cuenta del taller desde la app del Cotizador", () => {
  it("correo ya confirmado por quien lo pide: cliente de la tienda queda como taller sin pedir su contraseña", async () => {
    const { d, llamadas } = deps({ identidad: { id: "auth_cli", app_metadata: { customer_id: "cus_1" } }, login: false })
    const r = await crearCuentaTaller(d as any, { ...base, confiarCorreo: true, origen: "cotizador_app", metadata: { cotizador_usuarios: ["u1"] } })
    expect(r).toEqual({ estado: "creada", seller_id: "sel_nuevo" })
    expect(llamadas.authenticate.length).toBe(0)
    expect(llamadas.crear[0].auth_identity_id).toBe("auth_cli")
    expect(llamadas.crear[0].seller.metadata).toMatchObject({ registro_desde: "cotizador_app", cotizador_usuarios: ["u1"] })
  })

  it("acceso ya ligado a un taller: tampoco lo toca aunque se confíe en el correo", async () => {
    const { d, llamadas } = deps({ identidad: { id: "auth_1", app_metadata: { member_id: "mem_1" } } })
    expect(await crearCuentaTaller(d as any, { ...base, confiarCorreo: true })).toEqual({ estado: "existente" })
    expect(llamadas.crear.length).toBe(0)
  })

  it("metadata extra no cambia de dónde vino si no se dice", async () => {
    const { d, llamadas } = deps()
    await crearCuentaTaller(d as any, { ...base, metadata: { registro_desde: "otro" } })
    expect(llamadas.crear[0].seller.metadata.registro_desde).toBe("talleres_unete")
  })
})
