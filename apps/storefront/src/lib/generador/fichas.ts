// Cómo se describe una herramienta de piezas: qué se le pregunta a la persona y qué motor la hace.
// La dibuja components/hetna/generador/PantallaFicha.tsx. Las usan armados.ts y disenos2d/.
import type { Maquina, ResultadoArmado } from "./armada"
import type { Solido } from "./disenos2d/solido"
import type { FiguraImagen } from "./figuraImagen"
import type { Fuente } from "./letreros"
import type { ProcesoCorte } from "./procesoCorte"

export type Valores = Record<string, string | boolean>
type Base = { clave: string; si?: (v: Valores) => boolean }
export type Campo = Base &
  (
    | { tipo: "opciones"; etiqueta?: string; opciones: { id: string; nombre: string }[]; columnas?: number; /** al elegirla, cambia estos otros valores */ pone?: Record<string, Valores> }
    | { tipo: "texto"; etiqueta: string; largo: number }
    /** un renglón por pieza */
    | { tipo: "lista"; etiqueta: string; largo: number }
    | { tipo: "numero"; etiqueta: string; sufijo?: string; rango?: [number, number] }
    | { tipo: "interruptor"; etiqueta: string }
    /** una foto o dibujo: el motor recibe su contorno en `figura` */
    | { tipo: "imagen"; etiqueta: string }
    /** un audio: el motor recibe sus picos, ya medidos en el navegador, como texto (ondaAudio.ts) */
    | { tipo: "audio"; etiqueta: string }
  )
export type Seccion = { titulo: string; nota?: string | ((v: Valores) => string); campos: Campo[]; si?: (v: Valores) => boolean }
export type ResultadoFicha = Omit<ResultadoArmado, "vista"> & { vista?: ResultadoArmado["vista"]; /** la pieza armada, para verla en 3D */ solido?: Solido | null }
export type Ficha = {
  titulo: string
  subtitulo: string
  /** trazo del icono, en 24 × 24 */
  icono: string
  /** clave de PROCESOS_DE, o la lista de máquinas */
  maquina: (v: Valores) => string | ProcesoCorte[]
  inicioMaquina?: { proceso?: ProcesoCorte; grueso?: string; calibre?: string; gruesos?: string[] }
  inicio: Valores
  secciones: Seccion[]
  /** se puede escoger entre grabar y calar */
  caladoOpcional?: (v: Valores) => boolean
  /** vacío si el diseño no lleva texto: no se baja ninguna letra */
  letras: { etiqueta: string; inicio: string; primero: "Molde" | "Cursiva" }[]
  hacer: (v: Valores, m: Maquina, f: Fuente, f2: Fuente, figura?: FiguraImagen | null) => ResultadoFicha
  /** es una sola lámina: no hay nada que ver armado */
  plana?: boolean
  etiquetaVista: string
  archivo: (v: Valores) => string
  pieza: string
}
