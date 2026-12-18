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
