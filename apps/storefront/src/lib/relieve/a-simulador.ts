// Del Relieve al Simulador: genera el barrido de acabado y lo ajusta a lo que el simulador acepta
// (20 000 líneas y 60 m de recorrido). Si el barrido fino no cabe, se ensancha la separación entre
// líneas hasta que quepa y se avisa: la copia del simulador es una VISTA PREVIA, no el G-code final.
import { generarBarrido, type FresaBarrido } from "@/lib/relieve/barrido"
import type { Malla } from "@/lib/relieve/relieve"
import { interpretar } from "@/lib/simulador/gcode"
import type { ProgramaSimulador } from "@/lib/cam/a-simulador"

export type EntradaRelieveSim = {
  malla: Malla
  espesor: number
  fresa: FresaBarrido
  avance: number
  rpm: number
  /** Separación pedida (% del diámetro). Omitir para usar la de por omisión de la fresa. */
  pasoLateralPct?: number
}

export type ProgramaRelieveSim = ProgramaSimulador & {
  /** separación realmente usada (% del diámetro) */
  pasoUsadoPct: number
  /** true si hubo que ensanchar la separación para que cupiera en el simulador */
  engrosado: boolean
  avisos: string[]
}

const LINEAS_SIM = 15_000 // el simulador acepta 20 000: se deja margen
const PASOS_MAX = 14

export function programaRelieveParaSimulador(e: EntradaRelieveSim): { ok: true; programa: ProgramaRelieveSim } | { ok: false; motivo: string } {
  const pedido = e.pasoLateralPct ?? (e.fresa.tipo === "bola" ? 12 : 40)
  let pct = Math.max(1, pedido)
  let ultimoMotivo = "No se pudo preparar la vista previa."
  for (let i = 0; i < PASOS_MAX; i++) {
    const r = generarBarrido(e.malla, {
      fresa: e.fresa,
      pasoLateralPct: pct,
      avance: e.avance,
      rpm: e.rpm,
      espesor: e.espesor,
      tolerancia: 0.03,
      maxLineas: LINEAS_SIM,
    })
    if (!r.ok) {
      // un relieve plano o datos malos no mejoran con más separación: se avisa tal cual
      if (!/líneas/.test(r.motivo)) return { ok: false, motivo: r.motivo }
      ultimoMotivo = r.motivo
      pct = Math.min(100, Math.round(pct * 1.4 * 10) / 10)
      continue
    }
    const material = { ancho: Math.ceil(e.malla.ancho), largo: Math.ceil(e.malla.alto), alto: Math.round(r.alturaMaterial * 100) / 100, cero: "esquina" as const }
    const sim = interpretar(r.codigo, material)
    if (sim.alarmas.some((a) => a.nivel === "error")) {
      ultimoMotivo = sim.alarmas.find((a) => a.nivel === "error")!.mensaje
      if (pct >= 100) break
      pct = Math.min(100, Math.round(pct * 1.4 * 10) / 10)
      continue
    }
    const engrosado = pct > pedido + 0.01
    const avisos = [...r.avisos]
    if (engrosado) avisos.push(`Para que el simulador pueda con el programa, las líneas van más separadas (${Math.round(pct)} % del diámetro de la fresa en vez de ${Math.round(pedido)} %). El acabado real saldrá con la separación que elijas.`)
    return {
      ok: true,
      programa: {
        codigo: r.codigo,
        material,
        fresa: { diametro: e.fresa.diametro, tipo: e.fresa.tipo },
        recortado: false,
        tramos: { usados: 1, total: 1 },
        pasoUsadoPct: pct,
        engrosado,
        avisos,
      },
    }
  }
  return { ok: false, motivo: `El relieve es demasiado grande para la vista previa del simulador con una fresa de ${e.fresa.diametro} mm (${ultimoMotivo}). Prueba con una fresa más grande o con un relieve más chico.` }
}

// ---- Puente por sessionStorage, igual que el del CAM 2D pero con su propia clave y regreso
export const CLAVE_RELIEVE_AL_SIMULADOR = "hetna_relieve_al_simulador"

export function guardarRelieveAlSimulador(p: ProgramaRelieveSim): boolean {
  try {
    sessionStorage.setItem(CLAVE_RELIEVE_AL_SIMULADOR, JSON.stringify({ ...p, clave: Date.now(), desde: "relieve" }))
    return true
  } catch {
    return false
  }
}
