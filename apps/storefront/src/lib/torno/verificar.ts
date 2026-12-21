/**
 * Verificación del programa del torno: se "corre" el G-code completo sobre el bloque y se compara lo que queda
 * con la pieza diseñada. Es la misma idea que en el laboratorio de 3, 4 y 5 ejes (cortó de más / sobrante /
 * rápidos), para que el torno no salga sin revisión.
 *
 * Modelo: el bloque es un mapa de radios R(largo, ángulo). La fresa siempre apunta al eje de giro (Z = radio,
 * Z0 en el centro), así que en cada punto del programa se baja el mapa bajo su huella.
 *
 * Qué se compara:
 *  - Cortó de más: en ningún punto el material puede quedar por debajo del perfil diseñado (menos la profundidad
 *    de los tallados en su tramo). Tolerancia 0.2 mm.
 *  - Sobrante: cuánto material queda arriba del perfil. Junto a escalones es normal (la fresa no cabe); se da el
 *    percentil 95. No se mide en los tramos con tallados (ahí el material de más es el dibujo mismo).
 *  - Rápidos: un G0 no debe pasar por dentro de material que todavía no se cortó.
 *
 * Todo son números: el texto del programa no sale de aquí.
 */
import { radioEn, longitudTotal } from "./pieza"
import type { EntradaGCode } from "./gcode"

export type VerificacionTorno = {
  revisado: boolean
  /** mm que el programa se mete por debajo de la pieza diseñada (0 = no cortó de más) */
  cortoDeMas: number
  /** dónde pasa lo peor: mm a lo largo y grados */
  cortoDeMasEn: [number, number] | null
  /** material que queda arriba del perfil: percentil 95 y máximo (mm) */
  sobrante95: number
  sobranteMax: number
  /** movimientos rápidos (G0) que entran en material sin cortar, y cuánto (mm) */
  rapidos: number
  rapidoHondo: number
  /** línea del archivo (1 = primera) del primer rápido que choca; 0 si ninguno */
  rapidoLinea: number
  /** si el programa era muy largo se revisó con una rejilla más gruesa */
  motivo?: string
}

const TOL = 0.2
const NO: VerificacionTorno = { revisado: false, cortoDeMas: 0, cortoDeMasEn: null, sobrante95: 0, sobranteMax: 0, rapidos: 0, rapidoHondo: 0, rapidoLinea: 0 }

export function verificarPrograma(gcode: string, e: EntradaGCode, presupuesto = 50_000_000): VerificacionTorno {
  if (!(longitudTotal(e.segmentos) > 0)) return NO
  const lineas = gcode.split("\n")
  // Cuánto gira la pieza en todo el programa decide la rejilla: un programa de muchas vueltas con rejilla fina
  // tardaría varios segundos, y el usuario está esperando el resultado.
  let giro = 0, aAnt = 0
  for (const l of lineas) {
    const k = l.indexOf(" A")
    if (k < 0 || l.charCodeAt(0) === 40) continue
    const v = parseFloat(l.slice(k + 2))
    if (!Number.isFinite(v)) continue
    if (l.startsWith("G92")) aAnt = v
    else { giro += Math.abs(v - aAnt); aAnt = v }
  }
  const rejillas = ([[0.5, 180], [1, 120], [2, 72]] as const).slice(giro > 1_500_000 ? 2 : giro > 250_000 ? 1 : 0)
  // si aun así no alcanza el presupuesto, se pasa a la siguiente, más gruesa (4 y 16 veces más ligera)
  for (const [dx, nt] of rejillas) {
    const v = correr(lineas, e, dx, nt, presupuesto)
    if (v) return dx > 1 && v.revisado ? { ...v, motivo: `Programa muy largo: revisado con una rejilla de ${dx} mm.` } : v
  }
  return { ...NO, motivo: "El programa es demasiado largo para revisarlo completo." }
}

function correr(lineas: string[], e: EntradaGCode, dxPedido: number, nt: number, presupuesto: number): VerificacionTorno | null {
  const largo = longitudTotal(e.segmentos)
  const L = e.ejeLargo === "Y" ? "Y" : "X"
  const R = e.herramienta.toolDiameterMm / 2
  const bola = e.herramienta.tipo === "bola"
  const x0 = -e.maquina.startOffsetMm - R - 1
  const x1 = largo + e.maquina.endOffsetMm + R + 1
  const medio = e.maquina.stockWidthMm / 2
  const rEsq = medio * Math.SQRT2

  let dx = dxPedido
  for (let k = 0; k < 6 && ((x1 - x0) / dx) * nt > 2_400_000; k++) dx *= 1.5
  const nx = Math.ceil((x1 - x0) / dx) + 1
  const dT = (2 * Math.PI) / nt
  const H = new Float32Array(nx * nt)
  // barra cuadrada: en las esquinas llega a la diagonal
  for (let j = 0; j < nt; j++) {
    const th = j * dT
    const r = medio / Math.max(Math.abs(Math.sin(th)), Math.abs(Math.cos(th)))
    for (let i = 0; i < nx; i++) H[j * nx + i] = Math.min(r, rEsq)
  }
  const kx = Math.ceil(R / dx)
  // altura del filo a distancia d del centro de la fresa
  const filo = (d: number) => (bola ? R - Math.sqrt(Math.max(0, R * R - d * d)) : 0)

  let trabajo = 0
  /** Baja el material bajo la fresa con la punta en (x, ángulo th en radianes, radio z). */
  const cortar = (x: number, th: number, z: number) => {
    const ci = Math.round((x - x0) / dx)
    const rr = Math.max(z, 0.5)
    const mt = Math.min(nt >> 1, Math.ceil(Math.asin(Math.min(1, R / rr)) / dT) + 1)
    const cj = Math.round(th / dT)
    for (let b = -mt; b <= mt; b++) {
      const j = (((cj + b) % nt) + nt) % nt
      const dth = (cj + b) * dT - th
      const c = Math.cos(dth)
      if (c <= 0.05) continue
      const s = Math.abs(Math.sin(dth))
      for (let a = -kx; a <= kx; a++) {
        const i = ci + a
        if (i < 0 || i >= nx) continue
        const ddx = x0 + i * dx - x
        if (Math.abs(ddx) > R) continue
        const q = j * nx + i
        const h = H[q]
        // la orilla de la fresa a este ángulo: el punto del rayo a radio r queda a r·sen(dth) del eje de la fresa
        let r = z / c
        for (let n = 0; n < 2; n++) {
          const d = Math.hypot(ddx, r * s)
          if (d > R) { r = Infinity; break }
          r = (z + filo(d)) / c
        }
        if (r >= h) continue
        // la superficie actual debe quedar dentro de la fresa; si queda por fuera de su costado sería un socavado
        if (Math.hypot(ddx, h * s) > R + dx) continue
        H[q] = r
      }
    }
    trabajo += (2 * mt + 1) * (2 * kx + 1)
  }
  /** Hasta qué radio puede bajar la punta sin tocar material (el más alto bajo la fresa, contando su forma). */
  const alturaBajo = (x: number, th: number) => {
    const ci = Math.round((x - x0) / dx)
    const j = (((Math.round(th / dT)) % nt) + nt) % nt
    let m = 0
    for (let a = -kx; a <= kx; a++) {
      const i = ci + a
      if (i < 0 || i >= nx) continue
      const d = Math.abs(x0 + i * dx - x)
      if (d > R - dx * 0.6) continue // sólo el interior: la columna de la orilla puede no haberse cortado
      const h = H[j * nx + i] - filo(d) // con bola, hacia la orilla la fresa va más alta que su punta
      if (h > m) m = h
    }
    return m
  }

  // ---- recorrer el programa ----
  let x = 0, z = rEsq + 100, aProg = 0, off = 0 // ángulo físico = off + aProg (G92 mueve el contador, no la pieza)
  let modo = 1
  let rapidos = 0, rapidoHondo = 0, rapidoLinea = 0
  let cortado = false
  const palabra = /([GXYZAF])\s*(-?\d+(?:\.\d+)?)/g
  for (let n = 0; n < lineas.length; n++) {
    const cruda = lineas[n]
    const s = cruda.indexOf("(") >= 0 ? cruda.replace(/\([^)]*\)/g, "") : cruda
    if (!s.trim()) continue
    let nx_: number | null = null, nz: number | null = null, na: number | null = null
    let g92 = false
    palabra.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = palabra.exec(s))) {
      const v = parseFloat(m[2])
      if (m[1] === "G") {
        if (v === 0 || v === 1) modo = v
        else if (v === 92) g92 = true
      } else if (m[1] === L) nx_ = v
      else if (m[1] === "Z") nz = v
      else if (m[1] === "A") na = v
    }
    if (g92) {
      if (na !== null) { off = off + aProg - na; aProg = na }
      continue
    }
    if (nx_ === null && nz === null && na === null) continue
    const xa = x, za = z, aa = aProg
    const xb = nx_ ?? x, zb = nz ?? z, ab = na ?? aProg
    const dA = ((ab - aa) * Math.PI) / 180
    const dist = Math.hypot(xb - xa, zb - za)
    // paso de giro: la fresa abarca ±asen(R/radio) alrededor; con ese paso (y nunca más de 8°) la superficie
    // queda con escalones de menos de 0.15 mm, siempre hacia arriba (nunca inventa un corte de más), y no se repite trabajo
    const rMed = Math.max((za + zb) / 2, 1)
    const pasoGiro = Math.min((8 * Math.PI) / 180, Math.max(dT, Math.asin(Math.min(1, R / rMed))))
    const pasos = Math.max(1, Math.ceil(Math.max(dist / (dx * 0.8), Math.abs(dA) / pasoGiro)))
    if (modo === 1) {
      if (trabajo > presupuesto) return null
      for (let k = 1; k <= pasos; k++) {
        const f = k / pasos
        cortar(xa + (xb - xa) * f, ((off + aa) * Math.PI) / 180 + dA * f, za + (zb - za) * f)
      }
      cortado = true
    } else {
      let peor = 0
      const np = Math.min(pasos, 400)
      for (let k = 1; k <= np; k++) {
        const f = k / np
        const hondo = alturaBajo(xa + (xb - xa) * f, ((off + aa) * Math.PI) / 180 + dA * f) - (za + (zb - za) * f)
        if (hondo > peor) peor = hondo
      }
      if (peor > 0.3) {
        rapidos++
        if (peor > rapidoHondo) rapidoHondo = peor
        if (!rapidoLinea) rapidoLinea = n + 1
      }
    }
    x = xb; z = zb; aProg = ab
  }
  if (!cortado) return NO

  // ---- comparar con la pieza ----
  const contra = e.origenPunto === "contrapunto"
  const t = e.tallados ?? {}
  // tramos con tallado (en coordenada de máquina) y lo hondo que pueden entrar
  const tramos: { a: number; b: number; prof: number }[] = []
  const tramo = (yDesde: number, yHasta: number, prof: number) => {
    const a = contra ? largo - yHasta : yDesde, b = contra ? largo - yDesde : yHasta
    tramos.push({ a: a - R - dx, b: b + R + dx, prof })
  }
  if (t.estrias?.activo) tramo(t.estrias.yDesde, t.estrias.yHasta, t.estrias.profundidad)
  if (t.espiral?.activo) tramo(t.espiral.yDesde, t.espiral.yHasta, t.espiral.profundidad)
  if (t.grabado?.activo) tramo(t.grabado.yDesde, t.grabado.yDesde + t.grabado.largo, t.grabado.profundidad)
  if (t.relieve?.activo) tramo(t.relieve.yDesde, t.relieve.yDesde + t.relieve.largo, t.relieve.profundidad)

  let cortoDeMas = 0
  let cortoDeMasEn: [number, number] | null = null
  let sobranteMax = 0
  const sobras: number[] = []
  for (let i = 0; i < nx; i++) {
    const xm = x0 + i * dx
    if (xm < 0 || xm > largo) continue
    const p = radioEn(contra ? largo - xm : xm, e.segmentos)
    // junto a un escalón el perfil cambia de golpe: se compara con el más bajo de los vecinos (la rejilla mide dx)
    const pIzq = radioEn(contra ? largo - Math.max(0, xm - dx) : Math.max(0, xm - dx), e.segmentos)
    const pDer = radioEn(contra ? largo - Math.min(largo, xm + dx) : Math.min(largo, xm + dx), e.segmentos)
    let prof = 0
    for (const tr of tramos) if (xm >= tr.a && xm <= tr.b && tr.prof > prof) prof = tr.prof
    const minimo = Math.min(p, pIzq, pDer) - prof
    for (let j = 0; j < nt; j++) {
      const h = H[j * nx + i]
      const g = minimo - h
      if (g > TOL && g > cortoDeMas) { cortoDeMas = g; cortoDeMasEn = [Math.round(xm * 10) / 10, Math.round((j * 360) / nt)] }
      if (!prof) {
        const s = h - Math.max(p, pIzq, pDer)
        if (s > 0) { sobras.push(s); if (s > sobranteMax) sobranteMax = s } else sobras.push(0)
      }
    }
  }
  sobras.sort((a, b) => a - b)
  const r2 = (v: number) => Math.round(v * 100) / 100
  return {
    revisado: true,
    cortoDeMas: r2(cortoDeMas),
    cortoDeMasEn,
    sobrante95: r2(sobras.length ? sobras[Math.min(sobras.length - 1, Math.floor(sobras.length * 0.95))] : 0),
    sobranteMax: r2(sobranteMax),
    rapidos,
    rapidoHondo: r2(rapidoHondo),
    rapidoLinea,
  }
}
