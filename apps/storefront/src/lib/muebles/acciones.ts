"use server"

// Servicio de muebles con créditos: descargar los archivos de un mueble del
// constructor de ensamble y diseñar desde una imagen con IA.
// Ver packages/api/src/api/store/muebles/*.

import { getAuthHeaders } from "@/lib/data/cookies"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

const encabezados = async () => ({
  "Content-Type": "application/json",
  "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
  ...((await getAuthHeaders()) as Record<string, string>),
})

export type Fallo = { ok: false; mensaje: string; noAutenticado?: boolean; saldoInsuficiente?: boolean; sinVinculo?: boolean; cupo?: boolean }

async function llamar<T>(ruta: string, cuerpo: unknown): Promise<({ ok: true } & T) | Fallo> {
  const auth = (await getAuthHeaders()) as { authorization?: string }
  if (!auth.authorization) return { ok: false, mensaje: "Inicia sesión para usar tus créditos.", noAutenticado: true }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}${ruta}`, { method: "POST", headers: await encabezados(), body: JSON.stringify(cuerpo), cache: "no-store", signal: AbortSignal.timeout(30000) })
    if (res.status === 401) return { ok: false, mensaje: "Tu sesión expiró. Vuelve a iniciar sesión.", noAutenticado: true }
    const datos = (await res.json().catch(() => null)) as ({ ok?: boolean; mensaje?: string; message?: string; saldoInsuficiente?: boolean; sinVinculo?: boolean; cupo?: boolean } & T) | null
    // `message`: el aviso de "confirma tu correo" (403) que manda el backend antes de gastar créditos
    if (!res.ok || !datos?.ok) return { ok: false, mensaje: datos?.mensaje || datos?.message || "No se pudo completar. Intenta de nuevo.", saldoInsuficiente: !!datos?.saldoInsuficiente, sinVinculo: !!datos?.sinVinculo, cupo: !!datos?.cupo }
    return { ...datos, ok: true }
  } catch (e) {
    console.error(`[muebles] ${ruta}`, e)
    return { ok: false, mensaje: "No se pudo conectar con el servidor." }
  }
}

// Cobra la descarga de un diseño según su tamaño (el mismo diseño no se cobra dos veces)
export async function cobrarDescargaMueble(clave: string, descripcion: string, herramienta?: "mueble" | "cocina" | "moldura" | "tallado", piezas?: number) {
  return llamar<{ cobrado: number; saldo: number | null }>("/store/muebles/descarga", { clave, descripcion: descripcion.slice(0, 200), ...(herramienta ? { herramienta } : {}), ...(piezas ? { piezas: Math.max(1, Math.round(piezas)) } : {}) })
}

// PDF del presupuesto: 1 diseño gratis al mes; libre si ya pagó la descarga de ese diseño o tiene plan
// alias: la otra clave del mismo proyecto (Cuarto completo y su paso 2), para no gastar dos cupos
export async function permisoPresupuesto(clave: string, alias?: string | null) {
  return llamar<{ motivo: "plan" | "pagado" | "gratis" | "repetido" }>("/store/muebles/presupuesto", { clave, ...(alias && alias !== clave ? { alias } : {}) })
}

export type PartidaCotizador = { concepto: string; cantidad: number; precio: number }
// Registra el presupuesto como cotización formal en el Cotizador (app) vinculado a la cuenta
export async function mandarAlCotizador(d: { cliente: { nombre: string; whatsapp?: string; correo?: string }; partidas: PartidaCotizador[]; iva: boolean; anticipo_pct: number; vigencia_dias: number; notas?: string }) {
  return llamar<{ folio: string | null; liga: string; total: number; anticipo: number; whatsapp: string | null; mensaje: string }>("/store/muebles/cotizacion", d)
}

// ---- Mis diseños: guardados en la cuenta del cliente (gratis) ----
export type DisenoGuardado = { id: string; herramienta: "mueble" | "cocina" | "moldura"; nombre: string; resumen: string | null; creado: string; actualizado: string }

async function pedir<T>(ruta: string, metodo: "GET" | "DELETE"): Promise<({ ok: true } & T) | Fallo> {
  const auth = (await getAuthHeaders()) as { authorization?: string }
  if (!auth.authorization) return { ok: false, mensaje: "Inicia sesión para guardar tus diseños.", noAutenticado: true }
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}${ruta}`, { method: metodo, headers: await encabezados(), cache: "no-store" })
    if (res.status === 401) return { ok: false, mensaje: "Tu sesión expiró. Vuelve a iniciar sesión.", noAutenticado: true }
    const datos = (await res.json().catch(() => null)) as ({ ok?: boolean; mensaje?: string } & T) | null
    if (!res.ok || !datos?.ok) return { ok: false, mensaje: datos?.mensaje || "No se pudo completar." }
    return { ...datos, ok: true }
  } catch {
    return { ok: false, mensaje: "No se pudo conectar con el servidor." }
  }
}

export async function listarMisDisenos(herramienta?: string) {
  return pedir<{ disenos: DisenoGuardado[]; maximo: number }>(`/store/muebles/disenos${herramienta ? `?herramienta=${encodeURIComponent(herramienta)}` : ""}`, "GET")
}
export async function abrirMiDiseno(id: string) {
  if (!/^dis_[a-f0-9]{20}$/.test(id)) return { ok: false, mensaje: "Diseño inválido." } as Fallo
  return pedir<{ diseno: DisenoGuardado & { datos: Record<string, unknown> } }>(`/store/muebles/disenos/${id}`, "GET")
}
export async function borrarMiDiseno(id: string) {
  if (!/^dis_[a-f0-9]{20}$/.test(id)) return { ok: false, mensaje: "Diseño inválido." } as Fallo
  return pedir<object>(`/store/muebles/disenos/${id}`, "DELETE")
}
export async function guardarMiDiseno(d: { id?: string; herramienta: "mueble" | "cocina" | "moldura"; nombre: string; resumen?: string; datos: Record<string, unknown> }) {
  return llamar<{ id: string }>("/store/muebles/disenos", d)
}

export type LecturaMueble = {
  tipo: "exhibidor" | "otro"
  ancho: number | null
  fondoGabinete: number | null
  fondoRepisas: number | null
  altoGabinete: number | null
  repisas: number | null
  espacioSobreGabinete: number | null
  separacion: number | null
  sobreUltima: number | null
  divisores: "ninguno" | "abajo" | "arriba" | "ambos" | null
  numDivisores: number | null
  altoDivisor: number | null
  barrote: number | null
  confianza: "alta" | "media" | "baja"
  notas: string
}

// Lee un mueble de una imagen (JPEG en base64, ya reducida en el navegador)
export async function disenarMuebleDesdeImagen(imagen: string, medio: "image/jpeg" | "image/png" | "image/webp") {
  if (imagen.length > 950_000) return { ok: false, mensaje: "La imagen es muy grande." } as Fallo
  return llamar<{ lectura: LecturaMueble; cobrado: number; saldo: number | null }>("/store/muebles/imagen", { imagen, medio })
}

export type LecturaTableros = {
  tipo: "tableros" | "no_tableros"
  nombre: string
  grosor: number
  tableros: { nombre: string; plano: "lateral" | "horizontal" | "frontal"; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }[]
  confianza: "alta" | "media" | "baja"
  notas: string
}

// Convierte la imagen de cualquier mueble de tableros en una lista de tableros
// a escala (2 créditos; se regresan si la imagen no sirve)
export async function disenarTablerosDesdeImagen(imagen: string, medio: "image/jpeg" | "image/png" | "image/webp") {
  if (imagen.length > 950_000) return { ok: false, mensaje: "La imagen es muy grande." } as Fallo
  return llamar<{ lectura: LecturaTableros; cobrado: number; saldo: number | null }>("/store/muebles/tableros", { imagen, medio })
}

// ---- HETNA Studio · Muebles: describir el mueble con texto (gratis con cuenta, con tope diario) ----
export type MuebleDeTexto = { plantilla: string; nombre: string; ancho: number; alto: number; fondo: number; repisas: number; cajones: number; frente: string; estilo: string; nota: string }
export type PlantillaParaIA = { id: string; nombre: string; nota: string; params: string; frentes: string[] }
export async function disenarMuebleDesdeTexto(texto: string, catalogo: PlantillaParaIA[]) {
  const t = String(texto || "").trim().slice(0, 600)
  if (t.length < 3) return { ok: false, mensaje: "Describe tu mueble en unas palabras." } as Fallo
  return llamar<{ mueble: MuebleDeTexto }>("/store/muebles/texto", { texto: t, catalogo: catalogo.slice(0, 80) })
}
