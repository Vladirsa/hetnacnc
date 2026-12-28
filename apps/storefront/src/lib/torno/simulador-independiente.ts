// SIMULADOR INDEPENDIENTE DEL TORNO (sólo para verificar el motor; no lo usa la pantalla).
// Lee el código G como lo leería la máquina, sin apoyarse en nada del generador ni de verificar.ts, y
// va quitando material de un bloque cuadrado girando bajo la fresa. Al final compara lo que quedó con
// la pieza diseñada y revisa tiempos, velocidades del eje A y movimientos rápidos.
//
// Modelo: la pieza es una rejilla R[ángulo][posición] (radio que queda). La fresa está vertical sobre el
// eje de giro; un punto de la pieza a un ángulo φ de la vertical y radio r está a r·sin φ de lado y
// r·cos φ de alto. La fresa lo corta si pasa por debajo de esa altura.

export type CasoSim = {
  gcode: string
  /** radio diseñado en la posición s (mm desde el mandril) */
  radio: (s: number) => number
  largo: number
  bloque: number
  fresaD: number
  bola: boolean
  ejeLargo: "X" | "Y"
  origen: "mandril" | "contrapunto"
  /** cómo mide el control el avance: mach3 sin radio, mach3 con radio, o tiempo inverso */
  avance: { modo: "G94" } | { modo: "G94", radio: number } | { modo: "G93" }
}

export type ResultadoSim = {
  /** lo más que el programa se metió por debajo de la pieza (mm) y dónde */
  cortoDeMas: number
  cortoDeMasEn: [number, number]
  sobrante95: number
  sobranteMax: number
  /** rápidos (G0) que tocan material: cuántos, lo más hondo, primera línea */
  rapidos: number
  rapidoHondo: number
  rapidoLinea: number
  /** minutos que tarda según la F de cada línea y la forma de medir del control */
  minutos: number
  /** velocidad máxima pedida al eje A (°/min) y a los ejes lineales (mm/min) */
  gradosMinMax: number
  linealMax: number
  /** velocidad máxima de la superficie de la pieza bajo la fresa (mm/min) */
  superficieMax: number
  /** recorrido del eje del largo y del eje cruzado */
  largoMin: number
  largoMax: number
  cruzadoMax: number
  zMin: number
  zFinal: number
  vueltas: number
  errores: string[]
}

const DY = 0.5
const NA = 120 // 3° por celda

export function simular(c: CasoSim): ResultadoSim {
  const margen = 40
  const NY = Math.ceil((c.largo + 2 * margen) / DY) + 1
  const R = new Float32Array(NA * NY)
  for (let a = 0; a < NA; a++) {
    const t = (a * 2 * Math.PI) / NA
    const r = c.bloque / 2 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)))
    for (let j = 0; j < NY; j++) R[a * NY + j] = r
  }
  const jDe = (y: number) => Math.round((y + margen) / DY)
  const rf = c.fresaD / 2
  const errores: string[] = []
  // fondo de la fresa (altura sobre el eje) a una distancia d de su centro
  const fondo = (z: number, d: number) => (c.bola ? z + rf - Math.sqrt(Math.max(0, rf * rf - d * d)) : z)

  /** Quita material (cortar=true) o mide cuánto se mete la fresa en el material (cortar=false). */
  const pasar = (y: number, z: number, aDeg: number, cortar: boolean): number => {
    let hondo = 0
    const a0 = ((-aDeg % 360) + 360) % 360
    const j0 = Math.max(0, jDe(y - rf)), j1 = Math.min(NY - 1, jDe(y + rf))
    for (let j = j0; j <= j1; j++) {
      const dy = j * DY - margen - y
      if (Math.abs(dy) > rf) continue
      // cuántas celdas de ángulo alcanza la fresa a este radio
      const rAqui = Math.max(z, 1)
      const alcance = Math.min(NA / 4, Math.ceil((Math.asin(Math.min(1, rf / rAqui)) * NA) / (2 * Math.PI)) + 1)
      for (let k = -alcance; k <= alcance; k++) {
        const fi = (k * 2 * Math.PI) / NA + ((Math.round((a0 * NA) / 360) * 360) / NA - a0) * (Math.PI / 180)
        const idx = (((Math.round((a0 * NA) / 360) + k) % NA) + NA) % NA
        const r = R[idx * NY + j]
        if (Math.cos(fi) <= 0.05) continue
        // el punto que queda depende de su propio radio (su distancia de lado cambia al acortarse):
        // se repite hasta que ya no baja
        let queda = r
        for (let it = 0; it < 6; it++) {
          const d = Math.hypot(dy, queda * Math.sin(fi))
          if (d > rf) break
          const limite = fondo(z, d) / Math.cos(fi)
          if (limite >= queda - 1e-4) break
          queda = limite
        }
        if (queda < r) {
          hondo = Math.max(hondo, r - queda)
          if (cortar) R[idx * NY + j] = queda
        }
      }
    }
    return hondo
  }

  // ---------------- intérprete ----------------
  let x = 0, y = 0, z = c.bloque, a = 0, f = 0, g93 = false, aDesfase = 0
  let minutos = 0, gradosMinMax = 0, linealMax = 0, superficieMax = 0
  let largoMin = Infinity, largoMax = -Infinity, cruzadoMax = 0, zMin = Infinity, vueltas = 0
  let rapidos = 0, rapidoHondo = 0, rapidoLinea = 0
  let husillo = false, fin = false
  const lineas = c.gcode.split(/\r?\n/)
  for (let n = 0; n < lineas.length; n++) {
    const l = lineas[n].replace(/\(.*?\)/g, "").trim()
    if (!l || l === "%" || /^O\d+/.test(l)) continue
    if (fin) { errores.push(`Hay código después de M30 (línea ${n + 1})`); break }
    if (/\bG93\b/.test(l)) g93 = true
    if (/\bG94\b/.test(l)) g93 = false
    if (/\bM3\b/.test(l)) husillo = true
    if (/\bM5\b/.test(l)) husillo = false
    if (/\bM30\b/.test(l)) { fin = true; continue }
    const val = (e: string) => { const m = new RegExp(`${e}(-?\\d+\\.?\\d*)`).exec(l); return m ? Number(m[1]) : undefined }
    if (/\bG92\.1\b/.test(l)) { aDesfase = 0; continue }
    if (/\bG92\b/.test(l)) { const na = val("A"); if (na !== undefined) { aDesfase += a - na; a = na } continue }
    const g = /^G0?([01])\b/.exec(l)
    if (!g) continue
    const nx = val("X") ?? x, ny = val("Y") ?? y, nz = val("Z") ?? z, na = val("A") ?? a
    const nf = val("F")
    if (nf !== undefined) f = nf
    if ([nx, ny, nz, na, f].some((v) => !Number.isFinite(v))) { errores.push(`Número inválido en la línea ${n + 1}`); continue }
    const rapido = g[1] === "0"
    const L0 = c.ejeLargo === "X" ? x : y, L1 = c.ejeLargo === "X" ? nx : ny
    const C1 = c.ejeLargo === "X" ? ny : nx
    const dL = L1 - L0, dZ = nz - z, dA = na - a
    if (!rapido) {
      if (!husillo) errores.push(`Corta con el husillo apagado (línea ${n + 1})`)
      if (dA !== 0 && nf === undefined) errores.push(`Bloque con giro sin F propia (línea ${n + 1})`)
      // tiempo según el control
      let t: number
      if (g93 && (dL !== 0 || dZ !== 0 || dA !== 0)) {
        if (nf === undefined) errores.push(`G93 sin F en la línea ${n + 1}`)
        t = 1 / f
      } else {
        // Mach3 suma su «Rotation Radius» y la Z del momento para saber a qué radio va la punta
        const radio = "radio" in c.avance ? c.avance.radio : 0
        const dist = radio > 0 ? Math.hypot(dL, dZ, (Math.max(radio + (nz + z) / 2, 0.001) * dA * Math.PI) / 180) : Math.hypot(dL, dZ, dA)
        t = f > 0 ? dist / f : Infinity
      }
      if (!Number.isFinite(t)) errores.push(`Avance cero o inválido en la línea ${n + 1}`)
      else {
        minutos += t
        if (t > 0) {
          gradosMinMax = Math.max(gradosMinMax, Math.abs(dA) / t)
          linealMax = Math.max(linealMax, Math.hypot(dL, dZ) / t)
          superficieMax = Math.max(superficieMax, Math.hypot(dL, ((Math.abs(dA) * Math.PI) / 180) * Math.max(nz, z)) / t)
        }
      }
      vueltas += Math.abs(dA) / 360
    }
    // recorrer el movimiento en pasos chicos
    const pasos = Math.max(1, Math.ceil(Math.max(Math.abs(dA) / 1.5, Math.abs(dL) / 0.25, Math.abs(dZ) / 0.25)))
    let peor = 0
    for (let i = 1; i <= pasos; i++) {
      const k = i / pasos
      const sL = L0 + dL * k
      const yPieza = c.origen === "contrapunto" ? c.largo - sL : sL
      peor = Math.max(peor, pasar(yPieza, z + dZ * k, a + aDesfase + dA * k, !rapido))
    }
    if (rapido && peor > 0.05) { rapidos++; if (peor > rapidoHondo) rapidoHondo = peor; if (!rapidoLinea) rapidoLinea = n + 1 }
    x = nx; y = ny; z = nz; a = na
    largoMin = Math.min(largoMin, L1); largoMax = Math.max(largoMax, L1)
    cruzadoMax = Math.max(cruzadoMax, Math.abs(C1)); zMin = Math.min(zMin, nz)
  }
  if (!fin) errores.push("El programa no termina con M30")
  if (husillo) errores.push("El husillo queda encendido al terminar")
  if (g93) errores.push("El programa termina en G93 (tiempo inverso) sin volver a G94")

  // ---------------- comparar con la pieza ----------------
  let cortoDeMas = 0, cortoDeMasEn: [number, number] = [0, 0], sobranteMax = 0
  const sobrantes: number[] = []
  for (let j = jDe(0) + 1; j < jDe(c.largo); j++) {
    const s = j * DY - margen
    // en un escalón el radio diseñado salta: se compara contra lo más bajo y lo más alto a ±1 celda
    const vecinos = [c.radio(Math.max(0, s - DY)), c.radio(s), c.radio(Math.min(c.largo, s + DY))]
    const objBajo = Math.min(...vecinos), objAlto = Math.max(...vecinos)
    for (let k = 0; k < NA; k++) {
      const r = R[k * NY + j]
      if (objBajo - r > cortoDeMas) { cortoDeMas = objBajo - r; cortoDeMasEn = [s, (k * 360) / NA] }
      const d = r - objAlto
      if (d > 0) { sobrantes.push(d); if (d > sobranteMax) sobranteMax = d } else sobrantes.push(0)
    }
  }
  sobrantes.sort((p, q) => p - q)
  return {
    cortoDeMas, cortoDeMasEn, sobrante95: sobrantes[Math.floor(sobrantes.length * 0.95)] ?? 0, sobranteMax,
    rapidos, rapidoHondo, rapidoLinea, minutos, gradosMinMax, linealMax, superficieMax,
    largoMin, largoMax, cruzadoMax, zMin, zFinal: z, vueltas, errores,
  }
}
