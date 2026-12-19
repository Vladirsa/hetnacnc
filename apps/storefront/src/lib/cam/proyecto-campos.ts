// Datos del PROYECTO COMPARTIDO del CAM y su validación (sin pantalla, para poder probarla).
// Todo se guarda en milímetros; las pulgadas son sólo una forma de mostrarlo.
export type TipoTrabajo = "un_lado" | "doble_cara" | "giratorio"
export type UnidadesProyecto = "mm" | "in"

export type ProyectoCam = {
  espesor?: number
  material?: string
  /** Ancho (X) del material, en mm */
  ancho?: number
  /** Alto (Y) del material, en mm */
  alto?: number
  unidades?: UnidadesProyecto
  tipoTrabajo?: TipoTrabajo
}

export const TIPOS_TRABAJO: readonly TipoTrabajo[] = ["un_lado", "doble_cara", "giratorio"]
export const NOMBRE_TIPO_TRABAJO: Record<TipoTrabajo, string> = {
  un_lado: "Un solo lado",
  doble_cara: "Doble cara",
  giratorio: "Giratorio",
}
export const MEDIDA_MAX_MM = 20_000 // un tablero grande de taller cabe de sobra; arriba de esto es un dedazo

const redondear = (v: number) => Math.round(v * 100) / 100

/** Valida un dato del proyecto. Regresa el valor listo para guardar, o undefined si no sirve. */
export function normalizarCampo<K extends keyof ProyectoCam>(campo: K, valor: unknown): ProyectoCam[K] | undefined {
  let r: unknown
  switch (campo) {
    case "espesor": {
      const n = Number(valor)
      if (Number.isFinite(n) && n > 0 && n <= 200) r = redondear(n)
      break
    }
    case "ancho":
    case "alto": {
      const n = Number(valor)
      if (Number.isFinite(n) && n > 0 && n <= MEDIDA_MAX_MM) r = redondear(n)
      break
    }
    case "material":
      if (typeof valor === "string" && valor.length > 0 && valor.length < 30) r = valor
      break
    case "unidades":
      if (valor === "mm" || valor === "in") r = valor
      break
    case "tipoTrabajo":
      if (typeof valor === "string" && (TIPOS_TRABAJO as readonly string[]).includes(valor)) r = valor
      break
  }
  return r as ProyectoCam[K] | undefined
}

export const CAMPOS_PROYECTO: readonly (keyof ProyectoCam)[] = ["espesor", "material", "ancho", "alto", "unidades", "tipoTrabajo"]

/** Texto corto con las medidas del material, p. ej. "1220 × 2440 × 18 mm" (siempre en mm). */
export function resumenMedidas(p: ProyectoCam): string {
  const f = (v?: number) => (v === undefined ? "—" : String(v))
  return `${f(p.ancho)} × ${f(p.alto)} × ${f(p.espesor)} mm`
}
