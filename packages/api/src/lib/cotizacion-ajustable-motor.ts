// Cotización ajustable · motor de precios (sin base de datos, se prueba solo).
//
// El taller decide qué puede mover el cliente en cada partida: material
// (precio por pieza en el tamaño base), tamaño (factor sobre ese precio),
// trabajos extra (grabado, tallado… precio por pieza), cantidad (mínimo,
// máximo y escalones de volumen) y productos de su catálogo que se pueden
// sumar. El cliente sólo manda índices y cantidades: el precio siempre se
// calcula aquí, con las tarifas del taller.
//
// Dic 2026 (pedido de Vlado): además, GRUPOS de opciones por partida — grosor
// (MDF, triplay, melamina en mm; lámina por calibre), acabado, color… El cliente
// elige UNA opción de cada grupo y cada opción suma (o resta) a la pieza. Un grupo
// puede aplicar sólo a ciertos materiales (el grosor sólo con MDF, el calibre sólo
// con lámina). También: factura con IVA o sin factura (si el taller lo permite)
// y una nota del cliente para el taller.
//
// La página del cliente (apps/storefront/src/lib/hetna/cotizacion-ajustable.ts)
// tiene una copia de calcular() sólo para mostrar el precio al instante; el que
// vale es este. Si cambias la fórmula, cambia las dos.

export type OpcionMaterial = { nombre: string; precio: number }
export type OpcionTamano = { nombre: string; factor: number }
export type OpcionTrabajo = { nombre: string; precio: number }
export type Escalon = { desde: number; factor: number }
/** Una opción de un grupo: lo que suma (o resta, si es negativo) al precio por pieza. */
export type OpcionGrupo = { nombre: string; extra: number }
/** Grupo de opciones (Grosor, Acabado, Color…). `materiales`: índices de los
 *  materiales con los que aplica; vacío = con todos. */
export type Grupo = { nombre: string; opciones: OpcionGrupo[]; materiales: number[] }

export type LineaAjustable = {
  item_id: string
  nombre: string
  materiales: OpcionMaterial[]
  tamanos: OpcionTamano[]
  trabajos: OpcionTrabajo[]
  /** Grupos de opciones; las cotizaciones de antes no los traen. */
  grupos?: Grupo[]
  cantidad: { min: number; max: number }
  escalones: Escalon[]
  defecto: { material: number; tamano: number; trabajos: number[]; cantidad: number; grupos?: number[] }
}

export type ExtraCatalogo = { id: string; nombre: string; precio: number; max: number }

export type Opciones = {
  lineas: LineaAjustable[]
  extras: ExtraCatalogo[]
  anticipo_min_pct: number
  /** El cliente puede elegir "sin factura (sin IVA)". */
  iva_opcional?: boolean
  /** IVA de la cotización cuando el taller la hizo ajustable (para poder volver a él). */
  iva_pct?: number
}

export type SeleccionLinea = { material: number; tamano: number; trabajos: number[]; cantidad: number; grupos?: number[] }
export type Seleccion = {
  lineas: Record<string, SeleccionLinea>
  extras: Record<string, number>
  /** Eligió "sin factura": no se cobra IVA (sólo si op.iva_opcional) */
  sin_iva?: boolean
  /** Nota del cliente para el taller */
  nota?: string
}

/** Datos de la cotización que no cambian con el ajuste. */
export type Base = {
  fijas: number // suma de las partidas que el taller no marcó como ajustables
  descuento_pct: number
  descuento_fijo: number
  iva_pct: number
  envio: number
  iva_con_envio: boolean // el taller cobra IVA también sobre el envío
}

export class ErrorAjuste extends Error {}

const r2 = (n: number) => Math.round(n * 100) / 100
const texto = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max)
const entero = (v: unknown) => (Number.isInteger(Number(v)) ? Number(v) : NaN)
const positivo = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? r2(n) : NaN
}

// ── Lo que manda el taller ─────────────────────────────────────────────
/** Revisa y limpia las opciones que manda el taller. `itemsValidos` son los id
 *  de las partidas de ESA cotización: no se puede ajustar una partida ajena. */
export function validarOpciones(o: any, itemsValidos: Set<string>): Opciones {
  if (!o || typeof o !== "object") throw new ErrorAjuste("Faltan las opciones.")
  const lineasIn = Array.isArray(o.lineas) ? o.lineas : []
  const extrasIn = Array.isArray(o.extras) ? o.extras : []
  if (!lineasIn.length && !extrasIn.length) throw new ErrorAjuste("Marca al menos una partida ajustable o un producto extra.")
  if (lineasIn.length > 50 || extrasIn.length > 30) throw new ErrorAjuste("Demasiadas opciones.")

  const vistas = new Set<string>()
  const lineas: LineaAjustable[] = lineasIn.map((l: any, i: number) => {
    const id = texto(l?.item_id, 64)
    const nombre = texto(l?.nombre, 120) || `Partida ${i + 1}`
    if (!itemsValidos.has(id)) throw new ErrorAjuste(`"${nombre}" no es una partida de esta cotización.`)
    if (vistas.has(id)) throw new ErrorAjuste(`"${nombre}" está repetida.`)
    vistas.add(id)
    const lista = <T>(v: any, max: number, f: (x: any) => T, campo: string): T[] => {
      const arr = Array.isArray(v) ? v : []
      if (arr.length > max) throw new ErrorAjuste(`"${nombre}": máximo ${max} opciones de ${campo}.`)
      return arr.map(f)
    }
    const materiales = lista(l.materiales, 10, (m) => {
      const precio = positivo(m?.precio)
      if (!texto(m?.nombre, 60) || !(precio > 0)) throw new ErrorAjuste(`"${nombre}": cada material necesita nombre y precio.`)
      return { nombre: texto(m.nombre, 60), precio }
    }, "material")
    if (!materiales.length) throw new ErrorAjuste(`"${nombre}": pon al menos un material con su precio.`)
    const tamanos = lista(l.tamanos, 10, (t) => {
      const factor = Number(t?.factor)
      if (!texto(t?.nombre, 60) || !(factor > 0 && factor <= 100)) throw new ErrorAjuste(`"${nombre}": cada tamaño necesita nombre y factor.`)
      return { nombre: texto(t.nombre, 60), factor: Math.round(factor * 1000) / 1000 }
    }, "tamaño")
    const trabajos = lista(l.trabajos, 10, (t) => {
      const precio = positivo(t?.precio)
      if (!texto(t?.nombre, 60) || !(precio >= 0)) throw new ErrorAjuste(`"${nombre}": cada trabajo necesita nombre y precio.`)
      return { nombre: texto(t.nombre, 60), precio }
    }, "trabajo")
    const gruposIn = Array.isArray(l.grupos) ? l.grupos : []
    if (gruposIn.length > 6) throw new ErrorAjuste(`"${nombre}": máximo 6 grupos de opciones.`)
    const grupos: Grupo[] = gruposIn.map((g: any) => {
      const gnombre = texto(g?.nombre, 40)
      if (!gnombre) throw new ErrorAjuste(`"${nombre}": cada grupo de opciones necesita nombre (Grosor, Acabado…).`)
      const opciones = lista(g?.opciones, 30, (x) => {
        const extra = Number(x?.extra ?? 0)
        if (!texto(x?.nombre, 60) || !Number.isFinite(extra) || extra < -1_000_000 || extra > 1_000_000)
          throw new ErrorAjuste(`"${nombre}" · ${gnombre}: cada opción necesita nombre y lo que suma al precio.`)
        return { nombre: texto(x.nombre, 60), extra: r2(extra) }
      }, gnombre.toLowerCase())
      if (!opciones.length) throw new ErrorAjuste(`"${nombre}" · ${gnombre}: pon al menos una opción.`)
      const mats = (Array.isArray(g?.materiales) ? g.materiales : []).map(entero)
      if (mats.some((m: number) => !(m >= 0 && m < materiales.length)))
        throw new ErrorAjuste(`"${nombre}" · ${gnombre}: revisa con qué materiales aplica.`)
      return { nombre: gnombre, opciones, materiales: [...new Set<number>(mats)].sort((a, b) => a - b) }
    })
    const min = entero(l?.cantidad?.min ?? 1)
    const max = entero(l?.cantidad?.max ?? 10000)
    if (!(min >= 1 && max >= min && max <= 1_000_000)) throw new ErrorAjuste(`"${nombre}": revisa la cantidad mínima y máxima.`)
    const escalones = lista(l.escalones, 10, (e) => {
      const desde = entero(e?.desde)
      const factor = Number(e?.factor)
      if (!(desde >= 2 && factor > 0 && factor <= 1)) throw new ErrorAjuste(`"${nombre}": cada escalón necesita desde cuántas piezas y un factor entre 0 y 1.`)
      return { desde, factor: Math.round(factor * 1000) / 1000 }
    }, "escalón").sort((a, b) => a.desde - b.desde)
    const d = l.defecto || {}
    const defecto = {
      material: entero(d.material ?? 0),
      tamano: entero(d.tamano ?? 0),
      trabajos: (Array.isArray(d.trabajos) ? d.trabajos : []).map(entero),
      cantidad: entero(d.cantidad ?? min),
      grupos: grupos.map((_, i) => entero(Array.isArray(d.grupos) ? d.grupos[i] ?? 0 : 0)),
    }
    const linea = { item_id: id, nombre, materiales, tamanos, trabajos, grupos, cantidad: { min, max }, escalones, defecto }
    revisarSeleccionLinea(linea, defecto) // el punto de partida también debe ser válido
    return linea
  })

  const idsExtra = new Set<string>()
  const extras: ExtraCatalogo[] = extrasIn.map((e: any) => {
    const id = texto(e?.id, 40)
    const nombre = texto(e?.nombre, 120)
    const precio = positivo(e?.precio)
    const max = entero(e?.max ?? 100)
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || idsExtra.has(id)) throw new ErrorAjuste("Cada producto extra necesita un id único.")
    if (!nombre || !(precio > 0) || !(max >= 1 && max <= 100_000)) throw new ErrorAjuste(`Revisa el producto extra "${nombre || id}".`)
    idsExtra.add(id)
    return { id, nombre, precio, max }
  })

  const pct = Number(o.anticipo_min_pct ?? 50)
  if (!(pct >= 0 && pct <= 100)) throw new ErrorAjuste("El anticipo mínimo debe ir de 0 a 100 %.")
  return { lineas, extras, anticipo_min_pct: Math.round(pct * 100) / 100, iva_opcional: Boolean(o.iva_opcional) }
}

const gruposDe = (l: LineaAjustable) => l.grupos || []

/** El grupo aplica con el material elegido (el grosor sólo con MDF, por ejemplo). */
export const grupoAplica = (g: Grupo, material: number) => !g.materiales?.length || g.materiales.includes(material)

function revisarSeleccionLinea(l: LineaAjustable, s: SeleccionLinea) {
  const ok =
    Number.isInteger(s.material) && s.material >= 0 && s.material < l.materiales.length &&
    Number.isInteger(s.tamano) && (l.tamanos.length ? s.tamano >= 0 && s.tamano < l.tamanos.length : s.tamano === 0) &&
    Array.isArray(s.trabajos) && s.trabajos.length <= l.trabajos.length &&
    new Set(s.trabajos).size === s.trabajos.length &&
    s.trabajos.every((t) => Number.isInteger(t) && t >= 0 && t < l.trabajos.length) &&
    Number.isInteger(s.cantidad) && s.cantidad >= l.cantidad.min && s.cantidad <= l.cantidad.max &&
    gruposDe(l).every((g, i) => {
      const x = (s.grupos || [])[i] ?? 0
      return Number.isInteger(x) && x >= 0 && x < g.opciones.length
    })
  if (!ok) throw new ErrorAjuste(`"${l.nombre}": esa combinación no está disponible.`)
}

// ── Lo que manda el cliente ────────────────────────────────────────────
/** Limpia la selección del cliente: sólo índices y cantidades dentro de lo que permitió el taller. */
export function validarSeleccion(op: Opciones, s: any): Seleccion {
  const lineas: Record<string, SeleccionLinea> = {}
  for (const l of op.lineas) {
    const x = s?.lineas?.[l.item_id] ?? l.defecto
    const sel = {
      material: entero(x?.material),
      tamano: entero(x?.tamano ?? 0),
      trabajos: (Array.isArray(x?.trabajos) ? x.trabajos : []).map(entero).sort((a: number, b: number) => a - b),
      cantidad: entero(x?.cantidad),
      grupos: gruposDe(l).map((_, i) => entero(Array.isArray(x?.grupos) ? x.grupos[i] ?? 0 : 0)),
    }
    revisarSeleccionLinea(l, sel)
    lineas[l.item_id] = sel
  }
  const extras: Record<string, number> = {}
  for (const [id, q] of Object.entries(s?.extras || {})) {
    const e = op.extras.find((x) => x.id === id)
    const n = entero(q)
    if (!e) throw new ErrorAjuste("Ese producto ya no está en el catálogo del taller.")
    if (!(n >= 0 && n <= e.max)) throw new ErrorAjuste(`"${e.nombre}": máximo ${e.max} piezas.`)
    if (n > 0) extras[id] = n
  }
  const out: Seleccion = { lineas, extras }
  if (s?.sin_iva) {
    if (!op.iva_opcional) throw new ErrorAjuste("Esta cotización va con IVA.")
    out.sin_iva = true
  }
  const nota = String(s?.nota ?? "").replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim().slice(0, 500)
  if (nota) out.nota = nota
  return out
}

export const seleccionPorDefecto = (op: Opciones): Seleccion => ({
  lineas: Object.fromEntries(
    op.lineas.map((l) => [l.item_id, { ...l.defecto, trabajos: [...l.defecto.trabajos].sort((a, b) => a - b), grupos: gruposDe(l).map((_, i) => l.defecto.grupos?.[i] ?? 0) }])
  ),
  extras: {},
})

export function factorVolumen(l: LineaAjustable, cantidad: number) {
  let f = 1
  for (const e of l.escalones) if (cantidad >= e.desde) f = e.factor
  return f
}

/** Opciones de grupo que cuentan con el material elegido. */
export function opcionesElegidas(l: LineaAjustable, s: SeleccionLinea) {
  return gruposDe(l)
    .map((g, i) => ({ g, o: g.opciones[(s.grupos || [])[i] ?? 0] }))
    .filter((x) => x.o && grupoAplica(x.g, s.material))
}

/** Material + grupos (grosor, acabado…), por tamaño y volumen; luego los trabajos extra. */
export function precioUnitario(l: LineaAjustable, s: SeleccionLinea) {
  const tam = l.tamanos.length ? l.tamanos[s.tamano].factor : 1
  const pieza = Math.max(0, l.materiales[s.material].precio + opcionesElegidas(l, s).reduce((t, x) => t + x.o.extra, 0))
  const base = r2(pieza * tam * factorVolumen(l, s.cantidad))
  return r2(base + s.trabajos.reduce((t, i) => t + l.trabajos[i].precio, 0))
}

export function descripcionLinea(l: LineaAjustable, s: SeleccionLinea) {
  return [
    l.materiales[s.material].nombre,
    ...opcionesElegidas(l, s).map((x) => x.o.nombre),
    l.tamanos.length ? l.tamanos[s.tamano].nombre : null,
    ...s.trabajos.map((i) => l.trabajos[i].nombre),
  ]
    .filter(Boolean)
    .join(" · ")
}

/** IVA que se cobra: 0 si eligió sin factura; si no, el de la cotización cuando se hizo ajustable. */
export const ivaPctDe = (op: Opciones, s: Seleccion, b: Base) => (op.iva_opcional && s.sin_iva ? 0 : op.iva_pct ?? b.iva_pct)

export type Partida = { item_id?: string; extra_id?: string; nombre: string; descripcion: string; cantidad: number; precio: number; subtotal: number }

/** Totales con la misma fórmula de la cotización: descuento sobre el subtotal, IVA sobre lo que queda, más envío. */
export function calcular(op: Opciones, s: Seleccion, b: Base) {
  const partidas: Partida[] = []
  for (const l of op.lineas) {
    const sel = s.lineas[l.item_id]
    const precio = precioUnitario(l, sel)
    partidas.push({ item_id: l.item_id, nombre: l.nombre, descripcion: descripcionLinea(l, sel), cantidad: sel.cantidad, precio, subtotal: r2(precio * sel.cantidad) })
  }
  for (const e of op.extras) {
    const q = s.extras[e.id]
    if (q) partidas.push({ extra_id: e.id, nombre: e.nombre, descripcion: "Agregado por el cliente", cantidad: q, precio: e.precio, subtotal: r2(e.precio * q) })
  }
  const subtotal = r2(b.fijas + partidas.reduce((t, p) => t + p.subtotal, 0))
  const descuento = r2(Math.min(subtotal, (subtotal * b.descuento_pct) / 100 + b.descuento_fijo))
  const ivaPct = ivaPctDe(op, s, b)
  const iva = r2(((subtotal - descuento + (b.iva_con_envio ? b.envio : 0)) * ivaPct) / 100)
  const total = r2(subtotal - descuento + iva + b.envio)
  return { partidas, subtotal, descuento, iva, iva_pct: ivaPct, total }
}

/** Anticipo que elige el cliente: entre el mínimo del taller y el total. */
export function anticipoElegido(total: number, minPct: number, pedido: unknown) {
  const minimo = Math.ceil(total * minPct) / 100
  const n = pedido == null || pedido === "" ? minimo : Number(pedido)
  if (!Number.isFinite(n)) throw new ErrorAjuste("Revisa el anticipo.")
  const monto = r2(Math.min(total, n))
  if (monto + 0.005 < minimo) throw new ErrorAjuste(`El anticipo mínimo es de ${minimo.toFixed(2)}.`)
  return { monto, minimo }
}

// ── Factura ────────────────────────────────────────────────────────────
const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/
const USOS = new Set(["G01", "G03", "I04", "I08", "S01", "D10", "P01", "CP01"])
const REGIMENES = new Set(["601", "603", "605", "606", "607", "608", "610", "611", "612", "614", "615", "616", "620", "621", "622", "623", "624", "625", "626"])

export type DatosFactura = { rfc: string; razon_social: string; cp: string; regimen: string; uso: string; correo: string | null }

/** null = no quiere factura. Las reglas son las del CFDI 4.0 (lib/cotizador-cfdi.ts). */
export function validarFactura(f: any): DatosFactura | null {
  if (!f || !f.quiere) return null
  const rfc = texto(f.rfc, 13).toUpperCase().replace(/\s/g, "")
  const razon = texto(f.razon_social, 254).toUpperCase()
  const cp = texto(f.cp, 5)
  const regimen = texto(f.regimen, 3)
  const uso = texto(f.uso, 4).toUpperCase()
  const correo = texto(f.correo, 160).toLowerCase() || null
  if (!RFC.test(rfc)) throw new ErrorAjuste("Revisa el RFC: 12 o 13 letras y números, como viene en tu constancia.")
  if (!razon) throw new ErrorAjuste("Escribe la razón social como viene en tu constancia.")
  if (!/^\d{5}$/.test(cp)) throw new ErrorAjuste("El código postal fiscal lleva 5 números.")
  if (!REGIMENES.has(regimen)) throw new ErrorAjuste("Elige tu régimen fiscal.")
  if (!USOS.has(uso)) throw new ErrorAjuste("Elige el uso del CFDI.")
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new ErrorAjuste("Revisa el correo para la factura.")
  return { rfc, razon_social: razon, cp, regimen, uso, correo }
}

// ── Lo que cambió (para el aviso al taller) ────────────────────────────
export function cambios(op: Opciones, antes: Seleccion, ahora: Seleccion): string[] {
  const out: string[] = []
  for (const l of op.lineas) {
    const a = antes.lineas[l.item_id]
    const b = ahora.lineas[l.item_id]
    if (!a || !b) continue
    if (a.material !== b.material) out.push(`${l.nombre}: material ${l.materiales[a.material].nombre} → ${l.materiales[b.material].nombre}`)
    if (l.tamanos.length && a.tamano !== b.tamano) out.push(`${l.nombre}: tamaño ${l.tamanos[a.tamano].nombre} → ${l.tamanos[b.tamano].nombre}`)
    gruposDe(l).forEach((g, i) => {
      const x = g.opciones[(a.grupos || [])[i] ?? 0]
      const y = g.opciones[(b.grupos || [])[i] ?? 0]
      const antesAplica = grupoAplica(g, a.material)
      const ahoraAplica = grupoAplica(g, b.material)
      if (ahoraAplica && (!antesAplica || x !== y)) out.push(`${l.nombre}: ${g.nombre.toLowerCase()} ${antesAplica && x ? `${x.nombre} → ` : ""}${y?.nombre}`)
    })
    if (a.cantidad !== b.cantidad) out.push(`${l.nombre}: cantidad ${a.cantidad} → ${b.cantidad}`)
    l.trabajos.forEach((t, i) => {
      const x = a.trabajos.includes(i)
      const y = b.trabajos.includes(i)
      if (x !== y) out.push(`${l.nombre}: ${y ? "agregó" : "quitó"} ${t.nombre.toLowerCase()}`)
    })
  }
  for (const e of op.extras) {
    const x = antes.extras[e.id] || 0
    const y = ahora.extras[e.id] || 0
    if (x !== y) out.push(y ? `${e.nombre}: ${x ? `${x} → ` : "agregó "}${y}` : `${e.nombre}: lo quitó`)
  }
  if (Boolean(antes.sin_iva) !== Boolean(ahora.sin_iva)) out.push(ahora.sin_iva ? "sin factura (sin IVA)" : "con factura (con IVA)")
  return out
}
