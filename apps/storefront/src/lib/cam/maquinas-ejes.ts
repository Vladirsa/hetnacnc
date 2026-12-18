// Fase 2A: la ficha de la máquina. Clases, configuraciones de ejes (3 a 6),
// valores típicos y las comprobaciones que no necesitan pantalla.
import type { CinematicaId, ClaseMaquina, EjeRotativo, MaquinaCam } from "@/lib/data/cam-maquinas"

export const CLASES: { id: ClaseMaquina; nombre: string; nota: string }[] = [
  { id: "aficionado", nombre: "Aficionado", nota: "De escritorio o casera: 3018, 6040, láser de diodo, plasma chico." },
  { id: "semi", nombre: "Semi industrial", nota: "Taller: router 1325 / 1530, láser CO₂ de 100 W, plasma de mesa." },
  { id: "industrial", nombre: "Industrial", nota: "Producción: cambiador automático, husillo de alta potencia, control industrial." },
]

export type Cinematica = { id: CinematicaId; nombre: string; ejes: number; rotativos: EjeRotativo["letra"][]; nota: string }
export const CINEMATICAS: Cinematica[] = [
  { id: "xyz", nombre: "3 ejes (X Y Z)", ejes: 3, rotativos: [], nota: "La más común. Piezas planas y relieves." },
  { id: "xyza", nombre: "4 ejes con rotativo A", ejes: 4, rotativos: ["A"], nota: "Rotativo que gira alrededor de X: columnas, balaustres, cilindros." },
  { id: "xyzb", nombre: "4 ejes con rotativo B", ejes: 4, rotativos: ["B"], nota: "Rotativo que gira alrededor de Y." },
  { id: "xyzc", nombre: "4 ejes con rotativo C", ejes: 4, rotativos: ["C"], nota: "Plato giratorio alrededor de Z." },
  { id: "ab_mixed", nombre: "5 ejes: rotativo A + cabezal B", ejes: 5, rotativos: ["A", "B"], nota: "Rotativo en la mesa y cabezal que se inclina." },
  { id: "ac_table", nombre: "5 ejes: mesa basculante A + C", ejes: 5, rotativos: ["A", "C"], nota: "La pieza se inclina y gira sobre la mesa." },
  { id: "bc_table", nombre: "5 ejes: mesa basculante B + C", ejes: 5, rotativos: ["B", "C"], nota: "Igual, con la inclinación sobre Y." },
  { id: "bc_head", nombre: "5 ejes: cabezal B + C", ejes: 5, rotativos: ["B", "C"], nota: "La pieza queda fija y se mueve el cabezal." },
  { id: "seis", nombre: "6 ejes (X Y Z A B C)", ejes: 6, rotativos: ["A", "B", "C"], nota: "Los tres rotativos. El CAM calcula hasta 5 ejes: con 6 se programa en 3+2." },
]

export const cinematicaDe = (id?: CinematicaId) => CINEMATICAS.find((c) => c.id === id) ?? CINEMATICAS[0]

/** Los ejes que giran de una cinemática, con límites y sentido de fábrica. */
export function rotativosDe(id: CinematicaId): EjeRotativo[] {
  return cinematicaDe(id).rotativos.map((letra) => ({ letra, giroLibre: letra !== "B", min: letra === "B" ? -110 : -360, max: letra === "B" ? 110 : 360, invertido: false }))
}

/** Cinemáticas que ofrece cada cantidad de ejes. */
export const cinematicasDeEjes = (ejes: number) => CINEMATICAS.filter((c) => c.ejes === ejes)

/**
 * Nombre que usa el laboratorio de 4 y 5 ejes para esta cinemática, si lo
 * tiene y las letras siguen las de fábrica; null si el laboratorio no la calcula.
 */
export function cinematicaDelLaboratorio(m: Pick<MaquinaCam, "cinematica" | "rotativos">): string | null {
  const c = cinematicaDe(m.cinematica)
  if (!["xyz", "xyza", "ab_mixed", "ac_table", "bc_table", "bc_head"].includes(c.id)) return null
  const letras = (m.rotativos ?? []).map((r) => r.letra).join("")
  return letras === "" || letras === c.rotativos.join("") ? c.id : null
}

type Tipico = { mesa: [number, number, number]; rpm: [number, number]; avance: number; rapido: number; atc: boolean; posiciones: number }
/** Valores típicos de cada clase, para no empezar de cero. Son una referencia: cada máquina es distinta. */
export const TIPICOS: Record<MaquinaCam["tipo"], Record<ClaseMaquina, Tipico>> = {
  router: {
    aficionado: { mesa: [300, 180, 45], rpm: [1000, 10000], avance: 1500, rapido: 2000, atc: false, posiciones: 0 },
    semi: { mesa: [1300, 2500, 150], rpm: [6000, 24000], avance: 8000, rapido: 15000, atc: false, posiciones: 0 },
    industrial: { mesa: [1500, 3000, 300], rpm: [6000, 24000], avance: 20000, rapido: 40000, atc: true, posiciones: 8 },
  },
  laser: {
    aficionado: { mesa: [400, 400, 0], rpm: [0, 0], avance: 6000, rapido: 6000, atc: false, posiciones: 0 },
    semi: { mesa: [900, 600, 0], rpm: [0, 0], avance: 24000, rapido: 36000, atc: false, posiciones: 0 },
    industrial: { mesa: [1300, 900, 0], rpm: [0, 0], avance: 36000, rapido: 60000, atc: false, posiciones: 0 },
  },
  plasma: {
    aficionado: { mesa: [600, 600, 100], rpm: [0, 0], avance: 3000, rapido: 6000, atc: false, posiciones: 0 },
    semi: { mesa: [1500, 3000, 100], rpm: [0, 0], avance: 8000, rapido: 15000, atc: false, posiciones: 0 },
    industrial: { mesa: [2000, 6000, 150], rpm: [0, 0], avance: 15000, rapido: 25000, atc: false, posiciones: 0 },
  },
}

/** Cosas que no cuadran en la ficha. Se muestran al capturarla. */
export function avisosDeMaquina(m: MaquinaCam): string[] {
  const a: string[] = []
  const c = cinematicaDe(m.cinematica)
  if (m.ejes && m.cinematica && c.ejes !== m.ejes) a.push(`La configuración «${c.nombre}» es de ${c.ejes} ejes y la máquina dice ${m.ejes}.`)
  const letras = (m.rotativos ?? []).map((r) => r.letra)
  if (new Set(letras).size !== letras.length) a.push("Dos ejes rotativos no pueden usar la misma letra.")
  if (m.cinematica && letras.length !== c.rotativos.length) a.push(`Esa configuración lleva ${c.rotativos.length} ${c.rotativos.length === 1 ? "eje rotativo" : "ejes rotativos"}.`)
  for (const r of m.rotativos ?? []) if (!r.giroLibre && r.min >= r.max) a.push(`El límite del eje ${r.letra}: el mínimo debe ser menor que el máximo.`)
  if (m.rpmMin && m.rpmMax && m.rpmMin >= m.rpmMax) a.push("Las RPM mínimas deben ser menores que las máximas.")
  if (m.avanceMax && m.rapido && m.rapido < m.avanceMax) a.push("El avance rápido normalmente es mayor que el avance máximo de corte.")
  if (m.atc && m.tipo !== "router") a.push("El cambiador automático solo aplica a routers.")
  if (m.ejes && m.ejes > 3 && m.tipo !== "router") a.push("Los ejes rotativos solo se usan en routers.")
  if (m.ejes === 6) a.push("El CAM de la tienda calcula hasta 5 ejes: con 6 se programa en 3+2 (posicionar y cortar).")
  return a
}

/** Resumen corto para la lista de máquinas. */
export function resumenMaquina(m: MaquinaCam): string {
  const tipo = m.tipo === "laser" ? "láser" : m.tipo === "plasma" ? "plasma" : "router"
  const clase = CLASES.find((c) => c.id === m.clase)?.nombre
  const mesa = m.mesaX && m.mesaY ? `${m.mesaX}×${m.mesaY}` : ""
  return [m.nombre, tipo, clase, m.ejes && m.ejes > 3 ? `${m.ejes} ejes` : "", mesa, `$${m.tarifa}/h`].filter(Boolean).join(" · ")
}

/** Control del laboratorio de 4 y 5 ejes que corresponde al posprocesador de la tienda. */
const CONTROL_DEL_LABORATORIO: Partial<Record<MaquinaCam["post"], string>> = {
  mach3: "mach3", mach3_pulg: "mach3", grbl: "grbl", linuxcnc: "linuxcnc", fanuc: "fanuc", fanuc_pulg: "fanuc", haas: "haas", haas_pulg: "haas",
  siemens: "siemens", ncstudio: "ncstudio", richauto: "dsp", syntec: "syntec", centroid: "acorn", centroid_pulg: "acorn",
}

export type MaquinaDelLaboratorio = {
  id: string; name: string; kin: string; ctrl: string
  lim: { x: [number, number]; y: [number, number]; z: [number, number] }
  rot: [[number, number], [number, number]]; inv: [boolean, boolean]
  pivot: number; tcp: boolean; rc: [number, number, number]; maxRPM: number; maxFeed: number; rapid: number
}

const SIN_LIMITE = 100000

/**
 * Las máquinas router de la biblioteca de la tienda, traducidas para el
 * laboratorio de 4 y 5 ejes (que no las edita: se editan en la biblioteca).
 * Se dejan fuera las que el laboratorio no calcula (láser, plasma, 6 ejes,
 * letras de eje distintas a las de fábrica o un control que no conoce).
 * La mesa se centra en X e Y; en Z se reparte 70 % hacia abajo y 30 % hacia
 * arriba del cero de la pieza, que es una aproximación razonable.
 */
export function maquinasParaElLaboratorio(maquinas: MaquinaCam[]): MaquinaDelLaboratorio[] {
  const salida: MaquinaDelLaboratorio[] = []
  for (const m of maquinas) {
    if (m.tipo !== "router") continue
    const kin = cinematicaDelLaboratorio(m)
    const ctrl = CONTROL_DEL_LABORATORIO[m.post]
    if (!kin || !ctrl || !m.id) continue
    const mitad = (v?: number, def = 400) => (v && v > 0 ? v / 2 : def)
    const z = m.mesaZ && m.mesaZ > 0 ? m.mesaZ : 210
    const rotativos = m.rotativos ?? []
    const orden = ["A", "B", "C"]
    const giran = rotativos.slice().sort((a, b) => orden.indexOf(a.letra) - orden.indexOf(b.letra))
    const limite = (r?: EjeRotativo): [number, number] => (!r || r.giroLibre ? [-SIN_LIMITE, SIN_LIMITE] : [r.min, r.max])
    salida.push({
      id: m.id,
      name: `${m.nombre} (tu máquina)`,
      kin,
      ctrl,
      lim: { x: [-mitad(m.mesaX), mitad(m.mesaX)], y: [-mitad(m.mesaY, 300), mitad(m.mesaY, 300)], z: [-Math.round(z * 0.7), Math.round(z * 0.3)] },
      rot: [limite(giran[0]), limite(giran[1])],
      inv: [!!giran[0]?.invertido, !!giran[1]?.invertido],
      pivot: 0,
      tcp: false,
      rc: [0, 0, 0],
      maxRPM: m.rpmMax && m.rpmMax > 0 ? m.rpmMax : 24000,
      maxFeed: m.avanceMax && m.avanceMax > 0 ? m.avanceMax : 5000,
      rapid: m.rapido && m.rapido > 0 ? m.rapido : 5000,
    })
  }
  return salida.slice(0, 10)
}
