// Fichas de las herramientas de una pieza armada: qué se le pregunta a la persona y qué motor lo
// hace. Las dibuja GeneradorArmado.tsx. Motores: lib/generador/casa.ts y temporada.ts.
import { numero } from "@/components/hetna/estudio3d/Controles"
import type { Maquina, ResultadoArmado } from "@/lib/generador/armada"
import { MACETA_INICIO, PLACA_CASA_INICIO, TABLA_INICIO, hacerMaceta, hacerPlacaCasa, hacerTablaQuesos } from "@/lib/generador/casa"
import type { Fuente } from "@/lib/generador/letreros"
import type { ProcesoCorte } from "@/lib/generador/procesoCorte"
import { ADVIENTO_INICIO, ALTAR_INICIO, CALAVERA_INICIO, NACIMIENTO_INICIO, hacerAdviento, hacerAltar, hacerCalavera, hacerNacimiento } from "@/lib/generador/temporada"

export type Valores = Record<string, string | boolean>
type Base = { clave: string; si?: (v: Valores) => boolean }
export type Campo = Base &
  (
    | { tipo: "opciones"; opciones: { id: string; nombre: string }[]; columnas?: number; /** al elegirla, cambia estos otros valores */ pone?: Record<string, Valores> }
    | { tipo: "texto"; etiqueta: string; largo: number }
    | { tipo: "numero"; etiqueta: string; sufijo?: string }
    | { tipo: "interruptor"; etiqueta: string }
  )
export type Ficha = {
  titulo: string
  subtitulo: string
  /** trazo del icono, en 24 × 24 */
  icono: string
  /** clave de PROCESOS_DE */
  maquina: (v: Valores) => string
  inicioMaquina?: { proceso?: ProcesoCorte; grueso?: string; calibre?: string; gruesos?: string[] }
  inicio: Valores
  secciones: { titulo: string; nota?: string | ((v: Valores) => string); campos: Campo[]; si?: (v: Valores) => boolean }[]
  /** se puede escoger entre grabar y calar */
  caladoOpcional?: (v: Valores) => boolean
  letras: { etiqueta: string; inicio: string; primero: "Molde" | "Cursiva" }[]
  hacer: (v: Valores, m: Maquina, f: Fuente, f2: Fuente) => ResultadoArmado
  etiquetaVista: string
  archivo: (v: Valores) => string
  pieza: string
}

const n = (v: Valores, k: string) => numero(String(v[k]))
const s = (v: Valores, k: string) => String(v[k])
const limpio = (x: string) => x.trim().toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const GRUESOS_MADERA = ["12", "18", "25"]

export type Armado = "placa-casa" | "maceta-lamina" | "tabla-quesos" | "calavera" | "altar" | "adviento" | "nacimiento"

export const FICHAS: Record<Armado, Ficha> = {
  "placa-casa": {
    titulo: "Número de casa",
    subtitulo: "Placa con calle o apellido, por calibre",
    icono: "M3 11l9-7 9 7M5 10v10h14V10M9 15h6",
    maquina: () => "placa-casa",
    inicio: { estilo: PLACA_CASA_INICIO.estilo, forma: PLACA_CASA_INICIO.forma, numero: "128", texto: PLACA_CASA_INICIO.texto, ancho: "300", barreno: "6" },
    secciones: [
      {
        titulo: "Modelo",
        nota: (v) => ({ placa: "El número y el texto sobre una placa: grabados o calados.", silueta: "Las cifras recortadas, paradas en un riel con el texto y los barrenos.", capas: "Una placa de fondo y las cifras aparte, para que hagan sombra." })[s(v, "estilo")]!,
        campos: [
          { clave: "estilo", tipo: "opciones", columnas: 3, opciones: [{ id: "placa", nombre: "Placa" }, { id: "silueta", nombre: "Silueta" }, { id: "capas", nombre: "Dos capas" }] },
          { clave: "forma", tipo: "opciones", columnas: 2, si: (v) => v.estilo !== "silueta", opciones: [{ id: "arco", nombre: "Arco" }, { id: "recta", nombre: "Recta" }, { id: "clasica", nombre: "Clásica" }, { id: "ovalada", nombre: "Ovalada" }] },
        ],
      },
      { titulo: "Número y texto", campos: [{ clave: "numero", tipo: "texto", etiqueta: "Número de la casa", largo: 8 }, { clave: "texto", tipo: "texto", etiqueta: "Calle o apellido (opcional)", largo: 32 }] },
      { titulo: "Tamaño", nota: "Para leerse desde la calle, 300 mm de ancho o más.", campos: [{ clave: "ancho", tipo: "numero", etiqueta: "Ancho" }, { clave: "barreno", tipo: "numero", etiqueta: "Barreno para colgarla (0 = sin barreno)" }] },
    ],
    caladoOpcional: () => true,
    letras: [{ etiqueta: "Letra del número", inicio: "anton", primero: "Molde" }, { etiqueta: "Letra del texto", inicio: "anton", primero: "Molde" }],
    hacer: (v, m, f, f2) => hacerPlacaCasa(f, { ...m, estilo: v.estilo as "placa", forma: v.forma as "arco", numero: s(v, "numero"), texto: s(v, "texto"), ancho: n(v, "ancho"), barreno: n(v, "barreno") }, f2),
    etiquetaVista: "La placa terminada",
    archivo: (v) => `numero-casa-${limpio(s(v, "numero")) || "placa"}-${v.estilo}`,
    pieza: "Placa con número de casa",
  },
  "maceta-lamina": {
    titulo: "Maceta de lámina",
    subtitulo: "Jardinera a tu medida, para doblar o soldar",
    icono: "M4 8h16l-2.5 12h-11zM12 8V3M12 5c2-3 5-2 5-2s0 3-5 3M12 6C9 4 7 5 7 5s1 3 5 2",
    maquina: () => "maceta-lamina",
    inicioMaquina: { proceso: "plasma", calibre: "14" },
    inicio: { armado: MACETA_INICIO.armado, ancho: "300", fondo: "200", alto: "200", abre: "30", texto: "", dren: "12" },
    secciones: [
      {
        titulo: "¿Cómo se arma?",
        nota: (v) => (v.armado === "doblada" ? "Una sola pieza con líneas de doblez: sólo se sueldan las cuatro esquinas." : "Cinco placas que se sueldan. Sirve para calibres gruesos y tamaños grandes."),
        campos: [{ clave: "armado", tipo: "opciones", opciones: [{ id: "doblada", nombre: "Doblada" }, { id: "soldada", nombre: "Soldada" }] }],
      },
      { titulo: "Medidas de abajo", campos: [{ clave: "ancho", tipo: "numero", etiqueta: "Ancho" }, { clave: "fondo", tipo: "numero", etiqueta: "Fondo" }, { clave: "alto", tipo: "numero", etiqueta: "Alto" }, { clave: "abre", tipo: "numero", etiqueta: "Lo que se abre arriba por lado (0 = derecha)" }] },
      { titulo: "Detalles", campos: [{ clave: "texto", tipo: "texto", etiqueta: "Número o nombre calado (opcional)", largo: 20 }, { clave: "dren", tipo: "numero", etiqueta: "Barrenos para el agua (0 = sin barrenos)" }] },
    ],
    letras: [{ etiqueta: "Letra", inicio: "anton", primero: "Molde" }],
    hacer: (v, m, f) => hacerMaceta(f, { ...m, armado: v.armado as "doblada", ancho: n(v, "ancho"), fondo: n(v, "fondo"), alto: n(v, "alto"), abre: n(v, "abre"), texto: s(v, "texto"), dren: n(v, "dren") }),
    etiquetaVista: "La maceta armada",
    archivo: (v) => `maceta-${v.ancho}x${v.fondo}x${v.alto}-${v.armado}`,
    pieza: "Maceta de lámina",
  },
  "tabla-quesos": {
    titulo: "Tabla de quesos con nombre",
    subtitulo: "Para picar o servir, con ranura y mango",
    icono: "M12 2a2 2 0 0 1 2 2v4h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h3V4a2 2 0 0 1 2-2zM9 15h6",
    maquina: () => "tabla-quesos",
    inicioMaquina: { proceso: "router", grueso: "18", gruesos: GRUESOS_MADERA },
    inicio: { forma: TABLA_INICIO.forma, ancho: "220", largo: "300", nombre: TABLA_INICIO.nombre, detalle: TABLA_INICIO.detalle, ranura: true, asa: true },
    secciones: [
      { titulo: "Forma", campos: [{ clave: "forma", tipo: "opciones", columnas: 3, opciones: [{ id: "pala", nombre: "Con mango" }, { id: "recta", nombre: "Rectangular" }, { id: "redonda", nombre: "Redonda" }], pone: { redonda: { ancho: "300" }, recta: { ancho: "220" }, pala: { ancho: "220" } } }] },
      { titulo: "Nombre", campos: [{ clave: "nombre", tipo: "texto", etiqueta: "Nombre o apellido", largo: 28 }, { clave: "detalle", tipo: "texto", etiqueta: "Fecha o frase (opcional)", largo: 36 }] },
      { titulo: "Tamaño", campos: [{ clave: "ancho", tipo: "numero", etiqueta: "Ancho" }, { clave: "largo", tipo: "numero", etiqueta: "Largo sin el mango", si: (v) => v.forma === "pala" }, { clave: "largo", tipo: "numero", etiqueta: "Largo", si: (v) => v.forma === "recta" }, { clave: "ranura", tipo: "interruptor", etiqueta: "Ranura para que no escurra" }, { clave: "asa", tipo: "interruptor", etiqueta: "Hoyo para agarrarla o colgarla" }] },
    ],
    letras: [{ etiqueta: "Letra", inicio: "lobster", primero: "Cursiva" }],
    hacer: (v, m, f) => hacerTablaQuesos(f, { ...m, forma: v.forma as "pala", ancho: n(v, "ancho"), largo: n(v, "largo"), nombre: s(v, "nombre"), detalle: s(v, "detalle"), ranura: !!v.ranura, asa: !!v.asa }),
    etiquetaVista: "La tabla terminada",
    archivo: (v) => `tabla-${limpio(s(v, "nombre")) || "quesos"}-${v.forma}`,
    pieza: "Tabla de quesos con nombre",
  },
  calavera: {
    titulo: "Calavera o catrina",
    subtitulo: "De pie en su base o cruzada, para Día de Muertos",
    icono: "M12 3c5 0 8 3 8 7 0 3-1 4-3 6v4H7v-4c-2-2-3-3-3-6 0-4 3-7 8-7zM9 11h.01M15 11h.01M10 17v3M14 17v3",
    maquina: () => "calavera",
    inicio: { modelo: CALAVERA_INICIO.modelo, tocado: CALAVERA_INICIO.tocado, alto: "200", nombre: CALAVERA_INICIO.nombre },
    secciones: [
      {
        titulo: "Modelo",
        nota: (v) => (v.modelo === "pie" ? "Una calavera con dos patas que entran en su base. El nombre va en la base." : "Dos calaveras iguales que se cruzan a media madera y se paran solas."),
        campos: [
          { clave: "modelo", tipo: "opciones", opciones: [{ id: "pie", nombre: "De pie" }, { id: "cruzada", nombre: "Cruzada" }] },
          { clave: "tocado", tipo: "opciones", columnas: 3, opciones: [{ id: "flores", nombre: "Flores" }, { id: "sombrero", nombre: "Sombrero" }, { id: "ninguno", nombre: "Sencilla" }] },
        ],
      },
      { titulo: "Nombre y tamaño", campos: [{ clave: "nombre", tipo: "texto", etiqueta: "Nombre (opcional)", largo: 24, si: (v) => v.modelo === "pie" }, { clave: "alto", tipo: "numero", etiqueta: "Alto" }] },
    ],
    caladoOpcional: () => true,
    letras: [{ etiqueta: "Letra", inicio: "lobster", primero: "Cursiva" }],
    hacer: (v, m, f) => hacerCalavera(f, { ...m, modelo: v.modelo as "pie", tocado: v.tocado as "flores", nombre: s(v, "nombre"), alto: n(v, "alto") }),
    etiquetaVista: "La calavera armada",
    archivo: (v) => `calavera-${v.tocado}-${v.modelo}`,
    pieza: "Calavera de encastre",
  },
  altar: {
    titulo: "Altar de Muertos",
    subtitulo: "En miniatura, con escalones de encastre",
    icono: "M3 21h18v-5h-3v-5h-3V6H9v5H6v5H3zM12 6V3",
    maquina: () => "altar",
    inicio: { niveles: "3", ancho: "240", alto: "45", fondo: "55", nombre: ALTAR_INICIO.nombre, motivo: ALTAR_INICIO.motivo },
    secciones: [
      {
        titulo: "Niveles",
        nota: (v) => ({ "2": "Dos niveles: el cielo y la tierra.", "3": "Tres niveles: el cielo, la tierra y el inframundo.", "7": "Siete niveles: los pasos para llegar al descanso." })[s(v, "niveles")]!,
        campos: [{ clave: "niveles", tipo: "opciones", columnas: 3, opciones: [{ id: "2", nombre: "2" }, { id: "3", nombre: "3" }, { id: "7", nombre: "7" }] }],
      },
      { titulo: "Nombre y adorno", campos: [{ clave: "nombre", tipo: "texto", etiqueta: "A quién se recuerda (opcional)", largo: 28 }, { clave: "motivo", tipo: "opciones", columnas: 3, opciones: [{ id: "calaveras", nombre: "Calaveras" }, { id: "flores", nombre: "Flores" }, { id: "rombos", nombre: "Rombos" }] }] },
      { titulo: "Medidas", nota: "En el escalón caben velitas, fotos y pan de muerto en miniatura.", campos: [{ clave: "ancho", tipo: "numero", etiqueta: "Ancho" }, { clave: "alto", tipo: "numero", etiqueta: "Alto de cada escalón" }, { clave: "fondo", tipo: "numero", etiqueta: "Fondo de cada escalón" }] },
    ],
    caladoOpcional: () => true,
    letras: [{ etiqueta: "Letra", inicio: "lobster", primero: "Cursiva" }],
    hacer: (v, m, f) => hacerAltar(f, { ...m, niveles: n(v, "niveles"), ancho: n(v, "ancho"), alto: n(v, "alto"), fondo: n(v, "fondo"), nombre: s(v, "nombre"), motivo: v.motivo as "flores" }),
    etiquetaVista: "El altar armado",
    archivo: (v) => `altar-muertos-${v.niveles}-niveles`,
    pieza: "Altar de Muertos en miniatura",
  },
  adviento: {
    titulo: "Calendario de adviento",
    subtitulo: "24 cajoncitos o árbol con fichas",
    icono: "M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16",
    maquina: (v) => (v.modelo === "cajonera" ? "adviento-cajonera" : "adviento-arbol"),
    inicio: { modelo: ADVIENTO_INICIO.modelo, columnas: "6", tam: "50", fondo: "50", revueltos: false },
    secciones: [
      {
        titulo: "Modelo",
        nota: (v) => (v.modelo === "cajonera" ? "Una cajonera con 24 cajoncitos numerados, para un dulce por día." : "Un árbol de pie con 24 fichas numeradas que se cuelgan."),
        campos: [
          { clave: "modelo", tipo: "opciones", opciones: [{ id: "cajonera", nombre: "Cajoncitos" }, { id: "arbol", nombre: "Árbol con fichas" }], pone: { cajonera: { tam: "50" }, arbol: { tam: "45" } } },
          { clave: "columnas", tipo: "opciones", columnas: 2, si: (v) => v.modelo === "cajonera", opciones: [{ id: "6", nombre: "6 × 4" }, { id: "4", nombre: "4 × 6" }, { id: "8", nombre: "8 × 3" }, { id: "3", nombre: "3 × 8" }] },
          { clave: "revueltos", tipo: "interruptor", etiqueta: "Números revueltos (hay que buscarlos)" },
        ],
      },
      { titulo: "Tamaño", campos: [{ clave: "tam", tipo: "numero", etiqueta: "Lado de cada cajoncito", si: (v) => v.modelo === "cajonera" }, { clave: "fondo", tipo: "numero", etiqueta: "Fondo", si: (v) => v.modelo === "cajonera" }, { clave: "tam", tipo: "numero", etiqueta: "Diámetro de la ficha", si: (v) => v.modelo === "arbol" }] },
    ],
    caladoOpcional: (v) => v.modelo === "arbol",
    letras: [{ etiqueta: "Letra del número", inicio: "anton", primero: "Molde" }],
    hacer: (v, m, f) => hacerAdviento(f, { ...m, modelo: v.modelo as "arbol", columnas: n(v, "columnas"), tam: n(v, "tam"), fondo: n(v, "fondo"), revueltos: !!v.revueltos }),
    etiquetaVista: "El calendario armado",
    archivo: (v) => `adviento-${v.modelo}`,
    pieza: "Calendario de adviento",
  },
  nacimiento: {
    titulo: "Nacimiento",
    subtitulo: "Portal de una pieza o figuras con su base",
    icono: "M3 11l9-7 9 7M5 10v10h14V10M9 20v-4a3 3 0 0 1 6 0v4",
    maquina: () => "nacimiento",
    inicio: { modelo: NACIMIENTO_INICIO.modelo, tam: "260", texto: NACIMIENTO_INICIO.texto, reyes: true, angel: true, oveja: true },
    secciones: [
      {
        titulo: "Modelo",
        nota: (v) => (v.modelo === "portal" ? "El portal con la Sagrada Familia y la estrella, todo en una pieza, con su base." : "Cada figura suelta con su base, para acomodarlas como quieras."),
        campos: [{ clave: "modelo", tipo: "opciones", opciones: [{ id: "portal", nombre: "Portal" }, { id: "figuras", nombre: "Figuras sueltas" }], pone: { portal: { tam: "260" }, figuras: { tam: "120" } } }],
      },
      { titulo: "Familia", si: (v) => v.modelo === "portal", campos: [{ clave: "texto", tipo: "texto", etiqueta: "Familia o frase (opcional)", largo: 30 }] },
      { titulo: "Figuras", nota: "San José, María y el Niño Jesús siempre salen.", si: (v) => v.modelo === "figuras", campos: [{ clave: "reyes", tipo: "interruptor", etiqueta: "Reyes Magos" }, { clave: "angel", tipo: "interruptor", etiqueta: "Ángel" }, { clave: "oveja", tipo: "interruptor", etiqueta: "Oveja" }] },
      { titulo: "Tamaño", campos: [{ clave: "tam", tipo: "numero", etiqueta: "Ancho del portal", si: (v) => v.modelo === "portal" }, { clave: "tam", tipo: "numero", etiqueta: "Alto de San José", si: (v) => v.modelo === "figuras" }] },
    ],
    caladoOpcional: () => true,
    letras: [{ etiqueta: "Letra", inicio: "lobster", primero: "Cursiva" }],
    hacer: (v, m, f) => hacerNacimiento(f, { ...m, modelo: v.modelo as "portal", tam: n(v, "tam"), texto: s(v, "texto"), reyes: !!v.reyes, angel: !!v.angel, oveja: !!v.oveja }),
    etiquetaVista: "El nacimiento armado",
    archivo: (v) => `nacimiento-${v.modelo}`,
    pieza: "Nacimiento de encastre",
  },
}
