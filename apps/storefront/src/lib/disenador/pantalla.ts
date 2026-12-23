// Cómo deja cada quien su pantalla de Diseñar (vista, rejilla, imanes, panel): se guarda en este navegador
// para que al volver esté igual. Todo lo que se lee se revisa: un dato viejo o dañado se cambia por el de fábrica.
import type { TipoIman } from "./herramientas"

export type Pantalla = {
  verModo: "2d" | "ambos" | "3d"
  verAlturas: boolean
  cuadricula: boolean
  paso: string
  iman: boolean
  imanes: TipoIman[]
  orto: boolean
  panelOculto: boolean
  /** letras sueltas como en Vectric (N, J, G, U, R, T) en vez de las del Diseñador */
  teclasVectric: boolean
}
export const LLAVE_PANTALLA = "hetna_disenador_pantalla_v1"
const IMANES_VALIDOS: TipoIman[] = ["fin", "medio", "centro", "cuadrante", "interseccion", "perpendicular", "tangente", "cerca"]
export const PANTALLA_DE_FABRICA: Pantalla = { verModo: "2d", verAlturas: true, cuadricula: true, paso: "10", iman: true, imanes: ["fin", "medio", "centro", "interseccion"], orto: false, panelOculto: false, teclasVectric: false }

/** Lo guardado, ya revisado campo por campo (lo que falte o esté mal queda como de fábrica). */
export function pantallaValida(x: unknown): Pantalla {
  const f = PANTALLA_DE_FABRICA
  if (!x || typeof x !== "object") return { ...f, imanes: [...f.imanes] }
  const o = x as Record<string, unknown>
  const si = (k: keyof Pantalla) => (typeof o[k] === "boolean" ? (o[k] as boolean) : (f[k] as boolean))
  const paso = typeof o.paso === "string" && /^\d{1,4}(\.\d{1,3})?$/.test(o.paso) && Number(o.paso) > 0 ? o.paso : f.paso
  const imanes = Array.isArray(o.imanes) ? IMANES_VALIDOS.filter((t) => (o.imanes as unknown[]).includes(t)) : [...f.imanes]
  return {
    verModo: o.verModo === "ambos" || o.verModo === "3d" ? o.verModo : "2d",
    verAlturas: si("verAlturas"),
    cuadricula: si("cuadricula"),
    paso,
    iman: si("iman"),
    imanes,
    orto: si("orto"),
    panelOculto: si("panelOculto"),
    teclasVectric: si("teclasVectric"),
  }
}

export function leerPantalla(almacen: Pick<Storage, "getItem"> | null | undefined): Pantalla | null {
  try {
    const crudo = almacen?.getItem(LLAVE_PANTALLA)
    return crudo ? pantallaValida(JSON.parse(crudo)) : null
  } catch {
    return null
  }
}

export function guardarPantalla(almacen: Pick<Storage, "setItem"> | null | undefined, p: Pantalla) {
  try {
    almacen?.setItem(LLAVE_PANTALLA, JSON.stringify(p))
  } catch {
    // sin espacio o en modo privado: no pasa nada, sólo no se recuerda
  }
}
