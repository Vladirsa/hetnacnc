// Calculadora CNC profesional de HETNA: tipos y utilidades comunes.
// Cada proceso (router, láser CO₂, fibra, UV, plasma, impresión 3D) vive en su
// archivo y exporta una o varias `Calculadora`: campos del formulario + la
// función que calcula. La página /calculadora-cnc arma la interfaz a partir de
// esa descripción.
//
// Todos los números de las tablas son PUNTOS DE PARTIDA sacados de rangos
// típicos de fabricantes (fresas, tubos, fuentes, antorchas). Siempre se
// confirman con una prueba en un retazo.

export type Opcion = { v: string; t: string; grupo?: string }
export type Campo = {
  k: string
  etiqueta: string
  tipo: "numero" | "opcion" | "texto"
  unidad?: string
  opciones?: Opcion[]
  req?: boolean
  ayuda?: string
  min?: number
  max?: number
  paso?: number
  // valor inicial
  inicial?: string | number
  // sólo se muestra si otro campo tiene cierto valor
  si?: { k: string; v: string | string[] }
  // agrupa campos en una tarjeta ("Máquina", "Herramienta", "Material"…)
  seccion?: string
  // es parte del perfil de máquina (se guarda con "Mi máquina")
  maquina?: boolean
  // se pide también en "modo fácil" (taller nuevo): lo mínimo para dar un resultado
  basico?: boolean
  // explicación en palabras sencillas ("¿Qué es esto?") para quien empieza
  explica?: string
}
// Medidor: dónde cae un valor respecto a su rango sano (okMin–okMax) dentro de una escala.
export type Medidor = { valor: number; escalaMin: number; escalaMax: number; okMin: number; okMax: number }
export type Fila = { etiqueta: string; valor: string; nota?: string; destacado?: boolean; medidor?: Medidor }
export type Bloque = { titulo: string; filas: Fila[] }
// Recomendación de herramienta o ajuste (la fresa correcta, el amperaje correcto) con su porqué.
// `campos` es lo que se aplica con un toque; `tienda` es qué buscar en la tienda HETNA.
export type Recomendacion = {
  titulo: string
  nombre: string
  porque: string
  campos?: Record<string, string | number>
  aplicada: boolean
  boton?: string
  tienda?: { texto: string; query: string }
}
export type Resultado = {
  titulo: string
  bloques: Bloque[]
  avisos: string[] // cosas que pueden salir mal
  consejos: string[] // buenas prácticas para este caso
  faltan: string[]
  supuestos: string[]
  datos: Record<string, number | string>
  // 0–100: qué tan confiable es la recomendación con los datos dados
  confianza: number
  // Ronda 9: un solo veredicto claro cuando el único "fuera de rango" es por el tope de la máquina
  veredicto?: string
  // Ronda 9: ajuste que se aplica con un toque (ej. fresa de 1 filo)
  sugerencia?: { texto: string; campos: Record<string, string | number> }
  // Ronda 11: color del veredicto único (verde, ámbar o rojo); manda sobre la confianza
  estado?: "ok" | "atencion" | "mal"
  // Qué herramienta o ajuste conviene para este trabajo (fresa, amperaje…)
  recomendacion?: Recomendacion
}
export type Entrada = Record<string, unknown>
export type Calculadora = {
  id: string
  nombre: string
  proceso: string
  resumen: string
  campos: Campo[]
  calcular: (e: Entrada) => Resultado
  // Modo fácil: valores que la calculadora elige sola (ej. la fresa recomendada)
  // para los campos que el taller nuevo todavía no sabe llenar.
  auto?: (e: Entrada) => Record<string, string | number>
}
export type Preset = { id: string; nombre: string; detalle?: string; valores: Record<string, string | number> }

// ---------- utilidades ----------
export const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === "") return undefined
  const n = typeof v === "number" ? v : leerNumero(String(v))
  return Number.isFinite(n) ? n : undefined
}

/**
 * Lee un número escrito a mano: "1,5" → 1.5, "1,250" → 1250, "1,250.5" → 1250.5,
 * "1.250,5" → 1250.5, "1,250,5" → 1250.5. Antes sólo cambiaba la primera coma
 * por punto y "1,250,5" daba un número absurdo o vacío.
 */
export function leerNumero(texto: string): number {
  const t = texto.trim().replace(/[\s$]/g, "")
  if (!t) return NaN
  const ultimo = Math.max(t.lastIndexOf(","), t.lastIndexOf("."))
  if (ultimo < 0) return Number(t)
  const despues = t.slice(ultimo + 1)
  const separadores = (t.match(/[.,]/g) || []).length
  // Un solo separador seguido de exactamente 3 dígitos ("1,250"): son miles; si no, es el decimal
  const esMiles = separadores === 1 ? /^\d{3}$/.test(despues) && t[ultimo] === "," : /^\d{3}$/.test(despues) && new Set(t.match(/[.,]/g)).size === 1
  if (esMiles) return Number(t.replace(/[.,]/g, ""))
  return Number(t.slice(0, ultimo).replace(/[.,]/g, "") + "." + despues)
}
export const txt = (v: unknown) => (typeof v === "string" ? v.trim() : v === undefined || v === null ? "" : String(v))
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const r = (x: number, d = 0) => {
  const f = Math.pow(10, d)
  return Math.round(x * f) / f
}
export const fmt = (x: number, d = 0) => r(x, d).toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: d })
export const pesos = (x: number) => "$" + x.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const minutos = (m: number) => {
  if (!Number.isFinite(m) || m <= 0) return "0 min"
  if (m < 1) return `${fmt(m * 60)} s`
  if (m < 60) return `${fmt(m, m < 10 ? 1 : 0)} min`
  const h = Math.floor(m / 60)
  return `${h} h ${fmt(m - h * 60)} min`
}
// interpola en una tabla [[x, y...]] ordenada por x; fuera del rango usa el extremo
export const interp = (tabla: number[][], x: number, col = 1, log = false): number => {
  if (x <= tabla[0][0]) return tabla[0][col]
  const u = tabla[tabla.length - 1]
  if (x >= u[0]) return u[col]
  for (let i = 1; i < tabla.length; i++) {
    const a = tabla[i - 1]
    const b = tabla[i]
    if (x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0])
      if (log && a[col] > 0 && b[col] > 0) return Math.exp(Math.log(a[col]) + t * (Math.log(b[col]) - Math.log(a[col])))
      return a[col] + t * (b[col] - a[col])
    }
  }
  return u[col]
}
// la clave numérica más cercana de un diccionario
export const masCercana = (claves: string[], x: number) => {
  const ns = claves.map(Number)
  return String(ns.reduce((m, c) => (Math.abs(c - x) < Math.abs(m - x) ? c : m), ns[0]))
}
export const nuevo = (titulo: string): Resultado => ({ titulo, bloques: [], avisos: [], consejos: [], faltan: [], supuestos: [], datos: {}, confianza: 100 })
export const bloque = (R: Resultado, titulo: string) => {
  const b: Bloque = { titulo, filas: [] }
  R.bloques.push(b)
  return b
}
export const opciones = (o: Record<string, { nombre: string; grupo?: string }>): Opcion[] =>
  Object.entries(o).map(([v, x]) => ({ v, t: x.nombre, grupo: x.grupo }))


// ── Ajustes con los datos del propio taller ─────────────────────────────────
// Dos perillas que cada taller puede mover en "Mi máquina" y que sólo cambian SU pantalla:
//   · factor_tiempo: tu tiempo real con cronómetro ÷ el tiempo de la calculadora (1.2 = tarda 20 % más).
//   · factor_velocidad: qué tanto de la velocidad de corte de las tablas aguanta tu máquina (0.9 = 10 % más lenta).
export const CAMPOS_AJUSTE: Campo[] = [
  {
    k: "factor_tiempo", etiqueta: "Ajuste del tiempo con tus cortes reales", tipo: "numero", unidad: "×", min: 0.3, max: 3, paso: 0.01,
    seccion: "Ajustes con tus datos", maquina: true,
    ayuda: "Opcional. Divide lo que midiste con cronómetro entre lo que dio la calculadora (12 min ÷ 10 min = 1.2). Vacío o 1 = sin ajuste.",
    explica: "La calculadora estima el tiempo con modelos generales. Si cronometras un corte real y lo comparas, este número hace que las estimaciones se parezcan a tu máquina.",
  },
  {
    k: "factor_velocidad", etiqueta: "Ajuste de la velocidad de corte", tipo: "numero", unidad: "×", min: 0.3, max: 2, paso: 0.01,
    seccion: "Ajustes con tus datos", maquina: true,
    ayuda: "Opcional. 0.9 = tu máquina corta un 10 % más lento que las tablas; 1.1 = un 10 % más rápido. Vacío o 1 = sin ajuste.",
    explica: "Las tablas son puntos de partida. Si tu máquina, tu tubo o tu material aguantan más o menos velocidad, ajústala aquí y todo lo demás (tiempo, calor aportado) se recalcula.",
  },
]
export const factorTiempo = (e: Record<string, unknown>) => clamp(num(e.factor_tiempo) ?? 1, 0.3, 3)
export const factorVelocidad = (e: Record<string, unknown>) => clamp(num(e.factor_velocidad) ?? 1, 0.3, 2)

/** Agrega los campos de ajuste a una calculadora y deja constancia en el resultado cuando se usan. */
export function conAjustes(c: Calculadora, opc: { velocidad?: boolean } = {}): Calculadora {
  const conVelocidad = opc.velocidad !== false
  return {
    ...c,
    campos: [...c.campos, ...CAMPOS_AJUSTE.filter((f) => (conVelocidad || f.k !== "factor_velocidad") && !c.campos.some((x) => x.k === f.k))],
    calcular: (e) => {
      const R = c.calcular(e)
      const ft = factorTiempo(e)
      const fv = conVelocidad ? factorVelocidad(e) : 1
      if (R.bloques.length && (ft !== 1 || fv !== 1)) {
        const b: Bloque = { titulo: "Ajustes con tus datos", filas: [] }
        if (ft !== 1) b.filas.push({ etiqueta: "Ajuste del tiempo", valor: `× ${fmt(ft, 2)}`, nota: "los tiempos ya traen tu ajuste" })
        if (fv !== 1) b.filas.push({ etiqueta: "Ajuste de la velocidad de corte", valor: `× ${fmt(fv, 2)}`, nota: "la velocidad ya trae tu ajuste" })
        R.bloques.push(b)
        R.datos = { ...R.datos, ...(ft !== 1 ? { factor_tiempo: ft } : {}), ...(fv !== 1 ? { factor_velocidad: fv } : {}) }
      }
      return R
    },
  }
}
