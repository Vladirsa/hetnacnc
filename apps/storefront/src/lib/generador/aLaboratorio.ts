// Mandar una pieza (STL) al Laboratorio CAM 3, 4 y 5 ejes (/cam/lab) sin que el
// cliente tenga que descargarla y volverla a subir. Se guarda un momento en el
// navegador (IndexedDB, porque un relieve pesa decenas de MB), se abre el
// laboratorio y su marco se la entrega cuando el laboratorio avisa que está
// listo. Nada sale del navegador hasta que el cliente pida el servicio.
import { irAHerramientaCam } from "@/components/hetna/cam/activa-cam"
import { trackHerramienta } from "@/lib/analytics/events"
import { type HojaLote, limpiarHojas } from "@/lib/cam/lote-hojas"

const IDB = "hetna-laboratorio"
const ALMACEN = "piezas"
const VIGENCIA = 30 * 60 * 1000 // media hora

const abrir = () =>
  new Promise<IDBDatabase>((ok, mal) => {
    const r = indexedDB.open(IDB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN)
    r.onsuccess = () => ok(r.result)
    r.onerror = () => mal(r.error)
  })

/** Cómo debe abrir el laboratorio la pieza: tipo de trabajo y medidas del material (mm). */
export type TrabajoLab = { tipo: "plano" | "giratorio"; ancho?: number; alto?: number; espesor?: number; diametro?: number; largo?: number; cuadrado?: boolean; /** placa que se maquina por las dos caras (frente y reverso) */ dosCaras?: boolean; /** cuartos de vuelta para orientar el modelo y escala pareja (1 = tamaño original en mm) */ giros?: ("x" | "y" | "z")[]; escala?: number }

/** De «Mi proyecto» (Nuevo trabajo) a lo que entiende el laboratorio. */
export function trabajoLabDe(p: { tipoTrabajo?: string; ancho?: unknown; alto?: unknown; espesor?: unknown; diametro?: unknown; largoCilindro?: unknown; tocho?: unknown; tochoLado?: unknown }): TrabajoLab {
  const n = (v: unknown) => (Number(v) > 0 ? Number(v) : undefined)
  if (p.tipoTrabajo === "giratorio") {
    const cuadrado = p.tocho === "cuadrado" || p.tocho === "rectangular"
    return { tipo: "giratorio", diametro: cuadrado ? n(p.tochoLado) ?? n(p.diametro) : n(p.diametro), largo: n(p.largoCilindro), cuadrado }
  }
  return { tipo: "plano", ancho: n(p.ancho), alto: n(p.alto), espesor: n(p.espesor), ...(p.tipoTrabajo === "doble_cara" ? { dosCaras: true } : {}) }
}

export async function mandarALaboratorio(nombre: string, stl: ArrayBuffer, locale: string, trabajo?: TrabajoLab): Promise<boolean> {
  try {
    const db = await abrir()
    await new Promise<void>((ok, mal) => {
      const tx = db.transaction(ALMACEN, "readwrite")
      tx.objectStore(ALMACEN).put({ nombre, datos: stl, t: Date.now(), ...(trabajo ? { trabajo } : {}) }, "pendiente")
      tx.oncomplete = () => ok()
      tx.onerror = () => mal(tx.error)
    })
    db.close()
    trackHerramienta("cam")
    window.location.href = `/${locale}/cam/lab?pieza=1`
    return true
  } catch {
    return false
  }
}

/** La pieza que dejó un generador, si sigue vigente (y se borra). */
export async function tomarPiezaParaLaboratorio(): Promise<{ nombre: string; datos: ArrayBuffer; trabajo?: TrabajoLab } | null> {
  try {
    const db = await abrir()
    const fila = await new Promise<{ nombre: string; datos: ArrayBuffer; t: number; trabajo?: TrabajoLab } | undefined>((ok, mal) => {
      const tx = db.transaction(ALMACEN, "readwrite")
      const st = tx.objectStore(ALMACEN)
      const r = st.get("pendiente")
      r.onsuccess = () => {
        st.delete("pendiente")
        ok(r.result)
      }
      r.onerror = () => mal(r.error)
    })
    db.close()
    if (!fila || Date.now() - fila.t > VIGENCIA) return null
    return { nombre: fila.nombre, datos: fila.datos, trabajo: fila.trabajo }
  } catch {
    return null
  }
}

// ---- CAM Studio 2D (corte láser o router: perfiles, cajas, barrenos) ----
// Igual que la pieza 3D: el DXF se guarda un momento y el CAM 2D lo abre solo.
// Extra (del diseñador de vectores): el espesor de la hoja y que el CAM arme una
// operación por capa (corte, cajeado, grabado, barrenos).
export type ExtraCam2D = { espesor?: number; porCapas?: boolean; /** todas las hojas del diseño, para bajar un programa por hoja */ hojas?: HojaLote[] }

export async function mandarACam2D(nombre: string, dxf: string, locale: string, extra?: ExtraCam2D): Promise<boolean> {
  try {
    const db = await abrir()
    await new Promise<void>((ok, mal) => {
      const tx = db.transaction(ALMACEN, "readwrite")
      tx.objectStore(ALMACEN).put({ nombre, datos: dxf, t: Date.now(), extra: extra || null }, "pendiente2d")
      tx.oncomplete = () => ok()
      tx.onerror = () => mal(tx.error)
    })
    db.close()
    trackHerramienta("cam")
    // Dentro del programa único del CAM se cambia de herramienta sin recargar; fuera de él (generadores del sitio) se navega normal
    if (!irAHerramientaCam("subir", { consulta: "pieza=1", reiniciar: true })) window.location.href = `/${locale}/cam/subir?pieza=1`
    return true
  } catch {
    return false
  }
}

/** El DXF que dejó un generador para el CAM 2D, si sigue vigente (y se borra). */
export async function tomarPiezaParaCam2D(): Promise<{ nombre: string; dxf: string; extra?: ExtraCam2D } | null> {
  try {
    const db = await abrir()
    const fila = await new Promise<{ nombre: string; datos: string; t: number; extra?: ExtraCam2D | null } | undefined>((ok, mal) => {
      const tx = db.transaction(ALMACEN, "readwrite")
      const st = tx.objectStore(ALMACEN)
      const r = st.get("pendiente2d")
      r.onsuccess = () => {
        st.delete("pendiente2d")
        ok(r.result)
      }
      r.onerror = () => mal(r.error)
    })
    db.close()
    if (!fila || typeof fila.datos !== "string" || Date.now() - fila.t > VIGENCIA) return null
    const extra = fila.extra && typeof fila.extra === "object" ? { espesor: Number(fila.extra.espesor) > 0 ? Number(fila.extra.espesor) : undefined, porCapas: fila.extra.porCapas === true, hojas: limpiarHojas(fila.extra.hojas) } : undefined
    return { nombre: fila.nombre, dxf: fila.datos, extra }
  } catch {
    return null
  }
}
