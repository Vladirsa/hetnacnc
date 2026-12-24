// Cuenta del panel de talleres creada desde el formulario /talleres/unete.
//
// Antes el taller se registraba dos veces: el formulario de la tienda (sólo
// avisaba a HETNA) y luego /seller, con contraseña y otro formulario de tienda.
// Casi nadie llegaba al segundo paso. Ahora el formulario pide una contraseña
// y aquí se hace lo mismo que el registro de /seller:
//   1. la identidad de acceso (correo + contraseña, proveedor emailpass), y
//   2. createSellerAccountWorkflow, el mismo flujo de POST /vendor/sellers.
// La tienda queda en "pending_approval" y el evento seller.created dispara el
// correo de "confirma tu correo" (subscribers/taller-registrado-alta.ts); al
// confirmarlo se aprueba solo (lib/aprobar-taller.ts). Nada de eso cambia.
//
// Casos con el correo ya usado:
//   - ya tiene taller (o su acceso ya está ligado a un taller): "existente",
//     no se toca nada; se le dice que entre a su panel.
//   - es cliente de la tienda (misma identidad emailpass, sin taller): se
//     revisa su contraseña; si es la suya, su misma cuenta queda también como
//     taller. Si no, "clave_distinta" (no se crea nada).

import { FUERA_DE_MEXICO } from "./estado-mx"
import { esCorreoDePrueba } from "./taller-prueba"

export type ResultadoCuenta =
  | { estado: "creada"; seller_id: string }
  | { estado: "existente" }
  | { estado: "clave_distinta" }

export type DatosCuenta = {
  email: string
  password: string
  nombre_taller: string
  contacto?: string
  whatsapp?: string
  ciudad?: string
  estado_mx?: string
  servicios?: string[]
  materiales?: string[]
  /** taller (fabrica), proveedor (vende productos e insumos) o ambos; el mismo campo de "Tipo de cuenta" del panel */
  tipo_cuenta?: string
  /** Lo que vende un proveedor (Materiales, Herramientas…) */
  vende?: string[]
  /** De dónde se creó (metadata.registro_desde). Por omisión "talleres_unete". */
  origen?: string
  /** Más datos para metadata de la tienda (p. ej. el usuario del Cotizador que la pidió) */
  metadata?: Record<string, unknown>
}

export const TIPOS_CUENTA = ["taller", "proveedor", "ambos"] as const
export const tipoCuenta = (v: unknown): (typeof TIPOS_CUENTA)[number] =>
  (TIPOS_CUENTA as readonly string[]).includes(String(v)) ? (v as (typeof TIPOS_CUENTA)[number]) : "taller"

type Deps = {
  // Medusa auth module
  auth: {
    listProviderIdentities: (f: Record<string, unknown>) => Promise<any[]>
    retrieveAuthIdentity: (id: string) => Promise<any>
    register: (p: string, d: Record<string, unknown>) => Promise<{ success: boolean; authIdentity?: { id: string }; error?: string }>
    authenticate: (p: string, d: Record<string, unknown>) => Promise<{ success: boolean; authIdentity?: { id: string }; error?: string }>
    deleteAuthIdentities: (ids: string[]) => Promise<unknown>
  }
  // Mercur seller module
  tiendas: { listSellers: (f: Record<string, unknown>, c?: Record<string, unknown>) => Promise<any[]> }
  // createSellerAccountWorkflow(scope).run({ input }) -> result (la tienda)
  crearCuenta: (input: Record<string, unknown>) => Promise<{ id: string }>
}

export const CLAVE_MIN = 8

export function claveValida(p: unknown): p is string {
  return typeof p === "string" && p.length >= CLAVE_MIN && p.length <= 128
}

// Lo que ya dijo en el formulario queda prellenado en "Perfil público del
// taller" (apps/vendor/src/routes/perfil-taller: metadata.perfil).
export function perfilInicial(d: DatosCuenta) {
  const perfil: Record<string, unknown> = { tipo_cuenta: tipoCuenta(d.tipo_cuenta) }
  if (d.ciudad) perfil.ciudad = d.ciudad
  // Fuera de México: marca aparte, para que «estado» sólo traiga estados de México
  if (d.estado_mx === FUERA_DE_MEXICO) perfil.fuera_mx = true
  else if (d.estado_mx) perfil.estado = d.estado_mx
  if (d.servicios?.length) perfil.servicios = d.servicios
  if (d.materiales?.length) perfil.materiales = d.materiales
  if (d.vende?.length) perfil.vende = d.vende
  return perfil
}

// Dos talleres pueden llamarse igual ("Láser Mérida"), pero Mercur no acepta dos
// tiendas con el mismo nombre: la cuenta no se creaba y al taller sólo se le
// decía "Recibimos tu registro". Se prueba con su ciudad y luego con un número;
// el nombre lo puede cambiar después en su panel.
export function nombresPosibles(nombre: string, ciudad?: string): string[] {
  const lista = [nombre]
  if (ciudad && !nombre.toLowerCase().includes(ciudad.toLowerCase())) lista.push(`${nombre} ${ciudad}`)
  const base = lista[lista.length - 1]
  for (let i = 2; i <= 6; i++) lista.push(`${base} ${i}`)
  return lista
}
const nombreOcupado = (e: unknown) => /seller with (name|handle)\b.*already exists/i.test(String((e as Error)?.message || ""))

export async function crearCuentaTaller(deps: Deps, d: DatosCuenta): Promise<ResultadoCuenta> {
  const { auth, tiendas, crearCuenta } = deps
  const email = d.email

  const [yaTienda] = await tiendas.listSellers({ email }, { take: 1 })
  if (yaTienda) return { estado: "existente" }

  const provs = await auth.listProviderIdentities({ entity_id: email, provider: "emailpass" })
  let identidadId: string
  let nueva = false
  if (provs?.length) {
    const identidad = await auth.retrieveAuthIdentity(provs[0].auth_identity_id)
    if (identidad?.app_metadata?.member_id) return { estado: "existente" }
    const r = await auth.authenticate("emailpass", { body: { email, password: d.password } })
    if (!r.success) return { estado: "clave_distinta" }
    identidadId = identidad.id
  } else {
    const r = await auth.register("emailpass", { body: { email, password: d.password } })
    if (!r.success || !r.authIdentity?.id) throw new Error(r.error || "no se creó el acceso")
    identidadId = r.authIdentity.id
    nueva = true
  }

  const perfil = perfilInicial(d)
  const [nombre, ...apellidos] = (d.contacto || "").split(/\s+/).filter(Boolean)
  const crear = (nombreTienda: string) =>
    crearCuenta({
      auth_identity_id: identidadId,
      member_email: email,
      first_name: nombre || undefined,
      last_name: apellidos.join(" ") || undefined,
      seller: {
        name: nombreTienda,
        email,
        currency_code: "mxn",
        metadata: {
          ...(Object.keys(perfil).length ? { perfil } : {}),
          ...(d.whatsapp ? { whatsapp: d.whatsapp } : {}),
          ...(d.metadata || {}),
          registro_desde: d.origen || "talleres_unete",
          prueba: esCorreoDePrueba(email) || undefined,
        },
      },
    })
  try {
    const nombres = nombresPosibles(d.nombre_taller, d.ciudad)
    for (let i = 0; ; i++) {
      try {
        return { estado: "creada", seller_id: (await crear(nombres[i])).id }
      } catch (e) {
        if (!nombreOcupado(e) || i === nombres.length - 1) throw e
      }
    }
  } catch (e) {
    // Sin tienda, el acceso recién creado estorbaría (el taller no podría
    // registrarse después con ese correo): se borra.
    if (nueva) await auth.deleteAuthIdentities([identidadId]).catch(() => undefined)
    throw e
  }
}
