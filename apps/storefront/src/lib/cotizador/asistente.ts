// Asistente para cotizar sin saber de CNC (dic 2026). Lo usan sobre todo
// clientas que ven algo (una celosía, un letrero, un adorno) y no saben qué
// máquina, material o grosor pedir. Se pregunta por lo que quieren hacer y
// para qué sirve, nunca por la máquina. Con esas respuestas se arma lo
// técnico que el taller necesita: proceso, material con espesor o calibre,
// medidas, hojas que ocupa y una descripción completa.
//
// Regla: si no hay con qué decidir (el cliente dijo «No sé»), no se adivina el
// servicio. La solicitud va sin servicio y le llega a todos los talleres
// (packages/api/src/lib/difusion.ts compara el servicio literal con el perfil).

import { calcularHojas, SEPARACION_HOJA, textoHojas } from "./hojas"

export type Que =
  | "letrero"
  | "celosia"
  | "mueble"
  | "caja"
  | "figura"
  | "relieve"
  | "metal"
  | "grabado"
  | "impresion3d"
  | "otro"

export type Forma = "recorte" | "grabado" | "relieve" | "recorte_grabado" | "no_se"
export type Lugar = "adentro" | "afuera" | "no_se"
export type Material = "mdf" | "madera" | "acrilico" | "acero" | "inoxidable" | "aluminio" | "pvc" | "plastico" | "no_se"
export type Tamano = "chico" | "mediano" | "grande" | "muy_grande" | "medidas" | "no_se"

export const OPCIONES_QUE: { clave: Que; titulo: string; texto: string }[] = [
  { clave: "letrero", titulo: "Letrero, nombre o logo", texto: "Para negocio, fiesta, cuarto o fachada" },
  { clave: "celosia", titulo: "Celosía o panel decorativo", texto: "Divisor, reja, puerta, lámpara o pared" },
  { clave: "figura", titulo: "Figura, adorno o recuerdo", texto: "Toppers, centros de mesa, llaveros, rompecabezas" },
  { clave: "caja", titulo: "Caja u organizador", texto: "Cajas de regalo, alhajeros, portarretratos" },
  { clave: "mueble", titulo: "Mueble o repisa", texto: "Repisas, burós, mesas, piezas para armar" },
  { clave: "relieve", titulo: "Tallado con volumen", texto: "Cuadros tallados, puertas, letras en relieve" },
  { clave: "metal", titulo: "Pieza de metal", texto: "Placas, soportes, bases, piezas para herrería" },
  { clave: "grabado", titulo: "Grabar algo que ya tengo", texto: "Termos, tablas, vasos, madera o piel" },
  { clave: "impresion3d", titulo: "Figura o pieza en 3D", texto: "Muñecos, refacciones, piezas de plástico" },
  { clave: "otro", titulo: "Otra cosa", texto: "Descríbelo o sube una foto" },
]

export const OPCIONES_FORMA: { clave: Forma; titulo: string; texto: string }[] = [
  { clave: "recorte", titulo: "Recortado", texto: "La figura sale plana, con su silueta (2D)" },
  { clave: "grabado", titulo: "Grabado encima", texto: "El dibujo queda marcado en la superficie, no atraviesa" },
  { clave: "recorte_grabado", titulo: "Recortado y grabado", texto: "Se recorta la silueta y además lleva detalles marcados" },
  { clave: "relieve", titulo: "Tallado con volumen", texto: "Tiene profundidad, se siente al tocarlo (3D)" },
  { clave: "no_se", titulo: "No sé", texto: "El taller te recomienda según tu foto" },
]

export const OPCIONES_LUGAR: { clave: Lugar; titulo: string; texto: string }[] = [
  { clave: "adentro", titulo: "Adentro", texto: "Casa, oficina, salón de fiestas" },
  { clave: "afuera", titulo: "Afuera", texto: "Le da el sol o la lluvia" },
  { clave: "no_se", titulo: "No sé", texto: "" },
]

export const NOMBRE_MATERIAL: Record<Material, string> = {
  mdf: "Madera MDF",
  madera: "Madera natural o triplay",
  acrilico: "Acrílico",
  acero: "Lámina de acero",
  inoxidable: "Acero inoxidable",
  aluminio: "Aluminio",
  pvc: "PVC espumado",
  plastico: "Plástico (impresión 3D)",
  no_se: "No sé, que me recomienden",
}

export const TEXTO_MATERIAL: Record<Material, string> = {
  mdf: "Económica, lisa, se pinta. Sólo para adentro",
  madera: "Se ve la veta de la madera. Más resistente",
  acrilico: "Plástico duro, transparente o de colores, con brillo",
  acero: "Fuerte, para rejas y celosías. Se pinta",
  inoxidable: "No se oxida, color plateado",
  aluminio: "Ligero y no se oxida",
  pvc: "Ligero, aguanta la lluvia. Para letreros",
  plastico: "La pieza se imprime capa por capa",
  no_se: "Te decimos cuál conviene",
}

/** Materiales que tienen sentido para lo que quiere hacer */
export function materialesPara(que: Que | null, forma: Forma | null): Material[] {
  if (que === "impresion3d") return ["plastico"]
  if (que === "relieve" || forma === "relieve") return ["madera", "mdf", "no_se"]
  if (que === "metal") return ["acero", "inoxidable", "aluminio", "no_se"]
  if (que === "grabado") return ["madera", "acrilico", "inoxidable", "aluminio", "no_se"]
  if (que === "mueble") return ["mdf", "madera", "no_se"]
  if (que === "celosia") return ["mdf", "acero", "acrilico", "madera", "no_se"]
  if (que === "caja") return ["mdf", "madera", "acrilico", "no_se"]
  return ["mdf", "acrilico", "acero", "madera", "pvc", "inoxidable", "no_se"]
}

/** Lo que recomendamos cuando dice «No sé» al material */
export function materialRecomendado(que: Que | null, lugar: Lugar): Material | null {
  if (que === "impresion3d") return "plastico"
  if (que === "metal") return "acero"
  if (que === "relieve" || que === "mueble") return "madera"
  if (que === "celosia") return lugar === "afuera" ? "acero" : lugar === "adentro" ? "mdf" : null
  if (que === "letrero") return lugar === "afuera" ? "acrilico" : lugar === "adentro" ? "mdf" : null
  if (que === "figura" || que === "caja") return "mdf"
  return null
}

export type Grosor = { clave: string; titulo: string; texto: string; mm: number; calibre?: string }

/** Grosores en palabras de uso, con el espesor o calibre real para el taller */
export function grososPara(m: Material): Grosor[] {
  switch (m) {
    case "mdf":
      return [
        { clave: "3", titulo: "Delgado (3 mm)", texto: "Adornos, toppers, figuras ligeras", mm: 3 },
        { clave: "6", titulo: "Medio (6 mm)", texto: "Letreros, cajas, celosías de interior", mm: 6 },
        { clave: "9", titulo: "Firme (9 mm)", texto: "Letras que se paran solas, paneles", mm: 9 },
        { clave: "18", titulo: "Grueso (18 mm)", texto: "Muebles, repisas, tallados", mm: 18 },
      ]
    case "madera":
      return [
        { clave: "6", titulo: "Delgado (6 mm)", texto: "Adornos, letreros, cajas", mm: 6 },
        { clave: "12", titulo: "Medio (12 mm)", texto: "Paneles, letras gruesas", mm: 12 },
        { clave: "18", titulo: "Grueso (18 mm)", texto: "Muebles y tallados", mm: 18 },
        { clave: "25", titulo: "Muy grueso (1 pulgada)", texto: "Tallados profundos, tablas", mm: 25 },
      ]
    case "acrilico":
      return [
        { clave: "3", titulo: "Delgado (3 mm)", texto: "Toppers, letreros pequeños, llaveros", mm: 3 },
        { clave: "6", titulo: "Grueso (6 mm)", texto: "Letreros, displays, piezas firmes", mm: 6 },
      ]
    case "acero":
    case "inoxidable":
      return [
        { clave: "c18", titulo: "Ligera (cal. 18, 1.2 mm)", texto: "Lámparas, adornos, celosías de interior", mm: 1.2, calibre: "Calibre 18 (1.2 mm)" },
        { clave: "c14", titulo: "Resistente (cal. 14, 1.9 mm)", texto: "Celosías de exterior, letreros, protecciones", mm: 1.9, calibre: "Calibre 14 (1.9 mm)" },
        { clave: "18", titulo: 'Muy resistente (1/8", 3 mm)', texto: "Rejas, puertas, bases que cargan peso", mm: 3.2, calibre: 'Placa 1/8" (3.2 mm)' },
        { clave: "14", titulo: 'Estructural (1/4", 6 mm)', texto: "Soportes, placas de anclaje", mm: 6.4, calibre: 'Placa 1/4" (6.4 mm)' },
      ]
    case "aluminio":
      return [
        { clave: "1.5", titulo: "Delgado (1.5 mm)", texto: "Placas, letreros, adornos", mm: 1.5 },
        { clave: "3", titulo: "Grueso (3 mm)", texto: "Soportes, piezas firmes", mm: 3 },
      ]
    case "pvc":
      return [
        { clave: "3", titulo: "Delgado (3 mm)", texto: "Letreros planos", mm: 3 },
        { clave: "6", titulo: "Grueso (6 mm)", texto: "Letras que se pegan a la pared", mm: 6 },
      ]
    default:
      return []
  }
}

/** Grosor más común para lo que quiere hacer (si dice «No sé») */
export function grosorRecomendado(m: Material, que: Que | null, lugar: Lugar): Grosor | null {
  const g = grososPara(m)
  if (!g.length) return null
  const por = (clave: string) => g.find((x) => x.clave === clave) || g[0]
  if (m === "mdf") return que === "mueble" || que === "relieve" ? por("18") : que === "figura" ? por("3") : por("6")
  if (m === "madera") return que === "mueble" || que === "relieve" ? por("18") : por("6")
  if (m === "acero" || m === "inoxidable") return que === "metal" ? por("18") : lugar === "afuera" || que === "celosia" ? por("c14") : por("c18")
  return g[0]
}

export const OPCIONES_TAMANO: { clave: Tamano; titulo: string; texto: string; cm?: [number, number] }[] = [
  // Primero las medidas exactas (dic 2026): con un tamaño "al tanteo" el taller cotiza al tanteo
  { clave: "medidas", titulo: "Yo sé las medidas", texto: "Lo mejor: el taller te da un precio real" },
  { clave: "chico", titulo: "Chico", texto: "Como una hoja carta", cm: [22, 28] },
  { clave: "mediano", titulo: "Mediano", texto: "Como una charola o un cuadro", cm: [40, 60] },
  { clave: "grande", titulo: "Grande", texto: "Como la puerta de un clóset", cm: [60, 120] },
  { clave: "muy_grande", titulo: "Muy grande", texto: "Como una puerta completa", cm: [90, 200] },
  { clave: "no_se", titulo: "No sé", texto: "El taller te hace el dibujo con medidas" },
]

export type Respuestas = {
  que: Que | null
  forma: Forma | null
  lugar: Lugar | null
  material: Material | null
  grosor: string | null // clave de Grosor o "no_se"
  tamano: Tamano | null
  ancho: string // cm
  alto: string // cm
  cantidad: number
  idea: string
  /** Subió su DXF/SVG/STL y de ahí salieron las medidas: no se pregunta el tamaño */
  medidasArchivo?: boolean
  /** Servicio de la página donde entró (p. ej. «Corte plasma»): si sirve para su material, se respeta */
  servicioPagina?: string
  /**
   * Lo que salió de su archivo 3D (STL/OBJ): largo y ancho tal como se pusieron
   * en ancho/alto, la altura y cuántas piezas sueltas trae. Sólo se usa mientras
   * ancho y alto sigan siendo los del archivo (si los cambia a mano, ya no).
   */
  archivo3d?: { ancho: string; alto: string; altura: string; piezas?: number }
}

export const RESPUESTAS_INICIALES: Respuestas = {
  que: null,
  forma: null,
  lugar: null,
  material: null,
  grosor: null,
  tamano: null,
  ancho: "",
  alto: "",
  cantidad: 1,
  idea: "",
}

/** Qué preguntas aplican, en orden, según lo que ya contestó */
export type Pregunta = "que" | "forma" | "lugar" | "material" | "grosor" | "tamano" | "cantidad" | "idea" | "datos"
export function preguntas(r: Respuestas): Pregunta[] {
  const p: Pregunta[] = ["que"]
  if (r.que === "letrero" || r.que === "figura" || r.que === "otro") p.push("forma")
  if (r.que === "letrero" || r.que === "celosia") p.push("lugar")
  if (r.que !== "impresion3d") p.push("material")
  const m = materialFinal(r)
  if (m && grososPara(m).length && r.que !== "grabado") p.push("grosor")
  if (r.que !== "grabado" && !(r.medidasArchivo && medidasCm(r))) p.push("tamano")
  p.push("cantidad", "idea", "datos")
  return p
}

/**
 * Si la página por donde entró ya dice qué quiere (impresión 3D, plasma), no se
 * le vuelve a preguntar «¿Qué quieres hacer?»: es la pantalla donde se perdía
 * casi toda la gente (dic 2026). En láser, router o maquinado hay varias
 * respuestas posibles, así que se sigue preguntando.
 */
export function queDePagina(servicio?: string | null): Que | null {
  const s = String(servicio || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  if (/impresion\s*3d/.test(s)) return "impresion3d"
  if (/plasma/.test(s)) return "metal"
  return null
}

/**
 * «Mejor lo escribo yo»: contesta con «No sé» lo que falta (el taller lo confirma)
 * para llegar directo a la descripción. Lo ya elegido se respeta.
 */
export function respuestasEscribirYo(r: Respuestas): Respuestas {
  return {
    ...r,
    que: r.que ?? "otro",
    forma: r.forma ?? "no_se",
    material: r.material ?? "no_se",
    grosor: r.grosor ?? "no_se",
    tamano: r.tamano ?? "no_se",
  }
}

/** Material que va a la solicitud: el elegido o el recomendado si dijo «No sé» */
export function materialFinal(r: Respuestas): Material | null {
  if (r.que === "impresion3d") return "plastico"
  if (!r.material) return null
  if (r.material !== "no_se") return r.material
  return materialRecomendado(r.que, r.lugar || "no_se")
}

export function grosorFinal(r: Respuestas): Grosor | null {
  const m = materialFinal(r)
  if (!m) return null
  const g = grososPara(m)
  if (r.grosor && r.grosor !== "no_se") return g.find((x) => x.clave === r.grosor) || null
  return grosorRecomendado(m, r.que, r.lugar || "no_se")
}

/** mm del archivo → texto en cm para el asistente (1 decimal, sin ceros de más) */
export const mmACm = (mm: number) => String(Math.round(mm) / 10)

/** Medidas en cm: las escritas o las del tamaño de referencia */
export function medidasCm(r: Respuestas): [number, number] | null {
  if (r.tamano === "medidas") {
    const a = Number(String(r.ancho).replace(",", ".")), b = Number(String(r.alto).replace(",", "."))
    return a > 0 && b > 0 ? [a, b] : null
  }
  const t = OPCIONES_TAMANO.find((x) => x.clave === r.tamano)
  return t?.cm || null
}

/** Datos del archivo 3D, sólo si las medidas escritas siguen siendo las del archivo */
export function datosArchivo3d(r: Respuestas): Respuestas["archivo3d"] | undefined {
  const a = r.archivo3d
  if (!a || r.tamano !== "medidas" || r.ancho !== a.ancho || r.alto !== a.alto) return undefined
  return a
}

/** Medidas en texto: largo × ancho, y la altura si es un archivo 3D */
export function medidasTexto(r: Respuestas): string | undefined {
  const cm = medidasCm(r)
  if (!cm) return undefined
  const a3 = datosArchivo3d(r)
  const altura = a3 && Number(a3.altura) > 0 ? ` × ${a3.altura}` : ""
  return `${cm[0]} × ${cm[1]}${altura} cm`
}

/** Aviso de piezas sueltas en el archivo 3D, para el taller */
export function notaPiezasArchivo(r: Respuestas): string | undefined {
  const n = datosArchivo3d(r)?.piezas
  return n && n > 1 ? `el archivo trae ${n} piezas separadas; son las medidas de todas juntas, confirma con el cliente cuántas fabricar` : undefined
}

/** «Cómo» se fabrica, en palabras. Sin dato cuando el cliente dijo «No sé». */
export function comoTexto(r: Respuestas): string | undefined {
  if (r.que === "impresion3d") return "Impresión 3D (pieza con volumen)"
  if (r.forma && r.forma !== "no_se") return nombreDe(OPCIONES_FORMA, r.forma)
  if (esRelieve(r)) return "Tallado con volumen (3D)"
  if (r.que === "grabado") return "Grabado encima"
  // Dijo «No sé»: no se adivina, el taller lo decide con su foto o su archivo
  if (r.forma === "no_se") return undefined
  return r.que ? "Recortado (2D)" : undefined
}

const esMetal = (m: Material | null) => m === "acero" || m === "inoxidable" || m === "aluminio"
const esGrabado = (r: Respuestas) => r.que === "grabado" || r.forma === "grabado"
const esRelieve = (r: Respuestas) => r.que === "relieve" || r.forma === "relieve"

export type Proceso = {
  /** Servicio literal del perfil del taller (lib/trabajos/servicios.ts); undefined = a todos */
  servicio?: string
  /** La máquina en palabras, para el resumen */
  maquina: string
  porque: string
}

/** La máquina que conviene, con la razón en palabras sencillas */
export function procesoDe(r: Respuestas): Proceso {
  const m = materialFinal(r)
  const g = grosorFinal(r)
  const cm = medidasCm(r)
  if (r.que === "impresion3d") return { servicio: "Impresión 3D", maquina: "Impresora 3D", porque: "La pieza tiene volumen y se imprime capa por capa." }
  if (esRelieve(r)) {
    if (esMetal(m)) return { servicio: "Maquinado", maquina: "Fresadora CNC", porque: "El volumen en metal se desbasta con fresadora." }
    return { servicio: "Fresado de madera", maquina: "Router CNC (tallado 3D)", porque: "El router talla la madera a distintas profundidades." }
  }
  if (esGrabado(r)) return { servicio: "Grabado", maquina: esMetal(m) ? "Láser de fibra (grabado)" : "Láser (grabado)", porque: "El láser marca el dibujo sin atravesar el material." }
  if (!m) return { maquina: "Te la recomienda el taller", porque: "Con tu foto y tus medidas el taller elige la máquina." }
  if (esMetal(m)) {
    // Entró por la página de plasma: el plasma corta lámina y placa, así que no se le cambia a láser
    if (r.servicioPagina === "Corte plasma") return { servicio: "Corte plasma", maquina: "Plasma CNC", porque: "Elegiste corte plasma: corta lámina y placa de metal." }
    if (m === "aluminio" || (g && g.mm <= 3.2)) return { servicio: "Corte láser", maquina: "Láser de fibra", porque: "Corta lámina de metal con orilla fina y mucho detalle." }
    return { servicio: "Corte plasma", maquina: "Plasma CNC", porque: "Para placa de metal gruesa el plasma es más económico." }
  }
  if (m === "acrilico") return { servicio: "Corte láser", maquina: "Láser CO2", porque: "El láser deja el acrílico con la orilla brillante." }
  const lado = cm ? Math.max(cm[0], cm[1]) : 0
  if (m === "mdf" && (!g || g.mm <= 6) && lado <= 120) return { servicio: "Corte láser", maquina: "Láser CO2", porque: "En MDF delgado el láser hace detalles finos." }
  return { servicio: "Corte CNC", maquina: "Router CNC", porque: "El router corta madera gruesa y piezas grandes." }
}

/** Material y espesor como lo escribe un taller */
export function materialTexto(r: Respuestas): string | undefined {
  const m = materialFinal(r)
  if (!m) return undefined
  const g = grosorFinal(r)
  const base = NOMBRE_MATERIAL[m].replace("Madera MDF", "MDF").replace("Lámina de acero", "Acero al carbón")
  if (!g) return base
  return `${base} ${g.calibre || `${g.mm} mm`}`
}

/** Hojas de 1.22 × 2.44 m que ocupa el pedido (sólo materiales en hoja, cortados) */
export function hojasDe(r: Respuestas): string | null {
  const m = materialFinal(r)
  const cm = medidasCm(r)
  if (!m || !cm || m === "plastico" || esGrabado(r) || r.cantidad < 1) return null
  const res = calcularHojas({ pzL: cm[0] * 10, pzA: cm[1] * 10, piezas: r.cantidad, sep: SEPARACION_HOJA.sep, orilla: SEPARACION_HOJA.orilla })
  return textoHojas(res)
}

export const nombreDe = <T extends string>(lista: { clave: T; titulo: string }[], clave: T | null) => lista.find((x) => x.clave === clave)?.titulo

/** Todo lo que el taller necesita, en renglones (para el resumen y la solicitud) */
export function resumen(r: Respuestas): { etiqueta: string; valor: string }[] {
  const p = procesoDe(r)
  const cm = medidasCm(r)
  const m = materialFinal(r)
  const filas: { etiqueta: string; valor: string }[] = []
  const add = (etiqueta: string, valor?: string | null) => valor && filas.push({ etiqueta, valor })
  add("Qué es", nombreDe(OPCIONES_QUE, r.que))
  add("Cómo", comoTexto(r))
  add("Dónde va", r.lugar && r.lugar !== "no_se" ? nombreDe(OPCIONES_LUGAR, r.lugar) : undefined)
  add("Material", materialTexto(r) ? `${materialTexto(r)}${r.material === "no_se" ? " (recomendado)" : ""}` : r.material === "no_se" ? "Que el taller recomiende" : undefined)
  const piezas = notaPiezasArchivo(r)
  add("Medidas", cm ? `${medidasTexto(r)}${r.medidasArchivo || datosArchivo3d(r) ? " (de su archivo)" : r.tamano !== "medidas" ? " aprox. (confirmar con un dibujo con medidas antes de fabricar)" : ""}${piezas ? `; ${piezas}` : ""}` : r.tamano === "no_se" ? "Sin medidas: el taller hace el dibujo con medidas antes de fabricar" : undefined)
  add("Cantidad", `${r.cantidad} ${r.cantidad === 1 ? "pieza" : "piezas"}`)
  add("Máquina", p.maquina)
  add("Material a usar", m && hojasDe(r) ? hojasDe(r) : undefined)
  return filas
}

/** Descripción completa que llega al taller */
export function descripcionSolicitud(r: Respuestas): string {
  const filas = resumen(r).map((f) => `${f.etiqueta}: ${f.valor.replace(/\.$/, "")}.`)
  const idea = r.idea.trim()
  return [idea ? `${idea}` : "", ...filas, "(Datos del asistente de HETNA: el cliente no es técnico; confirma material y medidas con él.)"].filter(Boolean).join("\n")
}

// Los 32 estados (la misma lista que FormSolicitudTaller); sin importar
// lib/hetna/directorio.ts, que lee variables del servidor.
export const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro",
  "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz",
  "Yucatán", "Zacatecas",
]
