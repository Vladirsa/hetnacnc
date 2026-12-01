// Ficha técnica del taller (pedido del dueño, 1 dic 2026: «que vean más de lo
// normal»). Lo que muestran los directorios industriales (fichas de talleres
// en GlobalSpec: procesos, certificaciones, tamaño de pieza, volúmenes y
// procesos secundarios) y lo que piden las guías para elegir taller (Xometry,
// Modus Advanced, JLCCNC): tolerancias, equipo de medición (CMM y reportes),
// certificaciones por industria y capacidad. Formatos de archivo y pedido
// mínimo se agregan porque son las dudas típicas antes de cotizar.
// El taller lo llena en su panel (apps/vendor/src/routes/perfil-taller): las
// listas de abajo son las mismas que ahí. Todo es declarado por el taller;
// la página lo dice así.
//
// Pruebas: en apps/storefront, `npx tsx --tsconfig tsconfig.json --test src/lib/hetna/taller-tecnico.test.ts`

export const VOLUMENES: [string, string][] = [
  ["prototipo", "Prototipos y piezas únicas"],
  ["lote_corto", "Lotes cortos (10 a 100 piezas)"],
  ["produccion", "Producción en serie (100 o más)"],
]
export const INSPECCION = [
  "Vernier / calibrador",
  "Micrómetro",
  "Altímetro (height gauge)",
  "Comparador / indicador de carátula",
  "Calibradores pasa / no pasa",
  "Rugosímetro",
  "Comparador óptico",
  "Máquina de medición por coordenadas (CMM)",
  "Escáner 3D",
]
export const FORMATOS = ["DXF", "DWG", "STEP / STP", "IGES", "STL", "3MF", "SVG", "AI / PDF vectorial", "Parasolid (X_T)", "Código G"]
export const INDUSTRIAS = [
  "Automotriz",
  "Aeroespacial",
  "Médica",
  "Alimentos y bebidas",
  "Minería",
  "Agrícola",
  "Construcción",
  "Muebles y carpintería",
  "Publicidad y señalética",
  "Electrónica",
  "Educación",
  "Arte y decoración",
  "Moldes y troqueles",
  "Mantenimiento industrial",
]
export const DOCUMENTOS = [
  "Factura CFDI",
  "Reporte de medición (dimensional)",
  "Inspección de primera pieza (FAI)",
  "Certificado de material",
  "Certificado de conformidad",
  "Fotos del avance",
]

export type FichaTecnica = {
  tolerancia?: string
  pieza_max?: string
  espesor_max?: string
  lote_min?: number
  capacidad_mes?: string
  volumenes: string[]
  empleados?: number
  turnos?: number
  superficie_m2?: number
  inspeccion: string[]
  formatos: string[]
  software: string[]
  industrias: string[]
  documentos: string[]
  urgentes: boolean
  confidencialidad: boolean
}

const txt = (v: unknown, max = 80) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined)
const ent = (v: unknown, max: number) => {
  const n = typeof v === "string" ? parseFloat(v) : (v as number)
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), max) : undefined
}
const de = (v: unknown, permitidos?: string[], max = 20) =>
  (Array.isArray(v) ? v : [])
    .filter((x): x is string => typeof x === "string" && x.trim() !== "")
    .map((x) => x.trim().slice(0, 60))
    .filter((x) => !permitidos || permitidos.includes(x))
    .slice(0, max)

export function leerFichaTecnica(v: unknown): FichaTecnica {
  const t = (v && typeof v === "object" ? v : {}) as Record<string, unknown>
  return {
    tolerancia: txt(t.tolerancia, 40),
    pieza_max: txt(t.pieza_max),
    espesor_max: txt(t.espesor_max),
    lote_min: ent(t.lote_min, 1_000_000),
    capacidad_mes: txt(t.capacidad_mes),
    volumenes: de(t.volumenes, VOLUMENES.map(([k]) => k)),
    empleados: ent(t.empleados, 100_000),
    turnos: ent(t.turnos, 3),
    superficie_m2: ent(t.superficie_m2, 1_000_000),
    inspeccion: de(t.inspeccion, INSPECCION),
    formatos: de(t.formatos, FORMATOS),
    software: de(t.software, undefined, 10),
    industrias: de(t.industrias, INDUSTRIAS),
    documentos: de(t.documentos, DOCUMENTOS),
    urgentes: t.urgentes === true,
    confidencialidad: t.confidencialidad === true,
  }
}

/** ¿Llenó algo de la ficha técnica? (si no, la sección no se dibuja) */
export const tieneFicha = (f: FichaTecnica) =>
  Object.values(f).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== false))
