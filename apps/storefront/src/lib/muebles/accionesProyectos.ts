"use server"

// Los proyectos de Cuarto completo en la cuenta del cliente (packages/api/src/api/store/muebles/disenos).
import { getAuthHeaders } from "@/lib/data/cookies"

const SERVIDOR = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const RUTA = "/store/muebles/disenos"

/** motivo: cambió en otro equipo, ya no caben más, se borró o la sesión es de otra cuenta */
export type FalloProyecto = { ok: false; mensaje: string; noAutenticado?: boolean; motivo?: "choque" | "lleno" | "no_existe" | "otra_cuenta" }
export type ProyectoEnCuenta = { id: string; nombre: string; actualizado: string; /** foto chica, costo y en qué va */ ficha?: unknown }

async function pedir<T>(metodo: "GET" | "POST" | "DELETE", ruta: string, cuerpo?: unknown): Promise<({ ok: true } & T) | FalloProyecto> {
  const sesion = (await getAuthHeaders()) as { authorization?: string }
  if (!sesion.authorization) return { ok: false, mensaje: "Inicia sesión para guardar tus proyectos.", noAutenticado: true }
  try {
    const res = await fetch(`${SERVIDOR}${ruta}`, {
      method: metodo,
      headers: { "Content-Type": "application/json", "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string, ...(sesion as Record<string, string>) },
      ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    })
    if (res.status === 401) return { ok: false, mensaje: "Tu sesión expiró. Vuelve a iniciar sesión.", noAutenticado: true }
    const d = (await res.json().catch(() => null)) as ({ ok?: boolean; mensaje?: string; motivo?: FalloProyecto["motivo"] } & T) | null
    if (!res.ok || !d?.ok) return { ok: false, mensaje: d?.mensaje || "No se pudo completar.", ...(d?.motivo ? { motivo: d.motivo } : {}) }
    return { ...d, ok: true }
  } catch {
    return { ok: false, mensaje: "No se pudo conectar con el servidor." }
  }
}

const esId = (id: string) => /^dis_[a-f0-9]{20}$/.test(id)
const INVALIDO: FalloProyecto = { ok: false, mensaje: "Proyecto inválido." }

/** cuenta: seña de la cuenta (no es su id) */
export async function listarProyectos() {
  return pedir<{ cuenta?: string; disenos: ProyectoEnCuenta[]; maximo: number }>("GET", `${RUTA}?herramienta=cuarto`)
}
export async function abrirProyectoDeCuenta(id: string) {
  return esId(id) ? pedir<{ diseno: ProyectoEnCuenta & { datos: Record<string, unknown> } }>("GET", `${RUTA}/${id}`) : INVALIDO
}
export async function borrarProyectoDeCuenta(id: string) {
  return esId(id) ? pedir<object>("DELETE", `${RUTA}/${id}`) : INVALIDO
}
/** clave: el id del proyecto en el navegador (repetir el envío no lo duplica). version: la fecha del que se abrió (si en la cuenta hay uno más nuevo, no se pisa). */
export async function guardarProyectoEnCuenta(d: { id?: string; clave?: string; version?: string; cuenta: string; sin_aviso?: boolean; nombre: string; resumen?: string; datos: Record<string, unknown> }) {
  return pedir<{ id: string; actualizado: string }>("POST", RUTA, { ...d, herramienta: "cuarto" })
}
