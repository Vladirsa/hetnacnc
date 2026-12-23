// «Pedir que me lo fabriquen» desde un plano: abre /cotizar con el mueble, sus
// medidas, el material, el estimado y la lista de corte ya puestos. Antes abría
// el cotizador vacío y el cliente tenía que volver a explicar qué quería.
import { listaCorte, medidasGenerales } from "./calculo"
import { MATERIALES_PLANO, type Plano } from "./modelos"
import { IVA, type CotizacionPlano } from "./precio"

/** Un poco menos que el tope de ?nota= en /cotizar (1500). */
const MAX_NOTA = 1400

/** Lo que lee el taller. Sin https:// porque a los talleres se les ocultan las ligas externas. */
export function notaPlano(pl: Plano, cot: Pick<CotizacionPlano, "piezas" | "hojas"> | null, op: { ranurado?: boolean; consulta?: string } = {}): string {
  const m = medidasGenerales(pl)
  const { filas } = listaCorte(pl)
  const cabeza =
    `Quiero que me fabriquen el plano «${pl.nombre}» de HETNA${pl.juego ? ` (juego de ${pl.juego.cantidad} ${pl.juego.nombre})` : ""}: ` +
    `kit de piezas cortadas en router CNC y lijadas. Medidas del mueble: ${m.ancho} × ${m.fondo} × ${m.alto} mm.` +
    (cot ? ` ${cot.piezas} piezas en ${cot.hojas} ${cot.hojas === 1 ? "hoja" : "hojas"} de 2440 × 1220 mm.` : "") +
    ` Uniones: ${op.ranurado ? "con ranuras" : "a tope con tornillo"}.` +
    ` Plano completo y DXF: hetnacnc.com/mx/planos/${pl.slug}${op.consulta ? `?${op.consulta}` : ""}`
  const renglones = filas.map((f) => `${f.letra}. ${f.nombre}: ${f.cantidad} de ${f.largo} × ${f.ancho} × ${f.grosor}`)
  let nota = `${cabeza}\nLista de corte (mm):`
  for (const [i, r] of renglones.entries()) {
    const faltan = renglones.length - i
    const fin = `\n… y ${faltan} más en el plano.`
    if (nota.length + r.length + 1 + (faltan > 1 ? fin.length : 0) > MAX_NOTA) return nota + fin
    nota += `\n${r}`
  }
  return nota
}

/** Ruta de /cotizar (sin idioma) con el plano ya cargado. */
export function rutaCotizarPlano(pl: Plano, cot: CotizacionPlano | null, op: { ranurado?: boolean; consulta?: string } = {}): string {
  const m = medidasGenerales(pl)
  const materiales = [...new Set(listaCorte(pl).filas.map((f) => MATERIALES_PLANO[f.material].nombre))]
  const q = new URLSearchParams({
    desde: "plano",
    pieza: pl.nombre,
    medidas: `${m.ancho} × ${m.fondo} × ${m.alto} mm`,
    material: materiales.join(", ").slice(0, 80),
    proceso: "Corte CNC",
    cantidad: "1 juego de piezas",
    nota: notaPlano(pl, cot, op),
    muebles: String(pl.juego?.cantidad ?? 1),
  })
  if (pl.herrajes.length) q.set("herrajes", "1")
  if (cot) {
    // /cotizar recibe el estimado sin IVA y lo muestra con IVA
    q.set("est_min", (cot.min / (1 + IVA)).toFixed(2))
    q.set("est_max", (cot.max / (1 + IVA)).toFixed(2))
  }
  return `/cotizar?${q.toString()}`
}
