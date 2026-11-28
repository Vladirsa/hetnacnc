// Gadgets del diseñador de vectores: generadores que dejan su dibujo dentro del
// diseño (como los gadgets de los programas de CAM), listos para editar y maquinar.
// Cada uno usa un generador que ya existe en el sitio; aquí sólo se le ponen
// parámetros con nombre y su salida se pasa a trazos en mm (Y hacia arriba).
import { generarCaja } from "@/lib/generador/caja"
import { PATRONES, type Patron, hacerCelosia } from "@/lib/generador/celosias"
import { hacerEngranes } from "@/lib/generador/engranes"
import type { Fuente } from "@/lib/generador/letreros"
import { textoEnArco } from "@/lib/generador/letreros2d"
import { generarPatron } from "@/lib/generador/patronRadial"
import { hacerRompecabezas } from "@/lib/generador/rompecabezas"
import type { P, Trazo } from "@/lib/generador/vectores"

export type ParamGadget =
  | { k: string; nombre: string; tipo: "num"; def: number; min: number; max: number; paso?: number; sufijo?: string }
  | { k: string; nombre: string; tipo: "opcion"; def: string; opciones: { id: string; nombre: string }[] }
  | { k: string; nombre: string; tipo: "texto"; def: string }
  | { k: string; nombre: string; tipo: "si"; def: boolean }

export type Valores = Record<string, number | string | boolean>
export type ResultadoGadget = { trazos: Trazo[]; avisos: string[] }
export type Gadget = { id: string; nombre: string; nota: string; params: ParamGadget[]; fuente?: boolean; generar: (v: Valores, fuente?: Fuente) => ResultadoGadget }

const n = (v: Valores, k: string) => Number(v[k])
const cerrado = (pts: P[], capa = "corte"): Trazo => ({ pts, cerrado: true, capa })

export const GADGETS: Gadget[] = [
  {
    id: "caja",
    nombre: "Caja con uniones de dedos",
    nota: "Las 6 caras con sus dedos, acomodadas para cortar (láser o router).",
    params: [
      { k: "ancho", nombre: "Ancho", tipo: "num", def: 200, min: 40, max: 1000, sufijo: "mm" },
      { k: "fondo", nombre: "Fondo", tipo: "num", def: 150, min: 40, max: 1000, sufijo: "mm" },
      { k: "alto", nombre: "Alto", tipo: "num", def: 100, min: 30, max: 800, sufijo: "mm" },
      { k: "espesor", nombre: "Espesor", tipo: "num", def: 6, min: 2, max: 25, paso: 0.5, sufijo: "mm" },
      { k: "fresa", nombre: "Fresa (0 = láser)", tipo: "num", def: 3.175, min: 0, max: 12.7, paso: 0.01, sufijo: "mm" },
      { k: "tipo", nombre: "Tapa", tipo: "opcion", def: "cerrada", opciones: [{ id: "cerrada", nombre: "Cerrada" }, { id: "abierta", nombre: "Abierta" }, { id: "sobrepuesta", nombre: "Tapa sobrepuesta" }] },
    ],
    generar: (v) => {
      const r = generarCaja({ ancho: n(v, "ancho"), fondo: n(v, "fondo"), alto: n(v, "alto"), espesor: n(v, "espesor"), dedo: 0, kerf: 0, fresa: n(v, "fresa"), medidas: "exteriores", tipo: v.tipo as "cerrada" })
      if (r.errores.length) return { trazos: [], avisos: r.errores }
      // en fila, con 10 mm entre piezas
      const trazos: Trazo[] = []
      let x = 0
      for (const p of r.piezas) {
        const mover = (l: [number, number][]): P[] => l.map(([a, b]) => [a + x, b])
        trazos.push(cerrado(mover(p.contorno as [number, number][])))
        for (const h of p.huecos || []) trazos.push(cerrado(mover(h as [number, number][])))
        x += p.ancho + 10
      }
      return { trazos, avisos: r.avisos }
    },
  },
  {
    id: "engrane",
    nombre: "Engrane",
    nota: "Perfil de evolvente con barreno; opcional, su pareja.",
    params: [
      { k: "dientes", nombre: "Dientes", tipo: "num", def: 24, min: 6, max: 200, paso: 1 },
      { k: "modulo", nombre: "Módulo", tipo: "num", def: 2, min: 0.5, max: 10, paso: 0.1, sufijo: "mm" },
      { k: "barreno", nombre: "Barreno", tipo: "num", def: 8, min: 0, max: 100, sufijo: "mm" },
      { k: "rayos", nombre: "Rayos (0 = lleno)", tipo: "num", def: 0, min: 0, max: 8, paso: 1 },
      { k: "par", nombre: "Con su pareja", tipo: "si", def: false },
      { k: "dientesPar", nombre: "Dientes de la pareja", tipo: "num", def: 12, min: 6, max: 200, paso: 1 },
    ],
    generar: (v) => {
      const r = hacerEngranes({ dientes: n(v, "dientes"), modulo: n(v, "modulo"), presion: 20, juego: 0.1, barreno: n(v, "barreno"), cunero: false, rayos: n(v, "rayos"), par: !!v.par, dientesPar: n(v, "dientesPar"), barrenoPar: n(v, "barreno") })
      return { trazos: r.dibujo.trazos.map((t) => ({ ...t, capa: "corte" })), avisos: r.avisos }
    },
  },
  {
    id: "rompecabezas",
    nombre: "Rompecabezas",
    nota: "Piezas con nudos, con marco opcional.",
    params: [
      { k: "ancho", nombre: "Ancho", tipo: "num", def: 300, min: 60, max: 1200, sufijo: "mm" },
      { k: "alto", nombre: "Alto", tipo: "num", def: 200, min: 60, max: 1200, sufijo: "mm" },
      { k: "columnas", nombre: "Columnas", tipo: "num", def: 6, min: 2, max: 40, paso: 1 },
      { k: "filas", nombre: "Filas", tipo: "num", def: 4, min: 2, max: 40, paso: 1 },
      { k: "marco", nombre: "Marco (0 = sin marco)", tipo: "num", def: 0, min: 0, max: 50, sufijo: "mm" },
      { k: "semilla", nombre: "Variante", tipo: "num", def: 1, min: 1, max: 999, paso: 1 },
    ],
    generar: (v) => {
      const r = hacerRompecabezas({ ancho: n(v, "ancho"), alto: n(v, "alto"), columnas: n(v, "columnas"), filas: n(v, "filas"), nudo: 0.2, variacion: 0.04, semilla: n(v, "semilla"), esquinas: 4, marco: n(v, "marco"), holgura: 0.3 })
      return { trazos: r.dibujo.trazos.map((t) => ({ ...t, capa: "corte" })), avisos: [...r.errores, ...r.avisos] }
    },
  },
  {
    id: "celosia",
    nombre: "Celosía (panel calado)",
    nota: "Panel con patrón de huecos: rombos, panal, estrella árabe…",
    params: [
      { k: "patron", nombre: "Patrón", tipo: "opcion", def: "rombos", opciones: PATRONES.map((p) => ({ id: p.id, nombre: p.nombre })) },
      { k: "ancho", nombre: "Ancho", tipo: "num", def: 400, min: 80, max: 2400, sufijo: "mm" },
      { k: "alto", nombre: "Alto", tipo: "num", def: 600, min: 80, max: 2400, sufijo: "mm" },
      { k: "celda", nombre: "Tamaño del módulo", tipo: "num", def: 50, min: 10, max: 300, sufijo: "mm" },
      { k: "puente", nombre: "Material entre huecos", tipo: "num", def: 6, min: 2, max: 40, sufijo: "mm" },
      { k: "marco", nombre: "Marco", tipo: "num", def: 30, min: 0, max: 150, sufijo: "mm" },
    ],
    generar: (v) => {
      const r = hacerCelosia({ patron: v.patron as Patron, ancho: n(v, "ancho"), alto: n(v, "alto"), marco: n(v, "marco"), celda: n(v, "celda"), puente: n(v, "puente"), radio: 0, barrenos: false, diametroBarreno: 5 })
      return { trazos: r.dibujo.trazos.map((t) => ({ ...t, capa: "corte" })), avisos: r.avisos }
    },
  },
  {
    id: "patron",
    nombre: "Patrón radial",
    nota: "Curvas cerradas apiladas que giran: mandalas, mesas y relieves.",
    params: [
      { k: "forma", nombre: "Forma", tipo: "opcion", def: "poligono", opciones: [{ id: "poligono", nombre: "Polígono" }, { id: "organico", nombre: "Orgánica" }] },
      { k: "lados", nombre: "Lados", tipo: "num", def: 6, min: 3, max: 24, paso: 1 },
      { k: "capas", nombre: "Capas", tipo: "num", def: 12, min: 1, max: 60, paso: 1 },
      { k: "radioMin", nombre: "Radio menor", tipo: "num", def: 20, min: 2, max: 500, sufijo: "mm" },
      { k: "radioMax", nombre: "Radio mayor", tipo: "num", def: 150, min: 5, max: 1000, sufijo: "mm" },
      { k: "giro", nombre: "Giro por capa", tipo: "num", def: 5, min: -45, max: 45, sufijo: "°" },
    ],
    generar: (v) => {
      const capas = Math.max(1, Math.round(n(v, "capas")))
      const paso = (n(v, "radioMax") - n(v, "radioMin")) / Math.max(1, capas - 1)
      const r = generarPatron({ forma: v.forma as "poligono", lados: n(v, "lados"), capas, radioMin: n(v, "radioMin"), radioMax: n(v, "radioMax"), anguloMin: 0, anguloMax: 360, formulaEscala: `${paso}*i`, formulaRotacion: `${n(v, "giro")}*i`, redondeo: v.forma === "organico" ? 0.8 : 0, semilla: 7 })
      return { trazos: r.capas.map((c) => cerrado(c.map((q) => [q[0], q[1]] as P), "grabado")), avisos: r.errores }
    },
  },
  {
    id: "texto-arco",
    nombre: "Texto en arco",
    nota: "Letras sobre un círculo, para placas y sellos.",
    fuente: true,
    params: [
      { k: "texto", nombre: "Texto", tipo: "texto", def: "HETNA CNC" },
      { k: "alto", nombre: "Alto de letra", tipo: "num", def: 20, min: 3, max: 300, sufijo: "mm" },
      { k: "radio", nombre: "Radio", tipo: "num", def: 80, min: 10, max: 1000, sufijo: "mm" },
      { k: "arriba", nombre: "Arriba del círculo", tipo: "si", def: true },
    ],
    generar: (v, fuente) => {
      if (!fuente) return { trazos: [], avisos: ["No se pudo cargar la fuente."] }
      const texto = String(v.texto || "").trim()
      if (!texto) return { trazos: [], avisos: ["Escribe el texto."] }
      const c = textoEnArco(fuente, texto, n(v, "alto"), n(v, "radio"), !!v.arriba)
      return { trazos: c.map((pts) => cerrado(pts, "grabado")), avisos: [] }
    },
  },
  {
    id: "barrenos",
    nombre: "Matriz de barrenos",
    nota: "Filas de barrenos a paso fijo (sistema 32, tableros perforados, pasacables).",
    params: [
      { k: "columnas", nombre: "Columnas", tipo: "num", def: 2, min: 1, max: 100, paso: 1 },
      { k: "filas", nombre: "Filas", tipo: "num", def: 20, min: 1, max: 200, paso: 1 },
      { k: "pasoX", nombre: "Separación en X", tipo: "num", def: 426, min: 2, max: 2000, sufijo: "mm" },
      { k: "pasoY", nombre: "Separación en Y", tipo: "num", def: 32, min: 2, max: 2000, sufijo: "mm" },
      { k: "diametro", nombre: "Diámetro", tipo: "num", def: 5, min: 1, max: 100, paso: 0.5, sufijo: "mm" },
    ],
    generar: (v) => {
      const cols = Math.round(n(v, "columnas")), filas = Math.round(n(v, "filas"))
      if (cols * filas > 5000) return { trazos: [], avisos: ["Máximo 5000 barrenos."] }
      const r = n(v, "diametro") / 2
      const seg = Math.max(16, Math.min(64, Math.ceil(r * 4)))
      const trazos: Trazo[] = []
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < filas; j++) {
          const cx = i * n(v, "pasoX"), cy = j * n(v, "pasoY")
          trazos.push(cerrado(Array.from({ length: seg }, (_, k) => [cx + r * Math.cos((k / seg) * 2 * Math.PI), cy + r * Math.sin((k / seg) * 2 * Math.PI)] as P), "barrenos"))
        }
      return { trazos, avisos: [] }
    },
  },
]

export const valoresIniciales = (g: Gadget): Valores => Object.fromEntries(g.params.map((p) => [p.k, p.def]))
