// Desbaste de un relieve 3D: quita el grueso del material por capas con fresa PLANA, dejando un margen para el acabado.
// Cada capa sigue la superficie del relieve (más el margen) sin bajar de ella, así no deja escalones grandes.
// Convención igual a la del barrido de acabado: X/Y desde la esquina de la hoja, Z0 = lo más alto del relieve.
// OJO: es desbaste por capas con trama paralela; NO es desbaste trocoidal de carga constante.
import { simplificar } from "@/lib/relieve/barrido"
import { type Malla, rango } from "@/lib/relieve/relieve"

export type OpcionesDesbaste = {
  /** Diámetro de la fresa plana (mm) */
  diametro: number
  /** Separación entre líneas, en % del diámetro. Por omisión 50. */
  pasoLateralPct?: number
  /** Profundidad de cada capa (mm). Por omisión la mitad del diámetro, hasta 5 mm. */
  pasada?: number
  /** Material que se deja para el acabado (mm). Por omisión 0.4. */
  margen?: number
  avance: number
  /** Avance al bajar (mm/min). Por omisión 30 % del avance. */
  avanceBajada?: number
  rpm: number
  zSegura?: number
  espesor: number
  maxLineas?: number
}

export type ResultadoDesbaste =
  | { ok: true; codigo: string; lineas: number; capas: number; largoCorte: number; minutos: number; alturaMaterial: number; profundidadMax: number; pasoLateral: number; avisos: string[] }
  | { ok: false; motivo: string }

const r3 = (n: number) => Math.round(n * 1000) / 1000
const num = (n: number) => {
  const t = r3(n).toString()
  return t === "-0" ? "0" : t
}

/** Para cada celda: lo más alto que toca el disco de la fresa (relativo a Z0) + margen. Es el piso al que puede bajar la punta de una fresa plana. */
export function pisoFresaPlana(m: Malla, diametro: number, margen: number, max: number): Float32Array {
  const r = diametro / 2
  const rc = Math.max(0, Math.floor(r / m.res))
  const r2 = r * r
  const out = new Float32Array(m.nx * m.ny)
  for (let j = 0; j < m.ny; j++)
    for (let i = 0; i < m.nx; i++) {
      let h = -Infinity
      for (let dj = -rc; dj <= rc; dj++) {
        const jj = j + dj
        if (jj < 0 || jj >= m.ny) continue
        for (let di = -rc; di <= rc; di++) {
          const ii = i + di
          if (ii < 0 || ii >= m.nx) continue
          if ((di * di + dj * dj) * m.res * m.res > r2) continue
          const v = m.z[jj * m.nx + ii]
          if (v > h) h = v
        }
      }
      out[j * m.nx + i] = h - max + margen
    }
  return out
}

export function generarDesbaste(m: Malla, o: OpcionesDesbaste): ResultadoDesbaste {
  const d = o.diametro
  if (!(d > 0) || d > 50) return { ok: false, motivo: "El diámetro de la fresa debe estar entre 0 y 50 mm." }
  if (!(o.avance > 0) || !(o.rpm > 0)) return { ok: false, motivo: "Falta el avance o las rpm." }
  const { min, max } = rango(m)
  if (max - min < 0.01) return { ok: false, motivo: "El relieve es plano: no hay nada que desbastar." }
  const avisos: string[] = []
  const margen = Math.max(0, o.margen ?? 0.4)
  const pasada = Math.max(0.1, o.pasada ?? Math.min(5, d / 2))
  const paso0 = Math.max(0.2, (d * Math.min(90, Math.max(5, o.pasoLateralPct ?? 50))) / 100)
  const zSeg = Math.max(1, o.zSegura ?? 5)
  const avBaj = Math.max(20, o.avanceBajada ?? Math.round(o.avance * 0.3))
  const maxLineas = o.maxLineas ?? 400_000

  const suelo = pisoFresaPlana(m, d, margen, max)
  let sueloMin = 0
  for (const v of suelo) if (v < sueloMin) sueloMin = v
  if (sueloMin > -0.05) return { ok: false, motivo: "Con este margen no queda nada que desbastar: el relieve casi no baja de Z0." }

  const nLin = Math.max(1, Math.ceil(m.alto / paso0) + 1)
  const paso = nLin > 1 ? m.alto / (nLin - 1) : 0
  const muestreo = m.res
  const nMue = Math.max(2, Math.ceil(m.ancho / muestreo) + 1)
  const tol = 0.02
  const pisoEn = (x: number, y: number) => {
    const i = Math.min(m.nx - 1, Math.max(0, Math.floor(x / m.res)))
    const j = Math.min(m.ny - 1, Math.max(0, Math.floor(y / m.res)))
    return suelo[j * m.nx + i]
  }

  // niveles de capa: -pasada, -2·pasada, ... hasta el punto más hondo (la última capa llega justo al fondo)
  const niveles: number[] = []
  for (let z = -pasada; z > sueloMin + 0.001; z -= pasada) niveles.push(z)
  niveles.push(sueloMin)

  const lineas: string[] = [
    "%",
    "(Relieve 3D - desbaste por capas generado por HETNA CAM Studio. Revisa en el simulador antes de cortar.)",
    `(Fresa plana de ${num(d)} mm. Z0 = parte mas alta del relieve. Deja ${num(margen)} mm para el acabado.)`,
    "G21 G90 G17",
    `M3 S${Math.round(o.rpm)}`,
    `G0 Z${num(zSeg)}`,
  ]
  let largoCorte = 0, minutos = 0, zA = zSeg, xA = 0, yA = 0
  const mover = (x: number, y: number, z: number, f: number) => {
    const l = Math.hypot(x - xA, y - yA, z - zA)
    minutos += l / (f > 0 ? f : 5000)
    if (f > 0) largoCorte += l
    xA = x; yA = y; zA = z
  }
  let capasConCorte = 0

  for (let c = 0; c < niveles.length; c++) {
    const zArriba = c === 0 ? 0 : niveles[c - 1] // lo que ya se quitó arriba
    const zCapa = niveles[c]
    let hubo = false
    for (let k = 0; k < nLin; k++) {
      const y = k * paso
      const invertir = k % 2 === 1
      // muestras donde todavía hay material entre zArriba y la superficie de piso
      const meta: number[] = new Array(nMue)
      const corta: boolean[] = new Array(nMue)
      for (let q = 0; q < nMue; q++) {
        const x = (q / (nMue - 1)) * m.ancho
        const f = pisoEn(x, y)
        corta[q] = f < zArriba - 0.005
        meta[q] = Math.max(zCapa, f)
      }
      // tramos contiguos de corte
      const tramos: [number, number][][] = []
      let q = 0
      while (q < nMue) {
        if (!corta[q]) { q++; continue }
        let q2 = q
        while (q2 + 1 < nMue && corta[q2 + 1]) q2++
        const pts: [number, number][] = []
        for (let t = q; t <= q2; t++) pts.push([(t / (nMue - 1)) * m.ancho, meta[t]])
        tramos.push(simplificar(pts, tol))
        q = q2 + 1
      }
      if (!tramos.length) continue
      hubo = true
      const orden = invertir ? [...tramos].reverse().map((t) => [...t].reverse()) : tramos
      for (const tr of orden) {
        const [x0, z0] = tr[0]
        if (zA < zSeg - 1e-4) { lineas.push(`G0 Z${num(zSeg)}`); mover(xA, yA, zSeg, 0) }
        lineas.push(`G0 X${num(x0)} Y${num(y)}`)
        mover(x0, y, zSeg, 0)
        lineas.push(`G1 Z${num(z0)} F${avBaj}`)
        mover(x0, y, z0, avBaj)
        for (let t = 1; t < tr.length; t++) {
          lineas.push(`G1 X${num(tr[t][0])} Z${num(tr[t][1])} F${o.avance}`)
          mover(tr[t][0], y, tr[t][1], o.avance)
        }
      }
      if (lineas.length > maxLineas) return { ok: false, motivo: `El programa pasa de ${maxLineas.toLocaleString("es-MX")} líneas: sube la separación entre líneas, la profundidad de capa o usa una fresa más grande.` }
    }
    if (hubo) capasConCorte++
  }
  if (!capasConCorte) return { ok: false, motivo: "No hay material que desbastar con estos valores." }
  lineas.push(`G0 Z${num(zSeg)}`, "M5", "G0 X0 Y0", "M30", "%")

  const piso = min < 0 ? -min : 0
  if (d > Math.min(m.ancho, m.alto) / 4) avisos.push("La fresa es grande para esta hoja: el desbaste dejará zonas sin llegar a las esquinas finas.")
  if (pasada > d * 0.75) avisos.push(`La capa de ${num(pasada)} mm es profunda para una fresa de ${num(d)} mm: baja el avance o la profundidad.`)
  avisos.push("Baja en vertical al inicio de cada tramo: usa una fresa que corte al centro. Es desbaste por capas, no trocoidal.")
  return {
    ok: true,
    codigo: lineas.join("\n"),
    lineas: lineas.length,
    capas: capasConCorte,
    largoCorte: r3(largoCorte),
    minutos: r3(minutos * 1.1),
    alturaMaterial: r3(o.espesor + piso + max),
    profundidadMax: r3(-sueloMin),
    pasoLateral: r3(paso),
    avisos,
  }
}
