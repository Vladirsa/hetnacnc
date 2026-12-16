// Cotización ajustable: precio al instante en la página del cliente.
//
// Es una COPIA de calcular() de packages/api/src/lib/cotizacion-ajustable-motor.ts
// sólo para que el cliente vea el precio mientras mueve opciones. El que vale es
// el del servidor: al enviar, recalcula todo con las tarifas del taller. Si
// cambias la fórmula allá, cámbiala aquí.

export type LineaAjustable = {
  item_id: string
  nombre: string
  materiales: { nombre: string; precio: number }[]
  tamanos: { nombre: string; factor: number }[]
  trabajos: { nombre: string; precio: number }[]
  /** Grosor, acabado, color… (dic 2026). `materiales` vacío = aplica con todos. */
  grupos?: Grupo[]
  cantidad: { min: number; max: number }
  escalones: { desde: number; factor: number }[]
  defecto: SeleccionLinea
}
export type Grupo = { nombre: string; opciones: { nombre: string; extra: number }[]; materiales: number[] }
export type SeleccionLinea = { material: number; tamano: number; trabajos: number[]; cantidad: number; grupos?: number[] }
export type Seleccion = { lineas: Record<string, SeleccionLinea>; extras: Record<string, number>; sin_iva?: boolean; nota?: string }
export type Opciones = {
  lineas: LineaAjustable[]
  extras: { id: string; nombre: string; precio: number; max: number }[]
  anticipo_min_pct: number
  iva_opcional?: boolean
  iva_pct?: number
}
export type Base = { fijas: number; descuento_pct: number; descuento_fijo: number; iva_pct: number; envio: number; iva_con_envio: boolean }
export type DatosFactura = { quiere: boolean; rfc: string; razon_social: string; cp: string; regimen: string; uso: string; correo?: string | null }

export type VistaAjustable = {
  version: number
  /** Ya mandó al menos una versión ajustada */
  ajustada?: boolean
  editable: boolean
  opciones: Opciones
  seleccion: Seleccion
  base: Base
  original_total: number | null
  /** La cotización como la mandó el taller, para el "antes y después" */
  original?: {
    items: { id: string; cantidad: number; precio_unitario: number; subtotal: number; descripcion: string | null }[]
    subtotal: number
    iva: number
    total: number
  } | null
  factura: DatosFactura | null
}

const r2 = (n: number) => Math.round(n * 100) / 100

export function factorVolumen(l: LineaAjustable, cantidad: number) {
  let f = 1
  for (const e of l.escalones) if (cantidad >= e.desde) f = e.factor
  return f
}

/** Siguiente escalón de volumen (para decir "desde 100 piezas: −25 %"). */
export function siguienteEscalon(l: LineaAjustable, cantidad: number) {
  return l.escalones.find((e) => e.desde > cantidad) || null
}

export const grupoAplica = (g: Grupo, material: number) => !g.materiales?.length || g.materiales.includes(material)

/** Opciones de grupo que cuentan con el material elegido. */
export function opcionesElegidas(l: LineaAjustable, s: SeleccionLinea) {
  return (l.grupos || [])
    .map((g, i) => ({ g, i, o: g.opciones[(s.grupos || [])[i] ?? 0] }))
    .filter((x) => x.o && grupoAplica(x.g, s.material))
}

export function descripcionLinea(l: LineaAjustable, s: SeleccionLinea) {
  return [
    l.materiales[s.material]?.nombre,
    ...opcionesElegidas(l, s).map((x) => x.o.nombre),
    l.tamanos.length ? l.tamanos[s.tamano]?.nombre : null,
    ...s.trabajos.map((i) => l.trabajos[i]?.nombre),
  ]
    .filter(Boolean)
    .join(" · ")
}

export function precioUnitario(l: LineaAjustable, s: SeleccionLinea) {
  const tam = l.tamanos.length ? l.tamanos[s.tamano]?.factor ?? 1 : 1
  const pieza = Math.max(0, (l.materiales[s.material]?.precio ?? 0) + opcionesElegidas(l, s).reduce((t, x) => t + x.o.extra, 0))
  const base = r2(pieza * tam * factorVolumen(l, s.cantidad))
  return r2(base + s.trabajos.reduce((t, i) => t + (l.trabajos[i]?.precio ?? 0), 0))
}

export function calcular(op: Opciones, s: Seleccion, b: Base) {
  const lineas = op.lineas.map((l) => {
    const sel = s.lineas[l.item_id] || l.defecto
    const precio = precioUnitario(l, sel)
    return { l, sel, precio, subtotal: r2(precio * sel.cantidad) }
  })
  const extras = op.extras
    .filter((e) => s.extras[e.id])
    .map((e) => ({ e, cantidad: s.extras[e.id], subtotal: r2(e.precio * s.extras[e.id]) }))
  const subtotal = r2(b.fijas + lineas.reduce((t, x) => t + x.subtotal, 0) + extras.reduce((t, x) => t + x.subtotal, 0))
  const descuento = r2(Math.min(subtotal, (subtotal * b.descuento_pct) / 100 + b.descuento_fijo))
  const ivaPct = op.iva_opcional && s.sin_iva ? 0 : op.iva_pct ?? b.iva_pct
  const iva = r2(((subtotal - descuento + (b.iva_con_envio ? b.envio : 0)) * ivaPct) / 100)
  const total = r2(subtotal - descuento + iva + b.envio)
  return { lineas, extras, subtotal, descuento, iva, iva_pct: ivaPct, total }
}

export const anticipoMinimo = (total: number, pct: number) => Math.ceil(total * pct) / 100

export const RFC_VALIDO = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/

export const REGIMENES: [string, string][] = [
  ["601", "601 General de Ley Personas Morales"],
  ["603", "603 Personas Morales con Fines no Lucrativos"],
  ["605", "605 Sueldos y Salarios"],
  ["606", "606 Arrendamiento"],
  ["612", "612 Actividades Empresariales y Profesionales"],
  ["616", "616 Sin obligaciones fiscales"],
  ["621", "621 Incorporación Fiscal"],
  ["625", "625 Plataformas Tecnológicas"],
  ["626", "626 Régimen Simplificado de Confianza (RESICO)"],
]

export const USOS_CFDI: [string, string][] = [
  ["G03", "G03 Gastos en general"],
  ["G01", "G01 Adquisición de mercancías"],
  ["I08", "I08 Otra maquinaria y equipo"],
  ["I04", "I04 Equipo de cómputo y accesorios"],
  ["S01", "S01 Sin efectos fiscales"],
]
