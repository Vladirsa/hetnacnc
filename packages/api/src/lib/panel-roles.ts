// HETNA Panel: los roles del panel (user.metadata.panel_rol) también se
// aplican en el API (auditoría de seguridad, 18 nov 2026).
//
// Antes sólo la tienda revisaba el rol: un administrador con rol limitado
// tenía igual un token de admin de Medusa y podía llamar directo a cualquier
// ruta /admin/* (o entrar a /dashboard). Aquí se decide, petición por
// petición, si la sesión de ese administrador puede usar la ruta.
//
// La tabla de roles es COPIA de apps/storefront/src/lib/panel/roles.ts (la
// tienda y el API se despliegan por separado). La prueba
// __tests__/panel-roles.unit.spec.ts lee el archivo de la tienda y falla si
// las dos tablas se separan.
//
// Reglas (mismas que usuarioPanel() en la tienda):
//   - Claves API secretas (actor_type "api-key": bot de WhatsApp, n8n…) y
//     peticiones sin usuario: pasan siempre, sin cambios.
//   - PANEL_ROLES_API=off: interruptor de emergencia, todo pasa.
//   - Correo en PANEL_DUENOS → dueño.
//   - panel_rol "dueno" → dueño (pasa todo).
//   - Sin panel_rol y NINGÚN administrador con panel_rol → dueño (arranque).
//   - Sin panel_rol y ya hay roles → dueño SÓLO si es el administrador más
//     antiguo (evita que el dueño original se quede fuera si el primer rol se
//     asignó por otro lado que no sea Equipo); si no, sin acceso.
//   - Rol limitado: sólo las rutas de su lista blanca; lo demás → 403.

export type Rol = "dueno" | "operaciones" | "ventas" | "finanzas" | "soporte" | "sin_acceso"

/** Páginas que ve cada rol (copia de ROLES[rol].paginas de la tienda). */
export const PAGINAS_ROL: Record<Rol, string[]> = {
  dueno: ["inicio", "pedidos", "productos", "licitaciones", "talleres", "cotizador", "estrategia", "equipo"],
  operaciones: ["inicio", "pedidos", "productos", "licitaciones", "talleres"],
  ventas: ["inicio", "licitaciones", "cotizador"],
  finanzas: ["inicio", "pedidos"],
  soporte: ["pedidos", "talleres"],
  sin_acceso: [],
}

/** Qué puede HACER cada rol (copia de ACCIONES de la tienda). */
export const ACCIONES: Record<Rol, string[]> = {
  dueno: ["licitaciones", "talleres", "pedidos", "distribuidores", "productos"],
  operaciones: ["licitaciones", "talleres", "pedidos", "productos"],
  ventas: ["licitaciones", "distribuidores"],
  finanzas: [],
  soporte: ["talleres", "pedidos"],
  sin_acceso: [],
}

export const ROLES_VALIDOS = Object.keys(PAGINAS_ROL) as Rol[]

export const puede = (rol: Rol, pagina: string) => PAGINAS_ROL[rol]?.includes(pagina) ?? false
export const puedeActuar = (rol: Rol, area: string) => ACCIONES[rol]?.includes(area) ?? false

// acciones: si se da, el cuerpo debe traer { accion } de esa lista
type Regla = { metodo: "GET" | "POST"; patron: RegExp; acciones?: string[] }
const ID = "[\\w-]+"
const r = (metodo: Regla["metodo"], fuente: string, acciones?: string[]): Regla => ({ metodo, patron: new RegExp(`^${fuente}$`), acciones })

/**
 * Lista blanca: rutas /admin que usa cada PÁGINA del panel para leer
 * (sacadas de apps/storefront/src/app/[locale]/(panel)/** y api/app/panel/archivo).
 */
export const RUTAS_PAGINA: Record<string, Regla[]> = {
  inicio: [r("GET", "/admin/hetna-control")],
  pedidos: [r("GET", "/admin/orders"), r("GET", `/admin/orders/${ID}`)],
  productos: [r("GET", "/admin/products")],
  licitaciones: [r("GET", "/admin/hetna-solicitudes")],
  talleres: [
    r("GET", "/admin/hetna-verificacion"),
    r("GET", `/admin/hetna-verificacion/${ID}/archivos/${ID}`),
  ],
  estrategia: [r("GET", "/admin/hetna-estrategia"), r("GET", "/admin/hetna-fase4")],
  cotizador: [
    r("GET", "/admin/hetna-cotizador"),
    r("GET", "/admin/hetna-crecimiento"),
    r("GET", "/admin/hetna-distribuidores"),
    r("GET", "/admin/hetna-creadores"),
    r("GET", "/admin/hetna-latam"),
  ],
  // equipo: sólo dueño (que pasa todo); ningún rol limitado la tiene.
}

/**
 * Lista blanca: rutas /admin de cada ACCIÓN del panel (mismas que PERMITIDAS
 * en apps/storefront/src/app/api/app/panel/accion/route.ts).
 */
export const RUTAS_ACCION: Record<string, Regla[]> = {
  // Sólo las acciones que ofrece el panel (components/hetna/panel/Acciones.tsx).
  // "resolver_disputa" (reembolsos y liberar el pago al taller) queda para el dueño.
  licitaciones: [r("POST", `/admin/hetna-solicitudes/${ID}/accion`, ["aprobar", "pedir_info", "cancelar", "etapa", "nota"])],
  talleres: [r("POST", `/admin/hetna-verificacion/${ID}`)],
  pedidos: [r("POST", `/admin/orders/${ID}/(cancel|complete)`), r("POST", "/admin/hetna-fase4")],
  distribuidores: [r("POST", "/admin/hetna-distribuidores"), r("POST", "/admin/hetna-creadores")],
  // Aprobar / rechazar / pedir cambios a un producto que mandó un taller
  productos: [r("POST", `/admin/products/${ID}/(confirm|reject|request-changes)`)],
}

/**
 * Lista blanca de las claves API secretas (n8n, bots). Sólo lo que usan los flujos
 * ACTIVOS de n8n (inventario del 6 dic 2026); todo lo demás de /admin (contabilidad,
 * membresías, certificaciones, precios, blog, usuarios, llaves…) queda sólo para
 * sesiones de administrador. Un flujo nuevo que necesite otra ruta se agrega aquí.
 * Emergencia: LLAVES_API_LISTA=off en el .env vuelve al comportamiento anterior.
 */
export const RUTAS_LLAVE: Regla[] = [
  r("GET", "/admin/abandoned-carts"),
  r("GET", "/admin/hetna-cotizador"),
  r("GET", "/admin/hetna-control"),
  r("GET", "/admin/hetna-saldos"),
  // n8n «Talleres - Recordatorio para crear su cuenta» (13 dic 2026): lee quién llenó el formulario y aún no crea su cuenta
  r("GET", "/admin/hetna-talleres-prospectos"),
  r("GET", "/admin/disenos-digitales/lista"),
  r("POST", "/admin/disenos-digitales/publicar"),
  r("GET", "/admin/product-categories"),
  r("POST", `/admin/products/${ID}`),
  r("GET", `/admin/sellers/${ID}`),
  r("POST", "/admin/hetna-materiales/importar"),
  r("POST", "/admin/hetna-soporte-correo"),
  r("POST", "/admin/hetna-responder-correo"),
]

export const MSG_LLAVE_FUERA =
  "Esta clave API no puede usar esta función. Si un flujo de n8n la necesita, hay que agregarla a RUTAS_LLAVE (lib/panel-roles.ts)."

/** Toda sesión de administrador puede saber quién es (la tienda lo necesita). */
export const RUTAS_TODOS: Regla[] = [r("GET", "/admin/users/me")]

/** Ruta sin consulta ni diagonal final. */
export function rutaSinConsulta(url: string): string {
  const p = String(url || "").split("?")[0].split("#")[0]
  return p.length > 1 ? p.replace(/\/+$/, "") : p
}

const accionDe = (cuerpo: unknown) =>
  cuerpo && typeof cuerpo === "object" ? String((cuerpo as Record<string, unknown>).accion ?? "") : ""

const coincide = (reglas: Regla[] | undefined, metodo: string, ruta: string, cuerpo?: unknown) =>
  (reglas || []).some((x) => x.metodo === metodo && x.patron.test(ruta) && (!x.acciones || x.acciones.includes(accionDe(cuerpo))))

/** ¿El rol puede usar esta ruta /admin? (dueño: todo) */
export function rutaPermitida(rol: Rol, metodo: string, url: string, cuerpo?: unknown): boolean {
  if (rol === "dueno") return true
  const m = String(metodo || "").toUpperCase()
  const ruta = rutaSinConsulta(url)
  if (coincide(RUTAS_TODOS, m, ruta)) return true
  if (PAGINAS_ROL[rol]?.some((p) => coincide(RUTAS_PAGINA[p], m, ruta))) return true
  if (ACCIONES[rol]?.some((a) => coincide(RUTAS_ACCION[a], m, ruta, cuerpo))) return true
  return false
}

export type UsuarioAdmin = {
  id: string
  email: string
  metadata?: Record<string, unknown> | null
  created_at?: string | Date | null
}

export const tieneRol = (u: UsuarioAdmin) => Boolean(u.metadata?.panel_rol)

export function duenosDeEnv(valor: string | undefined): string[] {
  return String(valor || "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean)
}

/** El administrador más antiguo (por fecha de alta; empate → id). */
export function masAntiguo(usuarios: UsuarioAdmin[]): UsuarioAdmin | null {
  let mejor: UsuarioAdmin | null = null
  let tMejor = Infinity
  for (const u of usuarios) {
    const t = u.created_at ? new Date(u.created_at).getTime() : NaN
    const tt = Number.isNaN(t) ? Infinity : t
    if (!mejor || tt < tMejor || (tt === tMejor && u.id < mejor.id)) {
      mejor = u
      tMejor = tt
    }
  }
  return mejor
}

/** Rol efectivo del administrador `id` según la lista completa de administradores. */
export function rolEfectivo(id: string, usuarios: UsuarioAdmin[], duenos: string[]): Rol | null {
  const u = usuarios.find((x) => x.id === id)
  if (!u) return null
  if (duenos.includes(String(u.email || "").toLowerCase())) return "dueno"
  const r = String(u.metadata?.panel_rol || "")
  if (u.metadata?.panel_rol) return (ROLES_VALIDOS as string[]).includes(r) ? (r as Rol) : "sin_acceso"
  // Sin rol asignado
  if (!usuarios.some(tieneRol)) return "dueno" // arranque: nadie tiene rol todavía
  if (masAntiguo(usuarios)?.id === u.id) return "dueno" // el dueño original no se queda fuera
  return "sin_acceso"
}

export type Decision = { pasa: true; rol?: Rol; motivo: string } | { pasa: false; estado: number; mensaje: string; rol?: Rol }

export type Entrada = {
  auth?: { actor_type?: string; actor_id?: string } | null
  metodo: string
  url: string
  cuerpo?: unknown // cuerpo JSON ya leído (para acotar por { accion })
  usuarios: UsuarioAdmin[] | null // null: no se pudo leer la lista
  duenos: string[]
  interruptor?: string
  listaLlaves?: string // LLAVES_API_LISTA: "off" desactiva la lista blanca de claves API
}

export const MSG_SIN_PERMISO =
  "Tu rol del HETNA Panel no permite usar esta función del sistema de administración. Si la necesitas, pídele al dueño que cambie tu rol en Equipo."
export const MSG_SIN_ACCESO =
  "Tu cuenta de administrador no tiene acceso: aún no tienes un rol del HETNA Panel. Pídele al dueño que te asigne uno en Equipo."

/** ¿El middleware está apagado por el interruptor de emergencia? */
export const apagado = (v: string | undefined) => ["off", "0", "false", "no"].includes(String(v || "").trim().toLowerCase())

/** Decisión pura (sin base de datos): ¿pasa la petición? */
export function decidir(e: Entrada): Decision {
  if (apagado(e.interruptor)) return { pasa: true, motivo: "interruptor_off" }
  // Sólo sesiones de un usuario administrador. Claves API secretas
  // (actor_type "api-key"), invitaciones sin aceptar (sin actor_id) y rutas
  // públicas pasan sin cambios.
  if (e.auth?.actor_type === "api-key" && !apagado(e.listaLlaves)) {
    return coincide(RUTAS_LLAVE, e.metodo.toUpperCase(), rutaSinConsulta(e.url))
      ? { pasa: true, motivo: "llave_lista_blanca" }
      : { pasa: false, estado: 403, mensaje: MSG_LLAVE_FUERA }
  }
  if (e.auth?.actor_type !== "user" || !e.auth?.actor_id) return { pasa: true, motivo: "no_es_usuario" }
  if (!e.usuarios) {
    return { pasa: false, estado: 503, mensaje: "No pude revisar tu rol del HETNA Panel en este momento. Intenta de nuevo en un minuto." }
  }
  const rol = rolEfectivo(e.auth.actor_id, e.usuarios, e.duenos)
  if (!rol) return { pasa: false, estado: 403, mensaje: MSG_SIN_ACCESO }
  if (rol === "dueno") return { pasa: true, rol, motivo: "dueno" }
  if (rutaPermitida(rol, e.metodo, e.url, e.cuerpo)) return { pasa: true, rol, motivo: "lista_blanca" }
  return { pasa: false, estado: 403, rol, mensaje: rol === "sin_acceso" ? MSG_SIN_ACCESO : MSG_SIN_PERMISO }
}
