// Del CAM 2D al Simulador: convierte la trayectoria que ya se ve en pantalla (movimientos X/Y/Z) en un
// programa corto de G-code que el simulador entiende. NO es el G-code de tu máquina (ese sólo se
// entrega al descargar, con su posprocesador, avances y cambios de herramienta): es una copia fiel del
// recorrido para ver cortar la fresa y revisar choques, profundidades y tiempos aproximados.
import type { Movimiento } from "@/lib/cam/leer-gcode"

export type ProgramaSimulador = {
  codigo: string
  material: { ancho: number; largo: number; alto: number; cero: "esquina" }
  fresa: { diametro: number; tipo: "plana" | "bola" }
  /** true si el programa se cortó para caber en el límite del simulador */
  recortado: boolean
  /** cuántos tramos de corte entraron de los que había */
  tramos: { usados: number; total: number }
}

const Z_SEGURA = 5
const MARGEN = 5 // mm de material alrededor de lo cortado
const LARGO_MAX = 55_000 // mm de recorrido: el simulador acepta 60 000
const LINEAS_MAX = 12_000

const n = (v: number) => String(Math.round(v * 1000) / 1000)

export function programaParaSimulador(movs: Movimiento[], espesor: number): ProgramaSimulador | null {
  const cortes = movs.filter((m) => m.corte && m.pts.length >= 2)
  if (!cortes.length) return null
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const m of cortes)
    for (const [x, y] of m.pts) {
      if (x < minX) minX = x
      if (y < minY) minY = y
      if (x > maxX) maxX = x
      if (y > maxY) maxY = y
    }
  const ox = MARGEN - minX
  const oy = MARGEN - minY
  const alto = Math.max(1, Math.round((espesor > 0 ? espesor : 18) * 100) / 100)
  const diametro = cortes.find((m) => m.d && m.d > 0)?.d ?? 6

  // Si el programa trae demasiados puntos se adelgazan los tramos largos (sin perder principio ni fin)
  const totalPts = cortes.reduce((a, m) => a + m.pts.length, 0)
  const paso = Math.max(1, Math.ceil(totalPts / LINEAS_MAX))

  const lineas: string[] = [
    "%",
    "(Simulación de tu trayectoria del CAM 2D. No es el G-code de tu máquina.)",
    `(Fresa plana de ${n(diametro)} mm. Cero: esquina inferior izquierda, Z0 arriba del material)`,
    "G21 G90 G17",
    "M3 S18000",
    `G0 Z${Z_SEGURA}`,
  ]
  let x = NaN, y = NaN, z = Z_SEGURA
  let largo = 0
  let usados = 0
  let recortado = false
  const subir = () => {
    if (z !== Z_SEGURA) {
      lineas.push(`G0 Z${Z_SEGURA}`)
      z = Z_SEGURA
    }
  }
  for (const m of cortes) {
    const pts = m.pts.map(([px, py]) => [px + ox, py + oy] as [number, number])
    // largo de corte de este tramo
    let l = 0
    for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    if (largo + l > LARGO_MAX) {
      recortado = true
      break
    }
    largo += l
    const [x0, y0] = pts[0]
    const mismoLugar = !Number.isNaN(x) && Math.hypot(x0 - x, y0 - y) < 0.01
    if (!mismoLugar) {
      subir()
      lineas.push(`G0 X${n(x0)} Y${n(y0)}`)
    }
    if (z !== m.z) {
      lineas.push(`G1 Z${n(m.z)} F300`)
      z = m.z
    }
    for (let i = 1; i < pts.length; i += 1) {
      const ultimo = i === pts.length - 1
      if (!ultimo && i % paso !== 0) continue
      lineas.push(`G1 X${n(pts[i][0])} Y${n(pts[i][1])} F1200`)
    }
    x = pts[pts.length - 1][0]
    y = pts[pts.length - 1][1]
    usados++
  }
  subir()
  lineas.push("M5", "G0 X0 Y0", "M30", "%")
  return {
    codigo: lineas.join("\n"),
    material: { ancho: Math.ceil(maxX - minX + 2 * MARGEN), largo: Math.ceil(maxY - minY + 2 * MARGEN), alto, cero: "esquina" },
    fresa: { diametro, tipo: "plana" },
    recortado,
    tramos: { usados, total: cortes.length },
  }
}

// ---- Del CAM al Simulador: el paquete viaja por sessionStorage (no pesa en la URL y muere al cerrar la pestaña)
export const CLAVE_AL_SIMULADOR = "hetna_cam_al_simulador"

export type EnvioAlSimulador = ProgramaSimulador & { clave: number; desde: "subir" | "relieve"; avisos?: string[] }

export function guardarEnvioAlSimulador(p: ProgramaSimulador): boolean {
  try {
    const envio: EnvioAlSimulador = { ...p, clave: Date.now(), desde: "subir" }
    sessionStorage.setItem(CLAVE_AL_SIMULADOR, JSON.stringify(envio))
    return true
  } catch {
    return false
  }
}

/** Lee (y borra) lo que el CAM dejó para el simulador. Devuelve null si no hay nada o viene dañado. */
export function tomarEnvioAlSimulador(): EnvioAlSimulador | null {
  try {
    // el CAM 2D y el Relieve dejan su programa en claves distintas
    const clave = sessionStorage.getItem(CLAVE_AL_SIMULADOR) ? CLAVE_AL_SIMULADOR : "hetna_relieve_al_simulador"
    const txt = sessionStorage.getItem(clave)
    if (!txt) return null
    sessionStorage.removeItem(clave)
    const d = JSON.parse(txt) as Partial<EnvioAlSimulador>
    const m = d.material
    if (
      typeof d.codigo !== "string" || !d.codigo ||
      !m || !(m.ancho > 0) || !(m.largo > 0) || !(m.alto > 0) ||
      !d.fresa || !(d.fresa.diametro > 0) || typeof d.clave !== "number"
    )
      return null
    return d as EnvioAlSimulador
  } catch {
    return null
  }
}
