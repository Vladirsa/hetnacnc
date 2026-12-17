// Plasma CNC: velocidad, alturas, retardo de perforación, voltaje de arco (THC),
// kerf, aire y consumibles por amperaje y material.
// Modelo: tablas de velocidad en acero al carbón por amperaje (antorchas de
// aire tipo Powermax), factores por material y por calidad de la fuente.

import { type Calculadora, type Campo, type Entrada, type Preset, type Resultado, bloque, clamp, factorTiempo, factorVelocidad, fmt, interp, masCercana, minutos, nuevo, num, opciones, r, txt } from "./comun"

// [espesor mm, velocidad mm/min] acero al carbón, velocidad de PRODUCCIÓN de antorchas de aire
// Hypertherm Powermax (por debajo de la máxima: a la máxima el corte sale con más bisel y escoria).
// Verificado el 16 dic 2026 contra las fichas y manuales del fabricante; cada punto dice de dónde sale:
//   45 A  · "Production cut chart" del Powermax45 XP (hypertherm.com): 3→5590, 6→2110, 10→920, 12→690, 16→410 (16 ipm).
//   65 A  · "Production cut chart" del Powermax65 (hypertherm.com): 3→6100, 6→3240, 10→1500, 12→1140, 16→650;
//           20 y 25 mm = capacidad recomendada de la misma ficha (500 y 250).
//   85 A  · "Production cut chart" del Powermax85: 6→4400, 12→1600, 20→680, 25→450; 32 mm = capacidad recomendada (250).
//           3, 10 y 16 mm son interpolados entre esos puntos.
//   105 A · "Production cut chart" del Powermax105 (hypertherm.com): 6→5090, 8→3870, 12→2060, 20→940; 10, 16 y 25 mm
//           (2790, 1310, 530) de la tabla "Production Settings" del manual 807390; 38 mm = capacidad recomendada (250).
//   125 A · tabla "Production Settings" del manual 808080 (Powermax125): 10→3330, 12→2510, 20→1140, 25→780, 32→500;
//           38 y 44 mm = capacidad recomendada (457 y 250). 6 y 16 mm estimados al 80% de la velocidad máxima publicada.
//   30 A  · estimada a partir de la de 45 A (no hay tabla de producción publicada para comparar).
export const TABLA: Record<string, number[][]> = {
  "30": [[1, 6500], [1.5, 5000], [3, 2000], [6, 600], [8, 350]],
  "45": [[1.5, 8000], [3, 5590], [6, 2110], [10, 920], [12, 690], [16, 410]],
  "65": [[3, 6100], [6, 3240], [10, 1500], [12, 1140], [16, 650], [20, 500], [25, 250]],
  "85": [[3, 7200], [6, 4400], [10, 2250], [12, 1600], [16, 1000], [20, 680], [25, 450], [32, 250]],
  "105": [[6, 5090], [8, 3870], [10, 2790], [12, 2060], [16, 1310], [20, 940], [25, 530], [32, 440], [38, 250]],
  "125": [[6, 5700], [10, 3330], [12, 2510], [16, 1690], [20, 1140], [25, 780], [32, 500], [38, 457], [44, 250]],
}
// alturas (mm) y voltaje de arco típico por amperaje. Voltajes de las tablas de corte con consumibles
// Duramax a 1.5 mm de altura (45–85 A) y a 3.2 mm (105–125 A): 65 A → 127 V en 10 mm y 138 V en 20 mm;
// 85 A → 130 V en 12 mm y 142 V en 25 mm; 105 A → 145 V en 10 mm y 157 V en 25 mm; 125 A → 158 V en 10 mm
// y 172 V en 32 mm. Los cartuchos SYNC cortan a 3.2 mm de altura y marcan unos 15 V más.
export const AJUSTES: Record<string, { corte: number; perforacion: number; voltaje: [number, number]; kerf: number; aire: string; boquilla: string }> = {
  "30": { corte: 1.5, perforacion: 3.5, voltaje: [95, 115], kerf: 1.1, aire: "5.5 bar, 110 l/min", boquilla: "boquilla 30 A, electrodo estándar" },
  "45": { corte: 1.5, perforacion: 3.8, voltaje: [125, 141], kerf: 1.3, aire: "5.9 bar, 190 l/min", boquilla: "boquilla 45 A + escudo" },
  "65": { corte: 1.5, perforacion: 3.8, voltaje: [120, 140], kerf: 1.7, aire: "5.9 bar, 190–210 l/min", boquilla: "boquilla 65 A + escudo" },
  "85": { corte: 1.5, perforacion: 3.8, voltaje: [118, 144], kerf: 1.7, aire: "5.9 bar, 190–210 l/min", boquilla: "boquilla 85 A + escudo" },
  "105": { corte: 3.2, perforacion: 6.4, voltaje: [144, 161], kerf: 1.9, aire: "5.9–6.2 bar, 220–260 l/min", boquilla: "boquilla 105 A + escudo" },
  "125": { corte: 3.2, perforacion: 6.4, voltaje: [152, 176], kerf: 2.8, aire: "5.9 bar, 280 l/min", boquilla: "boquilla 125 A + escudo" },
}
export const MAT_PLASMA: Record<string, { nombre: string; vel: number; velGrueso?: number; esp: number; gas?: string; nota?: string }> = {
  acero_dulce: { nombre: "Acero al carbón", vel: 1, esp: 1 },
  inoxidable: { nombre: "Acero inoxidable", vel: 0.8, esp: 1, gas: "aire (canto oscuro) o N₂ (más limpio)", nota: "Con aire el canto queda negro y oxidado; para soldar después, límpialo con disco." },
  aluminio: { nombre: "Aluminio", vel: 1.4, velGrueso: 1.15, esp: 1, nota: "Se corta más rápido que el acero; si vas lento deja mucha escoria. Altura exacta. Peligro: nunca cortes aluminio sobre una mesa de agua cerrada (hidrógeno)." },
  galvanizado: { nombre: "Lámina galvanizada", vel: 0.95, esp: 1, nota: "El zinc suelta humo tóxico: extracción obligatoria." },
}
// Factor de velocidad de un inversor genérico contra la tabla de producción de una antorcha de marca,
// según el espesor (mm). NO es dato de fabricante: sale de cortes reales sin rebaba.
//   · taller HETNA (Tlaxcala, dic 2026), inversor chino de 125 A, boquilla de 1.1 mm:
//       cal. 20 (0.9 mm) a 40 A → 3,500 mm/min;  cal. 12 (2.7 mm) a 50 A → 2,200 mm/min
//   · velocidades con las que ya cotizaban talleres (tabla de Precio al instante, 40–60 A):
//       3 mm → 2,500;  6 mm → 1,300;  10 mm → 800 mm/min  (0.45, 0.62 y 0.87 de la tabla de 45 A)
// Pocos puntos y de pocas máquinas: se afina conforme lleguen más cortes medidos.
export const FACTOR_TALLER: number[][] = [[3, 0.4], [6, 0.6], [10, 0.85]]
export const factorTaller = (esp: number) => interp(FACTOR_TALLER, esp)

export const FUENTES_PLASMA: Record<string, { nombre: string; vel: number; kerf: number; nota: string; taller?: boolean }> = {
  aire_calidad: { nombre: "Fuente de aire de marca (Hypertherm, Thermal Dynamics, Lincoln)", vel: 1, kerf: 1, nota: "Las velocidades de esta calculadora son las de producción de este tipo de antorcha." },
  aire_economica: { nombre: "Fuente económica / inversor genérico (CUT-60/80/120, LGK, Jasic, Lotos)", vel: 0.75, kerf: 1.2, taller: true, nota: "Velocidad de taller: en lámina delgada un inversor genérico corta limpio a menos de la mitad de la tabla de una antorcha de marca; en placa gruesa se le acerca. Usa consumibles originales de la antorcha (P80, SG-55, A141)." },
  alta_definicion: { nombre: "Alta definición (HPR, XPR, oxígeno)", vel: 1.2, kerf: 0.8, nota: "Corte casi sin bisel y canto apto para soldar; sigue la tabla de tu fuente." },
}
export const PRESETS_PLASMA: Preset[] = [45, 65, 85, 105, 125].map((a) => ({ id: `a${a}`, nombre: `${a} A`, valores: { amperaje: a } }))

const CAMPOS: Campo[] = [
  { k: "fuente", etiqueta: "Tipo de fuente", tipo: "opcion", opciones: opciones(FUENTES_PLASMA), inicial: "aire_calidad", seccion: "Máquina", maquina: true, basico: true, explica: "La fuente es la máquina de plasma (la caja con la antorcha). Las de marca cortan a la velocidad de tabla; las económicas (CUT-60, LGK) rinden como 75%, y la calculadora lo descuenta." },
  { k: "amperaje", etiqueta: "Amperaje de corte", tipo: "numero", unidad: "A", inicial: 65, seccion: "Máquina", maquina: true, basico: true, ayuda: "¿No sabes cuál poner? Abajo te decimos el recomendado para tu espesor.", explica: "Los amperes son la fuerza del arco: se ponen con la perilla de la fuente. Más amperes cortan más grueso y más rápido, pero con corte más ancho. La boquilla debe ser del mismo amperaje que pongas." },
  { k: "thc", etiqueta: "Control de altura (THC)", tipo: "opcion", opciones: [{ v: "si", t: "Sí, por voltaje de arco" }, { v: "no", t: "No (altura fija)" }], inicial: "si", seccion: "Máquina", maquina: true, explica: "El THC sube y baja la antorcha solo para mantener la distancia a la lámina midiendo el voltaje del arco. Si tu mesa no lo tiene, la altura se queda fija y la lámina debe estar bien plana." },
  { k: "material", etiqueta: "Material", tipo: "opcion", opciones: opciones(MAT_PLASMA), inicial: "acero_dulce", seccion: "Material", req: true, basico: true, explica: "El metal que vas a cortar. El plasma sólo corta metales que conducen electricidad." },
  { k: "espesor", etiqueta: "Espesor", tipo: "numero", unidad: "mm", inicial: 6, seccion: "Material", req: true, basico: true, explica: "El grueso de la lámina o placa. Puedes escribirlo en pulgadas (1/4\", 3/8\"). Calibre 16 ≈ 1.5 mm, calibre 14 ≈ 1.9 mm, calibre 11 ≈ 3 mm." },
  { k: "longitud_corte", etiqueta: "Largo total de corte", tipo: "numero", unidad: "m", seccion: "Trabajo", explica: "Los metros de corte de todas tus piezas (su perímetro). Sirve para estimar el tiempo." },
  { k: "perforaciones", etiqueta: "Perforaciones (contornos)", tipo: "numero", seccion: "Trabajo", explica: "Cuántas veces la antorcha tiene que atravesar la lámina para empezar un corte: una por cada pieza y una por cada agujero." },
]

// Amperaje recomendado: el más bajo cuya tabla cubre el espesor dentro de su zona de calidad
// (hasta 60% de su espesor máximo, donde todavía perfora bien). Menos amperes = kerf más fino,
// menos bisel y consumibles que duran más; más amperes sólo ganan velocidad.
export const amperajeRecomendado = (espEq: number): string => {
  const claves = Object.keys(TABLA).sort((a, b) => Number(a) - Number(b))
  for (const c of claves) {
    const t = TABLA[c]
    if (espEq <= t[t.length - 1][0] * 0.6) return c
  }
  return claves[claves.length - 1]
}

export const calcPlasma = (e: Entrada): Resultado => {
  const R = nuevo("Plasma CNC: velocidad y alturas")
  const M = MAT_PLASMA[txt(e.material)] || MAT_PLASMA.acero_dulce
  const F = FUENTES_PLASMA[txt(e.fuente)] || FUENTES_PLASMA.aire_calidad
  const A = num(e.amperaje)
  const esp = num(e.espesor)
  if (!A) R.faltan.push("Amperaje de tu fuente (A)")
  if (!esp) R.faltan.push("Espesor de la lámina (mm)")
  if (!A || !esp) return R
  const clave = masCercana(Object.keys(TABLA), A)
  if (Number(clave) !== A) R.supuestos.push(`Usé la tabla de ${clave} A (la más cercana a ${A} A).`)
  const tabla = TABLA[clave]
  const aj = AJUSTES[clave]
  const espEq = esp / M.esp
  const maxCalidad = tabla[tabla.length - 1][0] * M.esp
  // el aluminio corre ~1.4× el acero en lámina de 6 mm pero sólo ~1.15× de 12 mm para arriba (tablas Hypertherm)
  const velM = M.velGrueso === undefined ? M.vel : M.vel + (M.velGrueso - M.vel) * clamp((esp - 6) / 6, 0, 1)
  // fuente de marca: factor fijo. Inversor genérico: factor de taller, que depende del espesor
  const fV = (F.taller ? factorTaller(espEq) : F.vel) * factorVelocidad(e)
  let v = interp(tabla, espEq, 1, true) * velM * fV
  if (espEq > tabla[tabla.length - 1][0]) {
    const u = tabla[tabla.length - 1]
    v = u[1] * Math.pow(u[0] / espEq, 1.5) * velM * fV
  }
  // velocidad de catálogo (antorcha de marca) del mismo corte: el techo
  const vCatalogo = F.taller ? v / fV : 0
  // amperaje de más para lámina muy delgada: escala la velocidad al mínimo útil. Un inversor
  // genérico no gana velocidad por debajo de la tabla: ahí lo limita el arco, no el espesor.
  if (espEq < tabla[0][0]) {
    v = tabla[0][1] * (F.taller ? 1 : Math.min(2, tabla[0][0] / espEq)) * velM * fV
    R.avisos.push(`${fmt(esp, 1)} mm es delgado para ${clave} A: va a derretir la orilla. Baja el amperaje (30–45 A con boquilla fina) o sube la velocidad al máximo de tu máquina.`)
    R.confianza -= 15
  }
  const retardo = esp <= 3 ? 0.1 : esp <= 6 ? 0.3 : esp <= 10 ? 0.5 : esp <= 16 ? 0.8 : esp <= 25 ? 1.2 : 2
  const kerf = aj.kerf * F.kerf + esp * 0.03
  // las tablas de 65 y 85 A suben la perforación a 4.5 mm desde 12 mm de espesor
  const perforacion = (clave === "65" || clave === "85") && esp >= 12 ? 4.5 : aj.perforacion

  const b = bloque(R, "Corte")
  b.filas.push({ etiqueta: "Velocidad de corte", valor: `${fmt(v)} mm/min`, nota: F.taller ? "velocidad de taller, para empezar; ajusta ±15% según la escoria" : "ajusta ±15% según la escoria", destacado: true })
  if (F.taller && vCatalogo > v && espEq >= tabla[0][0]) b.filas.push({ etiqueta: "Máximo de catálogo", valor: `${fmt(vCatalogo)} mm/min`, nota: "antorcha de marca con consumibles nuevos: es el techo, no la meta" })
  if (F.taller) { R.supuestos.push("La velocidad para inversor genérico sale de cortes reales de taller (pocos puntos), no de una tabla de fabricante."); R.confianza -= 10 }
  b.filas.push({ etiqueta: "Altura de corte", valor: `${fmt(aj.corte, 1)} mm`, destacado: true })
  b.filas.push({ etiqueta: "Altura de perforación", valor: `${fmt(perforacion, 1)} mm`, nota: "2 a 3 veces la de corte" })
  b.filas.push({ etiqueta: "Retardo de perforación", valor: `${fmt(retardo, 1)} s` })
  // El voltaje de arco sube con el espesor: se ubica dentro del rango de la tabla según qué tan
  // grueso es el corte para ese amperaje (interpolación en escala logarítmica del espesor).
  const x0 = tabla[0][0]
  const xN = tabla[tabla.length - 1][0]
  const pos = clamp((Math.log(espEq) - Math.log(x0)) / (Math.log(xN) - Math.log(x0)), 0, 1)
  const voltEst = Math.round(aj.voltaje[0] + pos * (aj.voltaje[1] - aj.voltaje[0]))
  if (txt(e.thc) !== "no") b.filas.push({ etiqueta: "Voltaje de arco (THC)", valor: `≈ ${voltEst} V`, nota: `rango de tabla ${aj.voltaje[0]}–${aj.voltaje[1]} V; mide el real a la altura de corte y fija ese: sube 1–2 V por cada 0.1 mm más de altura. Con cartuchos SYNC (altura 3.2 mm) marca unos 15 V más` })
  b.filas.push({ etiqueta: "Ancho de corte (kerf)", valor: `${fmt(kerf, 1)} mm`, nota: "compénsalo en el CAM" })
  b.filas.push({ etiqueta: "Entrada (lead-in)", valor: esp <= 6 ? "arco o recta de 3–5 mm" : `recta de ${fmt(Math.min(esp, 15))} mm, perfora en el desperdicio` })
  if (esp > maxCalidad) {
    R.avisos.push(`${fmt(esp)} mm pasa del espesor de corte de calidad para ${clave} A en ${M.nombre} (≈ ${fmt(maxCalidad)} mm): será corte de separación, con escoria y bisel. Empieza desde el borde, no perfores.`)
    R.confianza -= 30
  } else if (esp > maxCalidad * 0.6) R.avisos.push("Espesor grueso: perfora en zona de desperdicio o arranca desde el borde; perforar grueso gasta rápido los consumibles.")

  // --- física del arco ---
  const potArco = (voltEst * A) / 1000 // kW = V × A
  const calor = (voltEst * A * 60) / v // J/mm = (V × A) ÷ velocidad
  const b3 = bloque(R, "Física del arco")
  b3.filas.push({ etiqueta: "Potencia del arco", valor: `≈ ${fmt(potArco, 1)} kW`, nota: `voltaje × amperaje (${voltEst} V × ${fmt(A)} A): tu instalación eléctrica debe dar eso más las pérdidas de la fuente` })
  b3.filas.push({ etiqueta: "Calor aportado", valor: `≈ ${fmt(calor)} J/mm`, nota: "potencia ÷ velocidad: entre más bajo, menos se pandea la lámina y menos zona afectada por el calor" })

  // --- qué amperaje conviene ---
  const recA = amperajeRecomendado(espEq)
  R.recomendacion = {
    titulo: "Amperaje recomendado para este espesor",
    nombre: `${recA} A, con boquilla y electrodo de ${recA} A`,
    porque: Number(recA) === Number(clave)
      ? "Es el amperaje más bajo que corta este espesor dentro de su zona de calidad: corte más fino, menos bisel y los consumibles duran más."
      : Number(recA) < Number(clave)
        ? `Con ${recA} A este espesor sale con corte más fino, menos bisel y los consumibles duran más. Con ${clave} A corta más rápido, pero con el corte más ancho. Si tu fuente no baja a ${recA} A, quédate con el tuyo.`
        : `Este espesor queda en el límite de ${clave} A: perfora con trabajo y deja más escoria. Con ${recA} A corta en su zona de calidad. Si tu fuente no llega a ${recA} A, usa su máximo, baja la velocidad y empieza desde la orilla.`,
    campos: { amperaje: Number(recA) },
    aplicada: Number(recA) === Number(clave),
    boton: `Calcular con ${recA} A`,
    tienda: { texto: `Ver consumibles de plasma (boquillas y electrodos de ${recA} A) en la tienda HETNA`, query: "plasma boquilla electrodo" },
  }

  const b2 = bloque(R, "Tu máquina")
  b2.filas.push({ etiqueta: "Consumibles", valor: aj.boquilla, nota: "escudo o guía de arrastre si cortas sin THC" })
  b2.filas.push({ etiqueta: "Aire", valor: aj.aire, nota: "seco y sin aceite: secador o filtro coalescente, si no los consumibles duran la mitad" })
  if (M.gas) b2.filas.push({ etiqueta: "Gas", valor: M.gas })
  const vida = Math.round((esp <= 6 ? 600 : esp <= 12 ? 350 : 200) * (F.vel >= 1 ? 1 : 0.6))
  b2.filas.push({ etiqueta: "Vida típica del electrodo", valor: `≈ ${fmt(vida)} perforaciones`, nota: "cámbialo cuando el hueco pase de 1 mm; la boquilla cuando el corte se abra" })

  const L = num(e.longitud_corte)
  const n = num(e.perforaciones) || 0
  if (L && L > 0) {
    const t = (((L * 1000) / v) * 1.1 + (n * (retardo + 1.5)) / 60) * factorTiempo(e)
    b.filas.push({ etiqueta: "Tiempo estimado", valor: minutos(t), nota: n ? `${n} perforaciones incluidas` : "sin perforaciones" })
    R.datos.tiempo_min = r(t, 2)
  }
  R.consejos.push("Escoria abajo en bolitas que se caen: vas lento. Escoria dura pegada con chispa hacia adelante: vas rápido. Bisel en un solo lado: revisa la boquilla y la altura.")
  if (M.nota) R.consejos.push(M.nota)
  R.consejos.push(F.nota)
  R.consejos.push("La tabla del fabricante de TU antorcha y consumibles manda; esto sirve para cotizar y arrancar.")
  R.consejos.push("Protección: careta o lentes para corte por plasma (sombra 5 a 8 según el amperaje; revisa el manual de tu fuente), guantes y ropa de algodón o cuero. El arco quema la vista aunque sólo lo veas de reojo.")
  R.datos = { ...R.datos, velocidad_mm_min: r(v), altura_corte: aj.corte, altura_perforacion: perforacion, retardo_s: retardo, kerf_mm: r(kerf, 1), voltaje: `${aj.voltaje[0]}-${aj.voltaje[1]}`, voltaje_estimado: voltEst, potencia_arco_kw: r(potArco, 1), calor_j_mm: r(calor), amperaje_recomendado: Number(recA), tabla_amperes: clave }
  R.confianza = clamp(R.confianza, 20, 100)
  return R
}

export const PLASMA: Calculadora = {
  id: "plasma",
  nombre: "Plasma CNC",
  proceso: "plasma",
  resumen: "Velocidad, alturas, retardo de perforación, voltaje para el THC, kerf, aire y consumibles de 30 a 125 A.",
  campos: CAMPOS,
  calcular: calcPlasma,
}
