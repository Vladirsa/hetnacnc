// Router CNC y fresadora: velocidades y avances profesionales.
// Modelo: carga de viruta por material y diámetro (fresa de carburo), velocidad
// de corte, límite de RPM y avance de la máquina, rigidez de la máquina,
// potencia (energía específica del material), par del spindle, adelgazamiento
// de viruta en desbaste adaptativo, deflexión de la fresa (viga en voladizo) y
// altura de cresta para punta bola.

import { factorFrenado, tiempoRecorrido } from "./movimiento"
import { type Calculadora, type Campo, type Entrada, type Preset, type Resultado, bloque, clamp, factorTiempo, fmt, interp, minutos, nuevo, num, opciones, r, txt } from "./comun"

// ---------- máquinas ----------
export type ClaseMaquina = { nombre: string; potencia_kw: number; rpm_min: number; rpm_max: number; avance_max: number; rigidez: number; nota: string; rpm_base?: number }
export const MAQUINAS_ROUTER: Record<string, ClaseMaquina> = {
  desktop: { nombre: "Desktop / 3018 (motor 775 o spindle 300–500 W)", potencia_kw: 0.3, rpm_min: 3000, rpm_max: 10000, avance_max: 1200, rigidez: 0.3, nota: "Máquina ligera: cortes poco profundos y fresas de 1 filo. Lo que la limita es la rigidez, no el spindle." },
  hobby: { nombre: "Hobby 6040 / 6090 con spindle 1.5 kW", potencia_kw: 1.5, rpm_min: 6000, rpm_max: 24000, avance_max: 3000, rigidez: 0.6, nota: "Rígida para madera y plásticos; aluminio sí, pero con pasadas de 0.3–0.5 mm y lubricación." },
  taller_pasos: { nombre: "Router 1325 de taller con motores a pasos (3–4.5 kW)", potencia_kw: 3.5, rpm_min: 6000, rpm_max: 24000, avance_max: 3000, rigidez: 0.9, nota: "Los motores a pasos pierden pasos si se les exige de más: el avance de corte seguro ronda 2,000–3,500 mm/min. Pon aquí el que de verdad usa tu máquina." },
  taller: { nombre: "Router 1325 / 1530 de taller con servos (3–4.5 kW)", potencia_kw: 3.5, rpm_min: 6000, rpm_max: 24000, avance_max: 8000, rigidez: 1, nota: "La máquina típica de taller en México: MDF, melamina, acrílico y ACM a buen ritmo." },
  industrial: { nombre: "Industrial con ATC (9–12 kW, HSD/Hiteco)", potencia_kw: 9, rpm_min: 6000, rpm_max: 24000, avance_max: 20000, rigidez: 1.3, nota: "Puedes cortar melamina de 18 mm de una pasada con fresa de compresión de 10–12 mm." },
  fresadora: { nombre: "Fresadora / VMC para metal (7.5 kW, 8,000 RPM)", potencia_kw: 7.5, rpm_min: 100, rpm_max: 8000, avance_max: 10000, rigidez: 2, rpm_base: 1500, nota: "Para acero e inoxidable: refrigerante, fresas de 4 filos y desbaste adaptativo." },
}
export const PRESETS_ROUTER: Preset[] = Object.entries(MAQUINAS_ROUTER).map(([id, m]) => ({
  id,
  nombre: m.nombre,
  valores: { maquina: id, potencia_kw: m.potencia_kw, rpm_min: m.rpm_min, rpm_max: m.rpm_max, avance_max: m.avance_max },
}))

// ---------- materiales ----------
type MatRouter = {
  nombre: string
  grupo: string
  cl: number[][] // [diámetro mm, carga mín, carga máx] mm por filo, carburo, máquina rígida (en tableros: fresa de compresión, tablas de Onsrud)
  vc: [number, number] // velocidad de corte m/min (carburo)
  doc: number // profundidad por pasada en perfil, en veces el diámetro, en un router
  /** Profundidad por pasada (en diámetros) cuando la máquina es lenta y la viruta sale delgada:
   *  la fuerza baja y se puede cortar más hondo. Calibrado con cortes reales de taller (dic 2026,
   *  fresa de compresión de 6 mm: MDF de 3 a 18 mm en una pasada; madera sólida en dos). */
  docLento?: number
  docFresadora?: number // lo mismo en una fresadora rígida (metales): un router no aguanta esa pasada
  u: number // energía específica J/mm³ (≈ Kc / 1000)
  filos: number // filos recomendados
  entrada: number // avance de entrada como fracción del avance
  lub?: string // lubricación / refrigeración
  nota: string
}
export const MAT_ROUTER: Record<string, MatRouter> = {
  mdf: { nombre: "MDF", grupo: "Madera y tableros", cl: [[3, 0.2, 0.28], [6, 0.3, 0.38], [10, 0.36, 0.43], [12, 0.42, 0.5]], vc: [300, 900], doc: 1, docLento: 3, u: 0.06, filos: 2, entrada: 0.35, nota: "Extracción de polvo obligatoria: el polvo de MDF es dañino. La fresa de compresión deja limpias las dos caras." },
  melamina: { nombre: "Melamina / aglomerado", grupo: "Madera y tableros", cl: [[3, 0.1, 0.15], [6, 0.28, 0.38], [10, 0.42, 0.52], [12, 0.52, 0.62]], vc: [300, 900], doc: 1, u: 0.07, filos: 2, entrada: 0.35, nota: "Para que no se astille la cara de arriba usa fresa de compresión; la primera pasada más profunda que la zona ascendente." },
  triplay: { nombre: "Triplay / contrachapado", grupo: "Madera y tableros", cl: [[3, 0.08, 0.13], [6, 0.23, 0.28], [10, 0.33, 0.42], [12, 0.43, 0.5]], vc: [300, 900], doc: 1, u: 0.06, filos: 2, entrada: 0.35, nota: "El pegamento desafila rápido las fresas HSS: mejor carburo. Compresión o downcut para que no se astille." },
  madera_blanda: { nombre: "Madera blanda (pino, cedro, caobilla)", grupo: "Madera y tableros", cl: [[3, 0.1, 0.15], [6, 0.25, 0.3], [10, 0.35, 0.45], [12, 0.45, 0.53]], vc: [300, 900], doc: 1, docLento: 1.6, u: 0.04, filos: 2, entrada: 0.35, nota: "Corta a favor de la veta cuando puedas. Si se 'pela', usa downcut en la última pasada." },
  madera_dura: { nombre: "Madera dura (encino, parota, nogal, maple)", grupo: "Madera y tableros", cl: [[3, 0.08, 0.13], [6, 0.2, 0.25], [10, 0.3, 0.38], [12, 0.4, 0.48]], vc: [300, 800], doc: 0.75, docLento: 1.6, u: 0.09, filos: 2, entrada: 0.3, nota: "Se quema si el avance es bajo: no bajes el avance, baja las RPM." },
  bambu: { nombre: "Bambú laminado", grupo: "Madera y tableros", cl: [[3, 0.07, 0.11], [6, 0.18, 0.23], [10, 0.25, 0.33], [12, 0.33, 0.42]], vc: [300, 800], doc: 0.7, u: 0.1, filos: 2, entrada: 0.3, nota: "Muy abrasivo por la sílice: fresas de carburo y espera menos vida de filo." },
  acrilico: { nombre: "Acrílico fundido (cast)", grupo: "Plásticos", cl: [[3, 0.12, 0.18], [6, 0.2, 0.27], [10, 0.25, 0.3], [12, 0.3, 0.38]], vc: [150, 350], doc: 0.5, u: 0.1, filos: 1, entrada: 0.3, lub: "aire a presión", nota: "Fresa de 1 filo (O-flute) pulida. Si ves plástico fundido pegado, sube el avance o baja RPM. Para canto cristal: fresa O-flute nueva y una pasada de acabado de 0.2 mm." },
  acrilico_extruido: { nombre: "Acrílico extruido", grupo: "Plásticos", cl: [[3, 0.08, 0.1], [6, 0.15, 0.2], [10, 0.22, 0.28], [12, 0.25, 0.3]], vc: [120, 300], doc: 0.5, u: 0.1, filos: 1, entrada: 0.3, lub: "aire a presión", nota: "Se funde más fácil que el fundido: viruta grande, RPM moderadas y aire. Sujeta bien, tiende a vibrar." },
  policarbonato: { nombre: "Policarbonato", grupo: "Plásticos", cl: [[3, 0.08, 0.12], [6, 0.18, 0.25], [10, 0.22, 0.28], [12, 0.25, 0.32]], vc: [150, 400], doc: 0.6, u: 0.11, filos: 1, entrada: 0.3, lub: "aire a presión", nota: "Corta muy bien con router (mal con láser). Fresa de 1 filo; no dejes que la viruta se reenrolle en la fresa." },
  pvc_espumado: { nombre: "PVC espumado (Sintra, Trovicel)", grupo: "Plásticos", cl: [[3, 0.08, 0.13], [6, 0.18, 0.25], [10, 0.25, 0.33], [12, 0.3, 0.38]], vc: [150, 400], doc: 1, u: 0.05, filos: 1, entrada: 0.35, nota: "Fresa de 1 filo para que la viruta salga y no se funda. Cuidado con el polvo: ventilación." },
  pvc_rigido: { nombre: "PVC rígido", grupo: "Plásticos", cl: [[3, 0.07, 0.11], [6, 0.15, 0.22], [10, 0.2, 0.28], [12, 0.25, 0.33]], vc: [120, 300], doc: 0.6, u: 0.09, filos: 1, entrada: 0.3, nota: "Frágil en frío: no fuerces la entrada. 1 filo, RPM moderadas." },
  hdpe: { nombre: "HDPE / Nylon / UHMW / POM", grupo: "Plásticos", cl: [[3, 0.08, 0.13], [6, 0.18, 0.25], [10, 0.25, 0.33], [12, 0.3, 0.38]], vc: [150, 400], doc: 0.75, u: 0.05, filos: 1, entrada: 0.3, nota: "Plásticos que se funden: carga de viruta alta, RPM moderadas y buena evacuación. Nylon absorbe humedad y cambia de medida." },
  petg: { nombre: "PET-G / PET lámina", grupo: "Plásticos", cl: [[3, 0.08, 0.1], [6, 0.15, 0.2], [10, 0.2, 0.26], [12, 0.25, 0.3]], vc: [120, 300], doc: 0.5, u: 0.1, filos: 1, entrada: 0.3, lub: "aire a presión", nota: "Se pega a la fresa si va lento: 1 filo y avance alto. Deja la película protectora puesta." },
  corian: { nombre: "Superficie sólida (Corian, Krion)", grupo: "Plásticos", cl: [[3, 0.06, 0.1], [6, 0.15, 0.2], [10, 0.2, 0.28], [12, 0.25, 0.33]], vc: [200, 500], doc: 0.5, u: 0.15, filos: 2, entrada: 0.3, nota: "Polvo muy abrasivo: carburo y extracción. Baja las RPM si huele a quemado." },
  g10: { nombre: "Fibra de vidrio (G10 / FR4 / PCB)", grupo: "Compuestos", cl: [[3, 0.04, 0.06], [6, 0.08, 0.12], [10, 0.1, 0.15], [12, 0.12, 0.18]], vc: [150, 300], doc: 0.5, u: 0.2, filos: 2, entrada: 0.25, nota: "El polvo de vidrio destruye los rodamientos y los pulmones: extracción y mascarilla. Fresas de diamante o carburo; cuenta con que duran poco." },
  carbono: { nombre: "Fibra de carbono", grupo: "Compuestos", cl: [[3, 0.03, 0.05], [6, 0.06, 0.1], [10, 0.08, 0.12], [12, 0.1, 0.15]], vc: [120, 250], doc: 0.4, u: 0.2, filos: 2, entrada: 0.25, nota: "Polvo conductor y peligroso: corta en húmedo o con extracción sellada. Fresas de diamante (PCD) o carburo recubierto; compresión para que no delamine." },
  acm: { nombre: "ACM (aluminio compuesto, Alucobond)", grupo: "Metales", cl: [[3, 0.05, 0.08], [6, 0.1, 0.15], [10, 0.13, 0.18], [12, 0.15, 0.2]], vc: [200, 500], doc: 1, u: 0.12, filos: 1, entrada: 0.3, nota: "Para doblar ACM usa fresa en V de 90° o 135° dejando 0.3–0.5 mm de material (la piel de abajo)." },
  aluminio: { nombre: "Aluminio (6061, 5052)", grupo: "Metales", cl: [[3, 0.025, 0.04], [6, 0.05, 0.08], [10, 0.07, 0.1], [12, 0.08, 0.12]], vc: [150, 400], doc: 0.2, docFresadora: 0.5, u: 0.7, filos: 1, entrada: 0.2, lub: "alcohol, niebla o WD-40 + aire", nota: "Fresa de 1 filo pulida (2–3 filos en fresadora rígida). Entrada siempre en rampa o hélice, nunca vertical. Si la viruta se pega a la fresa (built-up edge): más lubricación y más avance." },
  laton: { nombre: "Latón", grupo: "Metales", cl: [[3, 0.02, 0.03], [6, 0.04, 0.06], [10, 0.05, 0.08], [12, 0.06, 0.09]], vc: [100, 250], doc: 0.15, docFresadora: 0.5, u: 1.2, filos: 2, entrada: 0.2, nota: "Corta limpio y seco; fresa de 2 filos sin ángulo de desprendimiento agresivo para que no 'jale'." },
  cobre: { nombre: "Cobre", grupo: "Metales", cl: [[3, 0.015, 0.025], [6, 0.03, 0.05], [10, 0.04, 0.06], [12, 0.05, 0.07]], vc: [55, 85], doc: 0.12, docFresadora: 0.5, u: 2, filos: 2, entrada: 0.2, lub: "aceite de corte", nota: "Pegajoso y blando: fresa afilada, lubricación y avance constante para que no se embarre." },
  acero_dulce: { nombre: "Acero dulce (1018, A36)", grupo: "Metales", cl: [[3, 0.01, 0.02], [6, 0.02, 0.04], [10, 0.03, 0.05], [12, 0.04, 0.06]], vc: [75, 150], doc: 0.05, docFresadora: 0.5, u: 3, filos: 4, entrada: 0.15, lub: "refrigerante soluble", nota: "Un router de madera normalmente NO tiene rigidez para acero. Es para fresadora con refrigerante y fresa de 4 filos." },
  inoxidable: { nombre: "Acero inoxidable (304, 316)", grupo: "Metales", cl: [[3, 0.01, 0.015], [6, 0.02, 0.03], [10, 0.025, 0.04], [12, 0.03, 0.05]], vc: [40, 90], doc: 0.04, docFresadora: 0.4, u: 4, filos: 4, entrada: 0.12, lub: "refrigerante soluble abundante", nota: "Se endurece si la fresa roza: nunca bajes la carga de viruta. Fresa recubierta (AlTiN), 4 filos, refrigerante." },
  espuma: { nombre: "Espuma XPS / PU / foam de modelado", grupo: "Espumas y otros", cl: [[3, 0.15, 0.25], [6, 0.3, 0.5], [10, 0.45, 0.7], [12, 0.5, 0.8]], vc: [300, 1000], doc: 2, u: 0.005, filos: 2, entrada: 0.5, nota: "Puedes cortar profundo y rápido; el límite suele ser el avance máximo de la máquina. Fresas largas de 2 filos." },
  cera: { nombre: "Cera de modelado / mecanizado", grupo: "Espumas y otros", cl: [[3, 0.1, 0.18], [6, 0.2, 0.35], [10, 0.3, 0.5], [12, 0.35, 0.55]], vc: [200, 600], doc: 1.5, u: 0.02, filos: 2, entrada: 0.5, nota: "Ideal para probar programas 3D antes de cortar el material bueno." },
  yeso_mdf_pintado: { nombre: "MDF pintado / laqueado", grupo: "Espumas y otros", cl: [[3, 0.08, 0.12], [6, 0.2, 0.26], [10, 0.3, 0.38], [12, 0.38, 0.48]], vc: [300, 800], doc: 0.8, u: 0.07, filos: 2, entrada: 0.3, nota: "Downcut o compresión para que la pintura no se descascare en la orilla." },
}

export const TIPOS_FRESA: Record<string, { nombre: string; cl: number; doc: number; nota?: string }> = {
  upcut: { nombre: "Espiral ascendente (upcut)", cl: 1, doc: 1 },
  downcut: { nombre: "Espiral descendente (downcut)", cl: 1, doc: 0.6, nota: "Downcut empuja la viruta hacia abajo: pasadas más someras para que no se acumule." },
  compresion: { nombre: "Compresión", cl: 1, doc: 1, nota: "La primera pasada debe ser más profunda que la parte ascendente de la fresa (3–5 mm) para que ambas caras queden limpias." },
  recta: { nombre: "Recta (2 filos)", cl: 0.9, doc: 0.8 },
  un_filo: { nombre: "Un filo / O-flute", cl: 1, doc: 1 },
  bola: { nombre: "Punta bola (3D)", cl: 0.8, doc: 0.5 },
  v: { nombre: "Punta en V (grabado)", cl: 0.5, doc: 1 },
  planeadora: { nombre: "Planeadora / surfacing", cl: 0.9, doc: 0.1 },
  desbaste: { nombre: "Desbaste (rougher, dientes de sierra)", cl: 1.2, doc: 1.5, nota: "Rompe la viruta: admite más profundidad y avance, pero deja acabado rugoso." },
}
export const MATERIAL_FRESA: Record<string, { nombre: string; vc: number; cl: number; E: number }> = {
  carburo: { nombre: "Carburo (sólido)", vc: 1, cl: 1, E: 600000 },
  carburo_rec: { nombre: "Carburo recubierto (AlTiN, DLC, diamante)", vc: 1.25, cl: 1.05, E: 600000 },
  hss: { nombre: "HSS (acero rápido)", vc: 0.5, cl: 0.8, E: 210000 },
}
export const OPERACIONES: Record<string, { nombre: string; ae: number; doc: number; cl: number; nota?: string }> = {
  perfil: { nombre: "Cortar piezas (contorno o ranura a todo el ancho)", ae: 1, doc: 1, cl: 1 },
  cajeado: { nombre: "Cajear o vaciar (2.5D: cajas, bolsillos, rebajes)", ae: 0.45, doc: 1, cl: 1 },
  adaptativo: { nombre: "Desbaste adaptativo / HSM (trocoidal)", ae: 0.15, doc: 2, cl: 1, nota: "Poco ancho y mucha profundidad: usa toda la longitud de corte, la fresa dura más y la máquina sufre menos." },
  desbaste_3d: { nombre: "Tallado 3D: desbaste (quitar el grueso del relieve)", ae: 0.4, doc: 1, cl: 1, nota: "El desbaste deja 0.5–1 mm de material sobre el relieve; después se pasa la punta bola para el acabado." },
  acabado: { nombre: "Tallado 3D: acabado con punta bola (relieves, moldes)", ae: 0.1, doc: 0.2, cl: 0.8 },
  grabado_v: { nombre: "Grabado y tallado en V (letras, V-carve, biseles)", ae: 0.5, doc: 1, cl: 0.5 },
  acabado_pared: { nombre: "Pasada de acabado en pared", ae: 0.05, doc: 3, cl: 0.7, nota: "Deja 0.2–0.5 mm en el desbaste y quítalos de una pasada a toda la profundidad." },
  planeado: { nombre: "Planear la cama o la pieza", ae: 0.7, doc: 0.05, cl: 0.8 },
}

const CAMPOS: Campo[] = [
  { k: "maquina", etiqueta: "Tipo de máquina", tipo: "opcion", opciones: opciones(MAQUINAS_ROUTER), seccion: "Máquina", maquina: true, ayuda: "Elige la tuya (o una típica arriba). Sin elegir, suponemos un router de taller.", explica: "Cada máquina aguanta distinto: una de escritorio corta poco a poco; una de taller corta más hondo y más rápido. Elige la que más se parezca a la tuya y la calculadora se ajusta sola." },
  { k: "potencia_kw", etiqueta: "Potencia del spindle", tipo: "numero", unidad: "kW", seccion: "Máquina", maquina: true, ayuda: "La nominal; los spindles chinos la dan a sus RPM máximas.", explica: "El spindle es el motor que hace girar la fresa. Su potencia viene en la placa del motor o del variador (1.5 kW, 2.2 kW, 3 kW…)." },
  { k: "rpm_min", etiqueta: "RPM mínimas", tipo: "numero", seccion: "Máquina", maquina: true, explica: "Las vueltas por minuto más bajas a las que tu spindle gira estable. En spindles con variador suelen ser 6,000." },
  { k: "rpm_max", etiqueta: "RPM máximas", tipo: "numero", seccion: "Máquina", maquina: true, explica: "Las vueltas por minuto más altas de tu spindle. Lo normal en router es 18,000 o 24,000." },
  { k: "avance_max", etiqueta: "Avance máximo de corte", tipo: "numero", unidad: "mm/min", seccion: "Máquina", maquina: true, explica: "Lo más rápido que tu máquina puede moverse cortando sin perder pasos. Si no lo sabes, deja el de la máquina típica." },
  { k: "material", etiqueta: "Material", tipo: "opcion", opciones: opciones(MAT_ROUTER), inicial: "mdf", seccion: "Material", req: true, basico: true, explica: "Lo que vas a cortar. Cada material pide su propia velocidad: la madera aguanta ir rápido, el acrílico se funde si vas lento y el aluminio necesita pasadas delgadas." },
  { k: "espesor", etiqueta: "Espesor o profundidad total", tipo: "numero", unidad: "mm", inicial: 18, seccion: "Material", basico: true, explica: "Qué tan grueso es tu material si lo vas a atravesar, o qué tan hondo quieres llegar si es una caja o un relieve. Puedes escribirlo en pulgadas (3/4\")." },
  { k: "operacion", etiqueta: "¿Qué vas a hacer?", tipo: "opcion", opciones: opciones(OPERACIONES), inicial: "perfil", seccion: "Trabajo", basico: true, explica: "Cortar piezas = recortar la figura de lado a lado. Cajear = vaciar una zona sin atravesar (2.5D). Tallado 3D = relieves y figuras con curvas: primero desbaste, luego acabado. Grabado en V = letras y adornos con fresa en punta." },
  { k: "diametro", etiqueta: "Diámetro de la fresa", tipo: "numero", unidad: "mm", inicial: 6, seccion: "Fresa", req: true, explica: "El ancho de la fresa (cortador). Viene grabado en el zanco o en su empaque. Las más comunes: 1/8\" (3.175 mm), 6 mm o 1/4\" (6.35 mm)." },
  { k: "filos", etiqueta: "Filos", tipo: "numero", inicial: 2, min: 1, max: 8, seccion: "Fresa", explica: "Cuántas navajas tiene la fresa; cuéntalas viendo la punta. Plásticos y aluminio: 1 filo. Madera: 2 filos. Acero: 4 filos." },
  { k: "tipo_fresa", etiqueta: "Tipo de fresa", tipo: "opcion", opciones: opciones(TIPOS_FRESA), inicial: "upcut", seccion: "Fresa", explica: "Upcut saca la viruta hacia arriba (corta limpio por abajo). Downcut la empuja hacia abajo (deja limpia la cara de arriba). Compresión deja limpias las dos caras en tableros. Punta bola es para relieves 3D y la V para letras." },
  { k: "angulo_v", etiqueta: "Ángulo de la fresa en V", tipo: "numero", unidad: "°", inicial: 90, min: 20, max: 150, seccion: "Fresa", si: { k: "tipo_fresa", v: "v" }, explica: "El ángulo de la punta: 60° para letra chica y detalle fino, 90° para letra grande y biseles. Viene en el empaque de la fresa." },
  { k: "ancho_v", etiqueta: "Ancho de línea que quieres", tipo: "numero", unidad: "mm", seccion: "Fresa", basico: true, si: { k: "tipo_fresa", v: "v" }, ayuda: "Vacío = la mitad del diámetro de la fresa.", explica: "El trazo más ancho de tu letra o dibujo. Con una fresa en V, entre más hondo bajas, más ancha queda la línea: la calculadora te dice a qué profundidad da ese ancho." },
  { k: "material_fresa", etiqueta: "Material de la fresa", tipo: "opcion", opciones: opciones(MATERIAL_FRESA), inicial: "carburo", seccion: "Fresa", explica: "Casi todas las fresas de router son de carburo (más duro, dura más). HSS es acero rápido: más barato y se desafila antes." },
  { k: "tope_controladora", etiqueta: "Velocidad máxima en tu controladora", tipo: "numero", unidad: "mm/min", seccion: "Máquina", maquina: true, basico: true, ayuda: "Opcional. Con este dato te decimos cuánto margen tiene tu máquina.", explica: "El tope de velocidad que tiene configurado el programa que mueve tu máquina. Dónde verlo (no cambies nada, sólo copia el número del eje X): en Mach3, menú Config → Motor Tuning → «Velocity». En GRBL (Candle, UGS), escribe $$ y busca $110. En Mach4, Configure → Control → Motors → «Velocity». En NK105 o DSP de mando, Menú → Parámetros de máquina → velocidad máxima. En LinuxCNC es MAX_VELOCITY, en mm por segundo: multiplícalo por 60." },
  { k: "aceleracion", etiqueta: "Aceleración en tu controladora", tipo: "numero", unidad: "mm/s²", seccion: "Máquina", maquina: true, basico: true, ayuda: "Opcional. Sirve para saber cuánto frena tu máquina en las esquinas.", explica: "Qué tan rápido arranca y frena la máquina. Dónde verlo: en Mach3, Config → Motor Tuning → «Acceleration». En GRBL, escribe $$ y busca $120. En Mach4, en la misma pantalla de Motors. Con poca aceleración las piezas chicas o muy caladas tardan más de lo calculado, porque la máquina casi nunca alcanza su avance." },
  { k: "programa", etiqueta: "¿Qué programa usas para hacer tus trayectorias?", tipo: "opcion", opciones: [{ v: "ninguno", t: "No sé / otro" }, { v: "aspire", t: "Aspire / VCarve (Vectric)" }, { v: "artcam", t: "ArtCAM" }, { v: "rhinocam", t: "RhinoCAM" }], inicial: "ninguno", seccion: "Tu programa", maquina: true, basico: true, explica: "El programa donde eliges la fresa y generas el recorrido (el CAM). Si lo eliges, te damos el resultado con los mismos nombres de las casillas de ese programa, listo para copiar." },
  { k: "unidades_cam", etiqueta: "Unidades de avance en tu programa", tipo: "opcion", opciones: [{ v: "mm_s", t: "mm por segundo (mm/s)" }, { v: "mm_min", t: "mm por minuto (mm/min)" }], inicial: "mm_s", seccion: "Tu programa", maquina: true, basico: true, si: { k: "programa", v: ["aspire", "artcam"] }, explica: "Mira en la ventana de la herramienta de tu programa qué dice junto al avance: mm/s o mm/min. Es importante: 2,300 mm/min son 38 mm/s. Si escribes 2,300 donde el programa espera mm/s, le pides a la máquina 60 veces más." },
  { k: "voladizo", etiqueta: "Largo fuera del collet (voladizo)", tipo: "numero", unidad: "mm", inicial: 25, seccion: "Fresa", ayuda: "Para calcular cuánto se flexiona la fresa. Pon lo mínimo que te permita la pieza.", explica: "Cuánto sobresale la fresa de la boquilla (collet) que la aprieta. Entre más larga quede, más se dobla y vibra." },
  { k: "paso_pct", etiqueta: "Paso lateral (stepover)", tipo: "numero", unidad: "% del diámetro", seccion: "Corte", ayuda: "Vacío = el típico de la operación.", explica: "Cuánto se recorre la fresa de lado entre una pasada y la siguiente al vaciar o tallar. 40% en desbaste; 8–10% en acabado 3D para que quede liso." },
  { k: "longitud_corte", etiqueta: "Largo total de corte (para el tiempo)", tipo: "numero", unidad: "m", seccion: "Corte", explica: "Los metros que la fresa va a recorrer cortando (el perímetro de todas tus piezas). Tu programa de diseño o CAM te lo da. Sirve para estimar el tiempo." },
]

// Ronda 11 (Lupita): la calculadora y "Revisar mis parámetros" daban rangos distintos
// para la misma fresa y material. Las dos usan ahora esta función.
export const rangoCargaViruta = (o: { material?: string; diametro: number; filos: number; maquina?: string; tipo_fresa?: string; material_fresa?: string; operacion?: string }) => {
  const M = MAT_ROUTER[o.material || ""] || MAT_ROUTER.mdf
  const mq = MAQUINAS_ROUTER[o.maquina || ""] || MAQUINAS_ROUTER.taller
  const T = TIPOS_FRESA[o.tipo_fresa || ""] || TIPOS_FRESA.upcut
  const MF = MATERIAL_FRESA[o.material_fresa || ""] || MATERIAL_FRESA.carburo
  const OP = OPERACIONES[o.operacion || ""] || OPERACIONES.perfil
  const D = o.diametro, Z = o.filos
  let clMin = interp(M.cl, D, 1)
  let clMax = interp(M.cl, D, 2)
  if (D < M.cl[0][0]) {
    clMin = (M.cl[0][1] * D) / M.cl[0][0]
    clMax = (M.cl[0][2] * D) / M.cl[0][0]
  }
  const fRig = clamp(0.5 + 0.5 * mq.rigidez, 0.5, 1.25)
  // En tableros la tabla es de fresa de compresión; Onsrud da para espirales simples (upcut, downcut, recta)
  // más o menos la mitad de carga por filo en el mismo diámetro.
  const fTablero = M.grupo === "Madera y tableros" && ["upcut", "downcut", "recta", "un_filo"].includes(o.tipo_fresa || "upcut") && M !== MAT_ROUTER.madera_blanda && M !== MAT_ROUTER.madera_dura ? 0.55 : 1
  const factor = fRig * T.cl * MF.cl * OP.cl * fTablero * (Z >= 3 && M.u < 0.5 ? 0.85 : 1)
  return { clMin: clMin * factor, clMax: clMax * factor }
}

// Ronda 11 (Irene, Lupita): al cambiar de MDF a acrílico el espesor se quedaba en 18 mm.
export const ESPESOR_TIPICO: Record<string, number> = {
  mdf: 18, melamina: 16, triplay: 15, madera_blanda: 19, madera_dura: 19, bambu: 19, acrilico: 6, acrilico_extruido: 3,
  policarbonato: 6, pvc_espumado: 6, pvc_rigido: 3, hdpe: 12, petg: 2, corian: 12, carbono: 2, acm: 3, aluminio: 3,
  laton: 3, cobre: 3, acero_dulce: 3, inoxidable: 2, espuma: 50, cera: 25, yeso_mdf_pintado: 18,
}

// ---------- qué fresa usar ----------
// El taller nuevo no sabe qué cortador pedir: de material + trabajo + espesor + máquina
// sale UNA fresa concreta (tipo, diámetro, filos) con su porqué. Reglas de catálogo de
// fabricantes (Onsrud, Amana, Vortex): compresión en tableros que se atraviesan, O-flute
// en plásticos y aluminio, punta bola en relieves, V en letras; el diámetro sube cuando
// el espesor pasa de ~4 veces el diámetro (el largo de filo normal de una fresa).
export type FresaRecomendada = { nombre: string; porque: string; busqueda: string; campos: Record<string, string | number> }
const MEDIDAS_FRESA = [3.175, 4, 6, 8, 10, 12]
const TABLEROS = ["mdf", "melamina", "triplay", "yeso_mdf_pintado"]
const medidaFresa = (D: number) => (D === 3.175 ? '1/8" (3.175 mm)' : D === 6 ? '6 mm (o 1/4")' : D === 12 ? '12 mm (o 1/2")' : `${D} mm`)
export const recomendarFresa = (o: { material?: string; operacion?: string; espesor?: number; maquina?: string }): FresaRecomendada => {
  const matId = MAT_ROUTER[o.material || ""] ? (o.material as string) : "mdf"
  const M = MAT_ROUTER[matId]
  const mq = MAQUINAS_ROUTER[o.maquina || ""] || MAQUINAS_ROUTER.taller
  const op = OPERACIONES[o.operacion || ""] ? (o.operacion as string) : "perfil"
  const esp = o.espesor && o.espesor > 0 ? o.espesor : ESPESOR_TIPICO[matId] ?? 6
  const ligera = mq.rigidez < 0.5
  const fresadora = mq.rigidez >= 1.5
  // el collet de una máquina chica (ER11) no pasa de 6–7 mm de zanco
  const maxD = mq.rigidez < 1 ? 6 : 12
  let tipo = "upcut"
  let D = ligera ? 3.175 : 6
  let filos = 2
  let mf = "carburo"
  let angulo: number | undefined
  let porque = ""
  if (op === "planeado") {
    tipo = "planeadora"
    D = ligera ? 12 : 25
    porque = "Una planeadora (surfacing) es ancha y corta apenas unas décimas: deja la cama o el tablón parejo en pocas pasadas."
  } else if (op === "grabado_v") {
    tipo = "v"
    angulo = 60
    porque = "Las letras y adornos se tallan con fresa en V: la punta hace el trazo fino y, entre más baja, más ancho corta. 60° para letra chica y detalle; 90° para letra grande y biseles."
  } else if (op === "acabado") {
    tipo = "bola"
    porque = "La punta redonda (bola) sigue las curvas del relieve sin dejar escalones. Más chica = más detalle pero más tiempo; 6 mm es el punto medio para relieves y moldes."
  } else {
    const atraviesa = op === "perfil" || op === "acabado_pared"
    if (matId === "aluminio" || matId === "acm") {
      if (fresadora && matId === "aluminio") {
        filos = 3
        D = 10
        porque = "En fresadora rígida el aluminio se corta con fresa de 3 filos pulida, sin recubrimiento de titanio (AlTiN), porque se le pega el aluminio."
      } else {
        tipo = "un_filo"
        filos = 1
        D = ligera ? 3.175 : matId === "acm" ? 4 : 6
        porque = "Un solo filo pulido (O-flute) deja espacio para que la viruta salga: en aluminio es lo que evita que se pegue a la fresa y la rompa."
      }
    } else if (matId === "laton" || matId === "cobre") {
      porque = "Fresa de carburo de 2 filos bien afilada: corta limpio latón y cobre sin jalar la pieza."
    } else if (matId === "acero_dulce" || matId === "inoxidable") {
      filos = 4
      mf = "carburo_rec"
      D = fresadora ? 10 : 6
      porque = "El acero pide fresa de 4 filos de carburo recubierto (AlTiN) y refrigerante. Es trabajo de fresadora: en un router de madera la fresa vibra y se rompe."
    } else if (M.grupo === "Plásticos" && matId !== "corian") {
      tipo = "un_filo"
      filos = 1
      D = esp <= 3 || ligera ? 3.175 : 6
      porque = "Los plásticos se funden si la viruta no sale rápido. La fresa de 1 filo (O-flute) saca viruta grande y deja el canto limpio, casi transparente en acrílico."
    } else if (M.grupo === "Compuestos") {
      tipo = ligera ? "upcut" : "compresion"
      mf = "carburo_rec"
      porque = "La fibra de vidrio y de carbono lijan la fresa: carburo recubierto (diamante o DLC). La de compresión aprieta las capas para que no se deshojen."
    } else if (TABLEROS.includes(matId)) {
      if (ligera) porque = "En una máquina de escritorio conviene una fresa chica de espiral ascendente: saca la viruta y no exige rigidez. Corta en varias pasadas."
      else if (atraviesa && esp >= 12) {
        tipo = "compresion"
        porque = "La fresa de compresión corta hacia abajo en la cara de arriba y hacia arriba en la de abajo: el tablero sale sin astillas por los dos lados, que es lo que pide la melamina y el MDF que se atraviesan."
      } else if (matId === "melamina" || matId === "yeso_mdf_pintado" || atraviesa) {
        tipo = "downcut"
        porque = "La espiral descendente (downcut) empuja la viruta hacia abajo y deja limpia la cara de arriba, la que se ve: no astilla el laminado ni la pintura."
      } else porque = "Para vaciar cajas la espiral ascendente (upcut) saca la viruta del hueco; si la cara de arriba se astilla, termina con una pasada de downcut."
    } else if (M.grupo === "Espumas y otros") {
      D = ligera ? 6 : esp > 40 ? 12 : 6
      porque = "La espuma y la cera no oponen resistencia: fresa de 2 filos de espiral ascendente, larga si el bloque es grueso, y a buen avance."
    } else porque = "En madera maciza la espiral ascendente (upcut) de 2 filos saca bien la viruta y corta fresco. Si la orilla de arriba se astilla, usa downcut en la última pasada."
    if (op === "desbaste_3d") porque = "Para quitar el grueso de un relieve se usa una fresa recta de espiral (no la de bola): quita material rápido y deja 0.5–1 mm para el acabado. " + porque
    // largo de filo: una fresa normal corta ~4 veces su diámetro
    if (atraviesa) while (esp > 4 * D && D < maxD) D = MEDIDAS_FRESA[MEDIDAS_FRESA.indexOf(D) + 1] ?? maxD
    if (atraviesa && esp > 4.5 * D) porque += ` Tu material (${fmt(esp, 1)} mm) es más grueso que el filo de una fresa normal de ${fmt(D, 3)} mm: pídela de filo largo (${fmt(Math.ceil(esp + 2))} mm de corte o más).`
  }
  D = Math.min(D, op === "planeado" ? 25 : maxD)
  const NOMBRE: Record<string, string> = {
    upcut: "de espiral ascendente (upcut)", downcut: "de espiral descendente (downcut)", compresion: "de compresión", un_filo: "de 1 filo (O-flute)",
    bola: "punta bola", v: `en V de ${angulo ?? 90}°`, planeadora: "planeadora (surfacing)",
  }
  const CORTO: Record<string, string> = { upcut: "", downcut: "downcut", compresion: "compresion", un_filo: "1 filo", bola: "bola", v: "v", planeadora: "planeadora" }
  const nombre = `Fresa ${NOMBRE[tipo]} de ${medidaFresa(D)}${tipo === "un_filo" ? "" : `, ${filos} filos`}, de ${mf === "carburo_rec" ? "carburo recubierto" : "carburo"}`
  const campos: Record<string, string | number> = { tipo_fresa: tipo, diametro: D, filos, material_fresa: mf }
  if (angulo) campos.angulo_v = angulo
  return { nombre, porque, busqueda: `fresa ${CORTO[tipo]} ${D} mm`.replace(/\s+/g, " ").trim(), campos }
}

// Ronda 12 (Lupita, Elena): el "rango ideal" mostraba avances que la máquina no alcanza.
// Se recorta al tope de la máquina y se dice que es el tope.
export const rangoIdeal = (min: number, max: number, tope: number) => {
  const t = Number.isFinite(tope) && tope > 0 ? tope : Infinity
  return { min: Math.min(min, t), max: Math.min(max, t), recortado: max > t }
}
const rangoIdealTexto = (min: number, max: number, tope: number) => {
  const g = rangoIdeal(min, max, tope)
  if (g.min >= g.max) return `tu máquina llega a ${fmt(g.max)} mm/min (menos que el ideal)`
  return `rango ideal ${fmt(g.min)}–${fmt(g.max)}${g.recortado ? " (hasta el tope de tu máquina)" : ""}`
}

export const calcRouter = (e: Entrada): Resultado => {
  const R = nuevo("Router CNC: velocidades y avances")
  const mq = MAQUINAS_ROUTER[txt(e.maquina)] || MAQUINAS_ROUTER.taller
  // Ronda 12: ya no se preselecciona el router de taller; si no eligen máquina se dice qué supusimos
  if (!MAQUINAS_ROUTER[txt(e.maquina)]) R.supuestos.push(`No elegiste máquina: supuse ${mq.nombre}. Elige la tuya arriba para afinar.`)
  const M = MAT_ROUTER[txt(e.material)] || MAT_ROUTER.mdf
  const T = TIPOS_FRESA[txt(e.tipo_fresa)] || TIPOS_FRESA.upcut
  const MF = MATERIAL_FRESA[txt(e.material_fresa)] || MATERIAL_FRESA.carburo
  const OP = OPERACIONES[txt(e.operacion)] || OPERACIONES.perfil
  const D = num(e.diametro)
  if (!D || D <= 0) {
    R.faltan.push("Diámetro de la fresa (mm)")
    return R
  }
  let Z = num(e.filos) || M.filos
  Z = clamp(Math.round(Z), 1, 8)
  const P = num(e.potencia_kw) ?? mq.potencia_kw
  const rpmMax = num(e.rpm_max) ?? mq.rpm_max
  const rpmMin = num(e.rpm_min) ?? mq.rpm_min
  const tope = num(e.tope_controladora)
  const acel = num(e.aceleracion)
  const avPedido = num(e.avance_max) ?? mq.avance_max
  // la controladora recorta cualquier avance mayor a su tope, sin avisar
  const avMax = tope && tope > 0 ? Math.min(avPedido, tope) : avPedido
  if (tope && tope > 0 && avPedido > tope) R.avisos.push(`Tu controladora tiene el tope en ${fmt(tope)} mm/min: aunque el programa pida ${fmt(avPedido)}, la máquina no pasará de ahí. Calculé con ${fmt(tope)}.`)
  const prof = num(e.espesor)
  const L = num(e.voladizo) ?? 25
  const rig = mq.rigidez

  // --- geometría de la fresa en V ---
  // ancho de línea = 2 × profundidad × tan(ángulo/2). La V corta con el diámetro que toca el
  // material (el ancho de la línea), no con el diámetro del zanco.
  const opId = txt(e.operacion) || "perfil"
  const esV = txt(e.tipo_fresa) === "v"
  const esBola = txt(e.tipo_fresa) === "bola"
  const angV = clamp(num(e.angulo_v) ?? 90, 20, 150)
  const tanV = Math.tan((angV * Math.PI) / 360)
  const profMaxV = D / (2 * tanV)
  let anchoV = 0
  let profV = 0
  if (esV) {
    const pedido = num(e.ancho_v)
    anchoV = clamp(pedido && pedido > 0 ? pedido : D / 2, 0.1, D)
    profV = anchoV / (2 * tanV)
    if (pedido && pedido > D) R.avisos.push(`Una fresa en V de ${fmt(D, 2)} mm no da líneas de más de ${fmt(D, 2)} mm de ancho: calculé con ${fmt(D, 2)} mm. Para un trazo de ${fmt(pedido, 1)} mm usa una V más ancha o vacía el centro con fresa recta.`)
    if (!pedido) R.supuestos.push(`Sin ancho de línea, supuse ${fmt(anchoV, 1)} mm (la mitad del diámetro de la fresa).`)
  } else if (opId === "grabado_v") R.avisos.push("El grabado en V se hace con fresa en V: elígela en «Tipo de fresa» o usa la fresa recomendada.")

  // --- carga de viruta ---
  const { clMin, clMax } = rangoCargaViruta({ material: txt(e.material), diametro: esV ? Math.max(anchoV, 0.5) : D, filos: Z, maquina: txt(e.maquina), tipo_fresa: txt(e.tipo_fresa), material_fresa: txt(e.material_fresa), operacion: txt(e.operacion) })
  let cl = (clMin + clMax) / 2

  // --- ancho y profundidad ---
  const pasoPct = num(e.paso_pct)
  let ae = pasoPct ? D * clamp(pasoPct, 1, 100) / 100 : D * OP.ae
  if (txt(e.operacion) === "perfil") ae = D
  // En fresadora rígida los metales llevan su propia profundidad (0.4–1×D en ranura, 2×D en adaptativo);
  // en router se parte de la del material y se escala con la rigidez.
  const enFresadora = rig >= 1.5 && M.docFresadora !== undefined
  let doc = enFresadora ? D * (txt(e.operacion) === "adaptativo" ? 2 : (M.docFresadora as number) * OP.doc) * T.doc : D * M.doc * T.doc * OP.doc * clamp(rig, 0.3, 1.5)
  if (opId === "grabado_v" && !esV) doc = D * 0.3
  if (esV) {
    // por pasada, lo que aguanta la máquina; el área que corta es el triángulo de la V
    doc = Math.min(profV, Math.max(0.3, D * M.doc * 0.5 * clamp(rig, 0.3, 1.5)))
    const pasadasV = Math.max(1, Math.ceil(profV / doc - 1e-9))
    doc = profV / pasadasV
    // última pasada (la que más quita): área = tan(θ/2) × doc × (2·prof − doc)
    ae = tanV * (2 * profV - doc)
  }
  if (txt(e.operacion) === "planeado") doc = Math.min(1.5, D * 0.05)
  if (txt(e.operacion) === "acabado_pared") doc = prof ? Math.min(prof, D * 3) : D * 3

  // adelgazamiento de viruta: con poco ancho la viruta real es más delgada que el avance por filo
  let clProg = cl
  if (ae < D / 2 && !esV) {
    const factorRCTF = D / (2 * Math.sqrt(ae * (D - ae)))
    clProg = cl * Math.min(factorRCTF, 2.5)
    if (factorRCTF > 1.15) R.supuestos.push(`Adelgazamiento de viruta: con ${fmt((ae / D) * 100)}% de paso el avance por filo se sube ×${fmt(factorRCTF, 2)} para que la viruta real tenga el grosor correcto.`)
  }

  // --- RPM y avance ---
  // Diámetro efectivo: una punta bola que entra poco corta con un círculo más chico que su
  // diámetro (D_ef = 2·√(ap·(D − ap))) y una V corta con el ancho de la línea. La velocidad
  // de corte real se calcula con ese diámetro, no con el nominal.
  let Dvel = D
  if (esV) Dvel = Math.max(anchoV, 0.5)
  else if (esBola && doc < D / 2) Dvel = 2 * Math.sqrt(doc * (D - doc))
  const efectivo = Dvel < D * 0.999
  const vcMedia = ((M.vc[0] + M.vc[1]) / 2) * MF.vc
  const rpmIdeal = (vcMedia * 1000) / (Math.PI * Dvel)
  let rpm = clamp(rpmIdeal, rpmMin, rpmMax)
  let avance = rpm * Z * clProg
  let rpmBajadaPorAvance = false
  const avisosAntes = R.avisos.length
  const confAntes = R.confianza
  if (avance > avMax) {
    rpmBajadaPorAvance = true
    const rpm2 = avMax / (Z * clProg)
    if (rpm2 >= rpmMin) {
      rpm = rpm2
      avance = avMax
      R.avisos.push(`Tu máquina llega a ${fmt(avMax)} mm/min: bajé las RPM a ${fmt(Math.round(rpm / 100) * 100)} para conservar la carga de viruta y no ${M.grupo === "Plásticos" ? "fundir el material" : "quemar"}.`)
    } else {
      rpm = rpmMin
      avance = avMax
      const clReal = avance / (rpm * Z)
      R.avisos.push(`Aun a ${fmt(rpmMin)} RPM la máquina no alcanza el avance ideal: la carga de viruta queda en ${fmt(clReal, 3)} mm (recomendado ${fmt(clMin, 3)}–${fmt(clMax, 3)}). Usa una fresa de menos filos o de menor diámetro.`)
      R.confianza -= 20
    }
  }
  // Máquina lenta (motores a pasos): no llega al avance ideal. En vez de muchas pasadas someras,
  // lo que rinde es una pasada honda con la viruta delgada: la fuerza sobre la fresa es
  // F = potencia ÷ velocidad de corte, así que subir las RPM la baja. Se buscan las RPM con las
  // que la fresa se flexiona menos de 0.025 mm (la mitad del límite) a esa profundidad.
  // Sólo en máquinas de hasta 4,000 mm/min: es donde se midió (2,300 mm/min); no se extrapola a servos.
  if (rpmBajadaPorAvance && avMax <= 4000 && M.docLento && opId === "perfil" && !esV && !enFresadora && prof) {
    const doc2 = Math.min(prof, D * M.docLento)
    if (doc2 > doc) {
      const dC = D * (T.nombre.startsWith("Un filo") ? 0.6 : 0.75)
      const Lf = Math.min(L, 3 * D)
      const porNewton = (1 / (3 * MF.E)) * (Math.pow(Lf, 3) / ((Math.PI * Math.pow(dC, 4)) / 64) + (Math.pow(L, 3) - Math.pow(Lf, 3)) / ((Math.PI * Math.pow(D, 4)) / 64))
      const potNec = ((ae * doc2 * avance) / 60) * M.u // W
      const vcNec = potNec / (0.025 / porNewton) // m/s
      const rpmNec = Math.ceil((vcNec * 60000) / (Math.PI * D) / 1000) * 1000
      const rpmHonda = clamp(Math.max(rpmNec, rpm), rpmMin, rpmMax)
      const potDispHonda = P * 1000 * clamp(rpmHonda / rpmMax, 0.1, 1)
      if (rpmNec <= rpmMax && potNec <= potDispHonda * 0.8) {
        R.avisos.length = avisosAntes
        R.confianza = confAntes
        rpm = rpmHonda
        doc = doc2
        const pas = Math.max(1, Math.ceil(prof / doc2 - 1e-9))
        R.avisos.push(`Tu máquina llega a ${fmt(avMax)} mm/min, menos que el avance ideal. Te conviene ${pas === 1 ? "una sola pasada" : `${pas} pasadas`} a ${fmt(rpm)} RPM: la viruta sale delgada (${fmt(avance / (rpm * Z), 3)} mm; lo ideal es ${fmt(clMin, 3)}–${fmt(clMax, 3)}), la fresa trabaja con poca fuerza y terminas antes que con pasadas someras. Si la fresa se calienta o el canto se quema, baja las RPM. Si la pieza es chica y se mueve al soltarse, córtala en 2 pasadas o déjale puentes.`)
        R.supuestos.push("Pasada honda con viruta delgada: estrategia de taller para máquinas con motores a pasos, calibrada con cortes reales (pocos puntos).")
        R.confianza -= 10
      }
    }
  }
  const vcReal = (Math.PI * Dvel * rpm) / 1000
  // con bola o V la velocidad baja en la punta es de la geometría, no un error de la máquina
  const vcInherente = efectivo && vcReal < M.vc[0] * MF.vc
  if (efectivo) R.supuestos.push(`${esV ? "La fresa en V" : "La punta bola"} corta con un diámetro efectivo de ${fmt(Dvel, 1)} mm (no los ${fmt(D, 2)} mm del zanco): la velocidad de corte se calcula con ese diámetro${vcInherente ? ", por eso sale más baja que con una fresa recta; es normal" : ""}.`)
  let lentoPorMaquina = false
  // Ronda 11: fresa chica (1/8") con el spindle al tope: un solo veredicto y probar con 1/4"
  let lentoPorSpindle = false
  const sugerir14 = () => {
    if (D < 5 && !efectivo && !rpmBajadaPorAvance && vcReal < M.vc[0] * MF.vc) {
      lentoPorSpindle = true
      R.sugerencia = { texto: 'Probar con 1/4"', campos: { diametro: '1/4"' } }
    }
  }
  // Ronda 7: con la velocidad de corte fuera de rango decía "Confiable"; ahora baja la confianza
  // y el aviso explica la causa real (avance máximo de la máquina o tope de RPM del spindle).
  if (vcReal > M.vc[1] * MF.vc * 1.3) {
    R.avisos.push(`Velocidad de corte alta (${fmt(vcReal)} m/min) para ${M.nombre}: si la fresa se calienta, baja RPM y conserva la carga de viruta.`)
    R.confianza -= 25
  }
  if (vcInherente) {
    /* normal en bola y V: no es aviso */
  } else if (vcReal < M.vc[0] * MF.vc * 0.6) {
    R.avisos.push(rpmBajadaPorAvance
      ? `Velocidad de corte baja (${fmt(vcReal)} m/min, fuera de rango): bajé las RPM porque tu máquina sólo avanza ${fmt(avMax)} mm/min. Corta, pero más despacio de lo ideal; si quema, usa una fresa de menos filos o menor diámetro.`
      : `Velocidad de corte baja (${fmt(vcReal)} m/min, fuera de rango): el spindle no sube de ${fmt(rpmMax)} RPM. Baja el avance en proporción si vibra.`)
    R.confianza -= 25
    sugerir14()
  } else if (vcReal < M.vc[0] * MF.vc) {
    // Ronda 8 (Lupita, Elena): 197 y 252 m/min junto a "típico 300–900" seguía diciendo "Confiable" sin explicar
    R.avisos.push(rpmBajadaPorAvance
      ? `Tu máquina sólo avanza ${fmt(avMax)} mm/min, así que bajé las RPM para no quemar (velocidad de corte ${fmt(vcReal)} m/min; lo típico es ${fmt(M.vc[0] * MF.vc)}–${fmt(M.vc[1] * MF.vc)}).`
      : `Velocidad de corte un poco baja (${fmt(vcReal)} m/min; lo típico es ${fmt(M.vc[0] * MF.vc)}–${fmt(M.vc[1] * MF.vc)}): con esta fresa el spindle no da más de ${fmt(rpmMax)} RPM. Corta bien; una fresa más grande acercaría la velocidad a lo típico.`)
    R.confianza -= 10
    if (rpmBajadaPorAvance) {
      lentoPorMaquina = true
      // Ronda 11 (Elena): cambiar a 1 filo es otra fresa; se dice claro.
      if (Z > 1) R.sugerencia = { texto: `Ver con fresa O-flute de 1 filo (es otra fresa)`, campos: { filos: 1, tipo_fresa: "un_filo" } }
    }
    sugerir14()
  }

  // --- potencia y par ---
  // Spindle de router con variador: la potencia baja en proporción a las RPM. El motor de una
  // fresadora da toda su potencia arriba de su velocidad base y sólo baja por debajo de ella.
  const potDisp = P * 1000 * (mq.rpm_base ? clamp(rpm / mq.rpm_base, 0.1, 1) : clamp(rpm / rpmMax, 0.1, 1))
  let potW = ((ae * doc * avance) / 60) * M.u
  if (potW > potDisp * 0.8) {
    const f = (potDisp * 0.8) / potW
    doc *= f
    potW *= f
    R.avisos.push(`Con la profundidad normal el spindle pasaría del 80% de su potencia a ${fmt(rpm)} RPM; la bajé a ${fmt(doc, 2)} mm por pasada.`)
  }
  let par = potW / ((2 * Math.PI * rpm) / 60) // N·m

  // --- deflexión de la fresa (viga en voladizo) ---
  let Ft = potW / (vcReal / 60) // fuerza tangencial media, N (P = F·v)
  const dCore = D * (esV ? 1 : T.nombre.startsWith("Un filo") ? 0.6 : 0.75)
  // Viga en dos tramos: la parte con filos (hasta 3 diámetros) es más delgada que el zanco macizo.
  const I = (Math.PI * Math.pow(dCore, 4)) / 64
  const Izanco = (Math.PI * Math.pow(D, 4)) / 64
  const Lfilos = Math.min(L, 3 * D)
  let defl = (Ft / (3 * MF.E)) * (Math.pow(Lfilos, 3) / I + (Math.pow(L, 3) - Math.pow(Lfilos, 3)) / Izanco) // mm
  // La fuerza crece con la profundidad: si la fresa se flexionaría de más, se recomienda una pasada
  // más somera en lugar de dar una profundidad y al mismo tiempo avisar que puede romper la fresa.
  const opFija = ["grabado_v", "planeado", "acabado", "acabado_pared"].includes(txt(e.operacion))
  if (defl > 0.05 && !opFija) {
    const f = 0.04 / defl
    const docAntes = doc
    doc *= f
    potW *= f
    Ft *= f
    defl *= f
    par *= f
    R.avisos.push(`Con ${fmt(docAntes, 2)} mm por pasada la fresa se flexionaría de más con ${fmt(L)} mm fuera del collet; bajé la profundidad a ${fmt(doc, 2)} mm. Si acortas el voladizo puedes subirla.`)
  }
  if (defl > 0.05) {
    R.avisos.push(`La fresa se flexiona ≈ ${fmt(defl, 3)} mm con ${fmt(L)} mm fuera del collet: riesgo de vibración, paredes cónicas o rotura. Acorta el voladizo, baja la profundidad o usa fresa de mayor diámetro.`)
    R.confianza -= 15
  } else if (defl > 0.02) R.avisos.push(`Deflexión de la fresa ≈ ${fmt(defl, 3)} mm: aceptable en desbaste; para acabado fino deja una pasada ligera al final.`)

  // --- redondeos y pasadas ---
  rpm = Math.round(rpm / 100) * 100
  avance = Math.round(avance / 10) * 10
  const entrada = Math.round((avance * M.entrada) / 10) * 10
  let pasadas = 0
  const profTotal = esV ? profV : prof
  if (esV) pasadas = Math.max(1, Math.ceil(profV / doc - 1e-9))
  else if (prof && opId !== "grabado_v" && opId !== "acabado") pasadas = Math.max(1, Math.ceil(prof / doc - 1e-9))
  const docReal = pasadas ? (profTotal as number) / pasadas : doc
  const mrr = (ae * docReal * avance) / 1000
  const anguloRampa = M.u > 0.5 ? 2 : M.u > 0.1 ? 5 : 15

  const b1 = bloque(R, "Parámetros de corte")
  b1.filas.push({ etiqueta: "RPM", valor: fmt(rpm), destacado: true })
  b1.filas.push({ etiqueta: "Avance", valor: `${fmt(avance)} mm/min`, // con poco paso lateral el rango ideal lleva el mismo ajuste por adelgazamiento de viruta que el avance
    nota: rangoIdealTexto(rpm * Z * clMin * (clProg / cl), rpm * Z * clMax * (clProg / cl), avMax), destacado: true })
  b1.filas.push({ etiqueta: "Avance de entrada (plunge)", valor: `${fmt(entrada)} mm/min`, nota: `mejor en rampa de ${anguloRampa}°` })
  b1.filas.push({ etiqueta: "Carga de viruta por filo", valor: `${fmt(avance / (rpm * Z), 3)} mm`, nota: ae < D / 2 ? `viruta real ${fmt(cl, 3)} mm (recomendado ${fmt(clMin, 3)}–${fmt(clMax, 3)})` : `recomendado ${fmt(clMin, 3)}–${fmt(clMax, 3)}`, medidor: { valor: avance / (rpm * Z) / (clProg / cl), escalaMin: 0, escalaMax: clMax * 1.6, okMin: clMin, okMax: clMax } })
  if (pasadas) {
    b1.filas.push({ etiqueta: "Profundidad por pasada", valor: `${fmt(docReal, 2)} mm`, destacado: true })
    b1.filas.push({ etiqueta: "Pasadas", valor: String(pasadas), nota: `para ${fmt(profTotal as number, esV ? 2 : 1)} mm` })
  } else b1.filas.push({ etiqueta: "Profundidad por pasada (máx.)", valor: `${fmt(doc, 2)} mm` })
  if (esV) {
    b1.filas.push({ etiqueta: "Ancho de línea", valor: `${fmt(anchoV, 2)} mm`, nota: `fresa en V de ${fmt(angV)}°: ancho = 2 × profundidad × tan(${fmt(angV / 2, 1)}°)` })
    b1.filas.push({ etiqueta: "Profundidad del grabado", valor: `${fmt(profV, 2)} mm`, nota: "a esta profundidad la V da ese ancho de línea" })
    b1.filas.push({ etiqueta: "Profundidad máxima útil de esta fresa", valor: `${fmt(profMaxV, 2)} mm`, nota: `más hondo ya no ensancha la línea (máx. ${fmt(D, 2)} mm)` })
  }
  if (opId !== "perfil" && !esV) b1.filas.push({ etiqueta: "Paso lateral (stepover)", valor: `${fmt(ae, 2)} mm`, nota: `${fmt((ae / D) * 100)}% del diámetro` })

  const b2 = bloque(R, "Revisión de la máquina")
  b2.filas.push({ etiqueta: "Velocidad de corte", valor: `${fmt(vcReal)} m/min`, nota: vcInherente ? `con diámetro efectivo de ${fmt(Dvel, 1)} mm · normal en ${esV ? "fresa en V" : "punta bola"}` : (lentoPorMaquina || lentoPorSpindle) && vcReal < M.vc[0] * MF.vc ? `típico ${fmt(M.vc[0] * MF.vc)}–${fmt(M.vc[1] * MF.vc)} · más lento que lo típico, no es peligroso` : `típico ${fmt(M.vc[0] * MF.vc)}–${fmt(M.vc[1] * MF.vc)}`, medidor: { valor: vcReal, escalaMin: 0, escalaMax: M.vc[1] * MF.vc * 1.3, okMin: M.vc[0] * MF.vc, okMax: M.vc[1] * MF.vc } })
  b2.filas.push({ etiqueta: "Material removido", valor: `${fmt(mrr, 1)} cm³/min` })
  b2.filas.push({ etiqueta: "Potencia de corte", valor: potW < 1000 ? `${fmt(potW)} W` : `${fmt(potW / 1000, 2)} kW`, nota: `${fmt((potW / potDisp) * 100)}% de los ${potDisp < 1000 ? `${fmt(potDisp)} W` : `${fmt(potDisp / 1000, 1)} kW`} disponibles a ${fmt(rpm)} RPM`, medidor: { valor: (potW / potDisp) * 100, escalaMin: 0, escalaMax: 100, okMin: 0, okMax: 80 } })
  b2.filas.push({ etiqueta: "Par en el spindle", valor: `${fmt(par, 2)} N·m` })
  b2.filas.push({ etiqueta: "Fuerza de corte", valor: `${fmt(Ft)} N`, nota: "media tangencial" })
  b2.filas.push({ etiqueta: "Deflexión de la fresa", valor: `${fmt(defl, 3)} mm`, nota: `${fmt(L)} mm de voladizo, núcleo ≈ ${fmt(dCore, 1)} mm`, medidor: { valor: defl, escalaMin: 0, escalaMax: 0.08, okMin: 0, okMax: 0.05 } }) // ronda 11: hasta 0.05 mm es "aceptable" según el propio aviso

  // --- el resultado con los nombres de las casillas del programa CAM del taller ---
  // Nombres tomados de las pantallas de Aspire y ArtCAM en español y de RhinoCAM (pestaña Feeds & Speeds).
  const prog = txt(e.programa)
  if (prog === "aspire" || prog === "artcam" || prog === "rhinocam") {
    const enSeg = prog !== "rhinocam" && txt(e.unidades_cam) !== "mm_min"
    const u = enSeg ? "mm/s" : "mm/min"
    const av = (x: number) => (enSeg ? `${fmt(x / 60, 1)} ${u}` : `${fmt(x)} ${u}`)
    const topeCam = num(e.tope_controladora) || Infinity // el retiro es en vacío: lo limita la controladora, no el avance de corte
    const pct = `${fmt((ae / D) * 100)}%`
    const profCam = pasadas ? docReal : doc
    if (prog === "aspire") {
      const bp = bloque(R, "Cópialo a Aspire / VCarve")
      bp.filas.push({ etiqueta: "Diámetro (D)", valor: `${fmt(D, 2)} mm` })
      bp.filas.push({ etiqueta: "N.º flautas", valor: `${Z}` })
      bp.filas.push({ etiqueta: "Profundidad de pasada", valor: `${fmt(profCam, 2)} mm`, destacado: true })
      bp.filas.push({ etiqueta: "Recuperación", valor: `${fmt(ae, 2)} mm`, nota: `${pct} del diámetro` })
      bp.filas.push({ etiqueta: "Veloc. husillo", valor: `${fmt(rpm)} r.p.m`, destacado: true })
      bp.filas.push({ etiqueta: "Unidades avance", valor: u })
      bp.filas.push({ etiqueta: "Tasa de avance", valor: av(avance), destacado: true })
      bp.filas.push({ etiqueta: "Veloc. bajada", valor: av(entrada) })
      bp.filas.push({ etiqueta: "Carga virutas", valor: `${fmt(avance / (rpm * Z), 4)} mm`, nota: "la calcula Aspire sola: úsala para comprobar que copiaste bien" })
    } else if (prog === "artcam") {
      const bp = bloque(R, "Cópialo a ArtCAM")
      bp.filas.push({ etiqueta: "Diámetro (D)", valor: `${fmt(D, 2)} mm` })
      bp.filas.push({ etiqueta: "Paso Vertical", valor: `${fmt(profCam, 2)} mm`, nota: "profundidad por pasada", destacado: true })
      bp.filas.push({ etiqueta: "Paso (tamaño, % de D)", valor: `${fmt(ae, 2)} mm`, nota: pct })
      bp.filas.push({ etiqueta: "Velocidad del husillo (rpm)", valor: `${fmt(rpm)}`, destacado: true })
      bp.filas.push({ etiqueta: `Avance (${u})`, valor: av(avance), destacado: true })
      bp.filas.push({ etiqueta: `Carga (${u})`, valor: av(entrada), nota: "en ArtCAM «Carga» es la velocidad de bajada, no la carga de viruta" })
    } else {
      const bp = bloque(R, "Cópialo a RhinoCAM (Feeds & Speeds)")
      const r10 = (x: number) => Math.round(Math.min(x, topeCam) / 10) * 10
      bp.filas.push({ etiqueta: "Speed", valor: `${fmt(rpm)} RPM`, destacado: true })
      bp.filas.push({ etiqueta: "Plunge (Pf)", valor: `${fmt(entrada)} mm/min`, nota: "bajada al material" })
      bp.filas.push({ etiqueta: "Approach (Af)", valor: `${fmt(r10(avance * 0.65))} mm/min`, nota: "acercamiento: 65% del corte" })
      bp.filas.push({ etiqueta: "Engage (Ef)", valor: `${fmt(r10(avance * 0.65))} mm/min`, nota: "entrada al corte: 65% del corte" })
      bp.filas.push({ etiqueta: "Cut (Cf)", valor: `${fmt(avance)} mm/min`, destacado: true })
      bp.filas.push({ etiqueta: "Retract (Rf)", valor: `${fmt(avance)} mm/min`, nota: "salida del corte: igual al corte" })
      bp.filas.push({ etiqueta: "Departure (Df)", valor: `${fmt(r10(avance * 1.3))} mm/min`, nota: "retiro en vacío: 30% más que el corte, sin pasar del tope de tu controladora" })
      bp.filas.push({ etiqueta: "Transfer (Tf)", valor: "Use Rapid" })
      // Nombres de las pestañas Tool, Cut Levels, Cut Parameters y Engage/Retract de RhinoCAM
      bp.filas.push({ etiqueta: "Tool → Tool Dia.", valor: `${fmt(D, 2)} mm` })
      bp.filas.push({ etiqueta: "Tool → Number of Flutes", valor: `${Z}` })
      bp.filas.push({ etiqueta: "Cut Levels → Stepdown Control (dZ) → Distance", valor: `${fmt(profCam, 2)} mm`, nota: `o «% Tool Diameter»: ${fmt((profCam / D) * 100)}`, destacado: true })
      bp.filas.push({ etiqueta: "Cut Parameters → Stepover Distance → % Tool Dia.", valor: `${fmt((ae / D) * 100)}`, nota: `o «Distance»: ${fmt(ae, 2)} mm` })
      bp.filas.push({ etiqueta: "Engage/Retract → Ramp → Path → Angle (A)", valor: `${anguloRampa}°`, nota: "entrada en rampa: cuida la punta de la fresa" })
      R.supuestos.push("Approach, Engage, Retract y Departure de RhinoCAM van como proporción del avance de corte (65%, 65%, 100% y 130%): práctica de taller, no dato de fabricante.")
    }
    R.datos = { ...R.datos, programa: prog, unidades_cam: enSeg ? "mm_s" : "mm_min" }
  }

  // --- perfil de la controladora (opcional): margen de avance y frenado en esquinas ---
  if ((tope && tope > 0) || (acel && acel > 0)) {
    const bc = bloque(R, "Tu controladora")
    if (tope && tope > 0) {
      const uso = (avance / tope) * 100
      bc.filas.push({ etiqueta: "Tope de velocidad", valor: `${fmt(tope)} mm/min`, nota: `este corte va al ${fmt(uso)}% de ese tope` })
      if (uso <= 60 && rpmBajadaPorAvance) R.consejos.push(`Tu controladora permite moverse hasta ${fmt(tope)} mm/min y este corte va a ${fmt(avance)}: hay margen para subir tu avance máximo de corte. Pruébalo de 500 en 500 mm/min con un cuadro de 300 mm: marca el punto de inicio, corre el cuadro y regresa a cero; si la fresa vuelve exacto a la marca, no perdió pasos. Repítelo cortando, y quédate 20% abajo de donde empiece a fallar: el tope de la controladora es para moverse en vacío, cortando el límite es menor.`)
      R.datos = { ...R.datos, tope_controladora: tope, uso_tope_pct: r(uso) }
    }
    if (acel && acel > 0) {
      const v = avance / 60
      const dist = (v * v) / (2 * acel)
      const cuadro = tiempoRecorrido({ longitud: 400, esquinas: 4, avance, aceleracion: acel })
      const calada = tiempoRecorrido({ longitud: 400, esquinas: 20, avance, aceleracion: acel })
      bc.filas.push({ etiqueta: "Distancia para alcanzar el avance", valor: `${fmt(dist, 1)} mm`, nota: `con ${fmt(acel)} mm/s² (${fmt(acel / 9810, 3)} g)` })
      bc.filas.push({ etiqueta: "Velocidad real en un cuadro de 100 mm", valor: `${fmt(cuadro.efectiva)} mm/min`, nota: `${fmt((cuadro.efectiva / avance) * 100)}% del avance programado` })
      bc.filas.push({ etiqueta: "Velocidad real en pieza calada", valor: `${fmt(calada.efectiva)} mm/min`, nota: "tramos de 20 mm entre esquinas" })
      if (calada.efectiva < avance * 0.75) R.consejos.push(`En piezas caladas tu máquina sólo alcanza ${fmt((calada.efectiva / avance) * 100)}% del avance, porque frena en cada esquina: calcula el tiempo con ${fmt(calada.efectiva)} mm/min, no con ${fmt(avance)}.`)
      if (acel < 200) R.consejos.push(`Aceleración baja (${fmt(acel)} mm/s²): la máquina tarda en tomar velocidad. Subirla acorta los trabajos con muchas curvas, pero hazlo poco a poco y con la prueba del cuadro: de más, los motores a pasos pierden pasos.`)
      R.datos = { ...R.datos, aceleracion: acel, distancia_aceleracion_mm: r(dist, 1), velocidad_real_cuadro: r(cuadro.efectiva), velocidad_real_calada: r(calada.efectiva) }
    }
  }

  if (T.nombre.startsWith("Punta bola")) {
    const Rb = D / 2
    const cresta = Rb - Math.sqrt(Math.max(0, Rb * Rb - (ae / 2) * (ae / 2)))
    const b3 = bloque(R, "Acabado")
    b3.filas.push({ etiqueta: "Altura de cresta (scallop)", valor: `${fmt(cresta * 1000, 0)} µm`, nota: cresta > 0.02 ? "se nota al tacto: baja el paso" : "liso al tacto" })
    const paso1 = 2 * Math.sqrt(Math.max(0, 2 * Rb * 0.01 - 0.01 * 0.01))
    b3.filas.push({ etiqueta: "Paso para cresta de 10 µm", valor: `${fmt(paso1, 2)} mm`, nota: `${fmt((paso1 / D) * 100)}% del diámetro` })
  }

  const Lc = num(e.longitud_corte)
  if (Lc && Lc > 0) {
    // Con la aceleración de tu controladora el frenado se calcula; sin ella queda el 15 % de siempre
    const frenado = acel && acel > 0 ? factorFrenado(avance, acel) : 1.15
    const t = ((Lc * 1000 * Math.max(1, pasadas)) / avance) * frenado * factorTiempo(e)
    b2.filas.push({ etiqueta: "Tiempo de corte", valor: minutos(t), nota: acel && acel > 0 ? `incluye ${fmt((frenado - 1) * 100)}% por frenar en esquinas (con ${fmt(acel)} mm/s²)` : "incluye 15% por aceleraciones" })
    R.datos.tiempo_min = r(t, 2)
  }

  // --- consejos ---
  if (M.lub) R.consejos.push(`Lubricación / refrigeración: ${M.lub}.`)
  // Ronda 11 (Elena): con fresa de carburo salía "las fresas HSS se desafilan: mejor carburo"
  R.consejos.push(txt(e.material_fresa) !== "hss" ? M.nota.replace(/\s*El pegamento desafila rápido las fresas HSS: mejor carburo\.\s*/, " ").trim() : M.nota)
  // Ronda 8 (Lupita): con MDF y upcut salían consejos de aluminio y de "fundir".
  // Las notas de fresa que hablan de metal o plástico sólo van con esos materiales.
  const esMetalOPlastico = M.grupo === "Metales" || M.grupo === "Plásticos"
  if (T.nota && (esMetalOPlastico || !/alumin|metal|fund/i.test(T.nota))) R.consejos.push(T.nota)
  if (OP.nota) R.consejos.push(OP.nota)
  if (mq.nota) R.consejos.push(mq.nota)
  // Ronda 11 (Lupita): para acrílico y plásticos no se sugería la O-flute
  if (M.filos === 1 && Z > 1 && !R.sugerencia) R.sugerencia = { texto: "Ver con fresa O-flute de 1 filo (es otra fresa)", campos: { filos: 1, tipo_fresa: "un_filo" } }
  if (M.filos === 1 && Z > 2) R.avisos.push(`Para ${M.nombre} conviene fresa de 1 filo: con ${Z} filos la viruta no alcanza a salir y el material se funde o se pega.`)
  if (M.u >= 2 && rig < 1.5) {
    R.avisos.push(`${M.nombre} necesita una máquina rígida (fresadora): en un router de madera la fresa vibra y se rompe. Si lo intentas, pasadas de 0.1–0.2 mm y mucha paciencia.`)
    R.confianza -= 25
  }
  if (M.u >= 0.5 && rig < 0.5) {
    R.avisos.push("Máquina ligera para metal: pasadas de 0.2–0.3 mm, fresa de 1 filo de 3–4 mm y lubricación.")
    R.confianza -= 10
  }
  if (D >= 10 && rig < 0.5) R.avisos.push("Fresas grandes en máquina ligera: el collet y el motor sufren. Mejor 6 mm con más pasadas.")
  R.consejos.push(`Primer corte siempre en un retazo: si ${M.grupo === "Plásticos" ? "se funde" : M.grupo === "Metales" ? "la viruta se pega o se pone azul" : "quema"} → sube avance o baja RPM; si vibra o suena a golpe → baja profundidad o avance.`)
  // --- qué fresa conviene para este trabajo ---
  const rec = recomendarFresa({ material: txt(e.material), operacion: opId, espesor: prof, maquina: txt(e.maquina) })
  const recAplicada = (txt(e.tipo_fresa) || "upcut") === rec.campos.tipo_fresa && Math.abs(D - Number(rec.campos.diametro)) < 0.05 && Z === Number(rec.campos.filos)
  R.recomendacion = { titulo: "Fresa recomendada para este trabajo", nombre: rec.nombre, porque: rec.porque, campos: rec.campos, aplicada: recAplicada, boton: "Usar esta fresa", tienda: { texto: "Ver esta fresa en la tienda HETNA", query: rec.busqueda } }
  R.datos = { ...R.datos, rpm, avance, entrada, carga_viruta: r(avance / (rpm * Z), 3), profundidad_pasada: r(docReal, 2), pasadas, paso: r(ae, 2), potencia_kw: r(potW / 1000, 2), deflexion_mm: r(defl, 3), material: M.nombre }
  // Ronda 8 (Lupita): con la deflexión en FUERA DE RANGO la etiqueta seguía en "Confiable".
  // Cualquier medidor fuera de su rango baja la confianza debajo de "confiable" y se nombra.
  // Ronda 9 (Lupita): la velocidad baja por el tope de avance de la máquina salía "FUERA DE RANGO"
  // y a la vez "corta bien". Ese caso ya no cuenta como fuera de rango: es seguro, sólo más lento.
  const fuera = R.bloques.flatMap((b) => b.filas).filter((f) => f.medidor && (f.medidor.valor < f.medidor.okMin || f.medidor.valor > f.medidor.okMax) && !((lentoPorMaquina || lentoPorSpindle || vcInherente) && f.etiqueta === "Velocidad de corte"))
  if (fuera.length) {
    R.confianza = Math.min(R.confianza, 70)
    R.avisos.unshift(`Fuera de rango: ${fuera.map((f) => `${f.etiqueta.toLowerCase()} (${f.valor})`).join(", ")}. Revísalo antes de cortar.`)
    // Ronda 11: un solo veredicto con color (antes "Confiable" convivía con "fuera de rango")
    R.veredicto = "Revisa antes de cortar"
    R.estado = R.confianza < 50 ? "mal" : "atencion"
  } else if (lentoPorMaquina) {
    R.veredicto = "Seguro, pero más lento que lo ideal"
    R.estado = "atencion"
  } else if (lentoPorSpindle) {
    R.veredicto = "Corta, pero lento: fresa chica para tu spindle"
    R.estado = "atencion"
  } else if (R.confianza >= 80) {
    // Ronda 11 (Lupita): cuando todo estaba bien no aparecía ningún veredicto
    R.veredicto = R.avisos.length ? "Seguro: revisa las notas de abajo" : "Seguro: punto de partida confiable"
    R.estado = "ok"
  }
  R.confianza = clamp(R.confianza, 20, 100)
  return R
}

export const ROUTER: Calculadora = {
  id: "router",
  nombre: "Router CNC y fresadora",
  proceso: "router",
  resumen: "RPM, avance, profundidad, pasadas, potencia, par y deflexión de la fresa para madera, plásticos, compuestos y metales.",
  campos: CAMPOS,
  calcular: calcRouter,
  // Modo fácil: el taller nuevo no elige fresa; se usa la recomendada para su material y trabajo
  auto: (e) => recomendarFresa({ material: txt(e.material), operacion: txt(e.operacion), espesor: num(e.espesor), maquina: txt(e.maquina) }).campos,
}

// Diagnóstico de parámetros que el usuario ya usa
export const REVISAR_ROUTER: Calculadora = {
  id: "router_revisar",
  nombre: "Revisar mis parámetros",
  proceso: "router",
  resumen: "Dime qué RPM y avance usas y te digo si la fresa está cortando o rozando.",
  campos: [
    { k: "material", etiqueta: "Material", tipo: "opcion", opciones: opciones(MAT_ROUTER), inicial: "mdf", req: true },
    { k: "diametro", etiqueta: "Diámetro de la fresa", tipo: "numero", unidad: "mm", inicial: 6, req: true },
    { k: "filos", etiqueta: "Filos", tipo: "numero", inicial: 2, req: true },
    // Ronda 11: mismos datos que la calculadora para que el rango recomendado sea el mismo
    { k: "maquina", etiqueta: "Tipo de máquina", tipo: "opcion", opciones: opciones(MAQUINAS_ROUTER), ayuda: "Sin elegir, suponemos un router de taller." },
    { k: "tipo_fresa", etiqueta: "Tipo de fresa", tipo: "opcion", opciones: opciones(TIPOS_FRESA), inicial: "upcut" },
    { k: "material_fresa", etiqueta: "Material de la fresa", tipo: "opcion", opciones: opciones(MATERIAL_FRESA), inicial: "carburo" },
    { k: "rpm", etiqueta: "RPM que usas", tipo: "numero", inicial: 18000, req: true },
    { k: "avance", etiqueta: "Avance que usas", tipo: "numero", unidad: "mm/min", inicial: 2000, req: true },
    { k: "profundidad", etiqueta: "Profundidad por pasada que usas", tipo: "numero", unidad: "mm" },
    // Ronda 11: las sugerencias respetan los topes de la máquina
    // Ronda 12: vacíos = los de la máquina elegida (antes 24,000 / 8,000 fijos daban otro resultado que la calculadora)
    { k: "rpm_max", etiqueta: "RPM máximas de tu máquina", tipo: "numero" },
    { k: "avance_max", etiqueta: "Avance máximo de tu máquina", tipo: "numero", unidad: "mm/min" },
  ],
  calcular: (e) => {
    const R = nuevo("Revisión de parámetros de router")
    const M = MAT_ROUTER[txt(e.material)] || MAT_ROUTER.mdf
    const D = num(e.diametro)
    const Z = num(e.filos)
    const rpm = num(e.rpm)
    const av = num(e.avance)
    if (!D) R.faltan.push("Diámetro de la fresa (mm)")
    if (!Z) R.faltan.push("Número de filos")
    if (!rpm) R.faltan.push("RPM que estás usando")
    if (!av) R.faltan.push("Avance que estás usando (mm/min)")
    if (!D || !Z || !rpm || !av) return R
    const cl = av / (rpm * Z)
    const { clMin, clMax } = rangoCargaViruta({ material: txt(e.material), diametro: D, filos: Z, maquina: txt(e.maquina), tipo_fresa: txt(e.tipo_fresa), material_fresa: txt(e.material_fresa) })
    const vc = (Math.PI * D * rpm) / 1000
    const mqR = MAQUINAS_ROUTER[txt(e.maquina)] || MAQUINAS_ROUTER.taller
    const avMax = num(e.avance_max) || mqR.avance_max
    const rpmMax = num(e.rpm_max) || mqR.rpm_max
    // Ronda 13 (Irene): la pestaña Router y el revisor daban otros números para el mismo caso
    // (13,300 vs 16,000 RPM; 1.5 vs 3 mm). Ahora lo "típico" sale de la misma calcRouter.
    const ref = calcRouter({ material: txt(e.material) || "mdf", diametro: D, filos: Z, maquina: txt(e.maquina), tipo_fresa: txt(e.tipo_fresa), material_fresa: txt(e.material_fresa), rpm_max: rpmMax, avance_max: avMax })
    const rpmRef = num(ref.datos.rpm) || rpm
    const docTipico = num(ref.datos.profundidad_pasada) || D * M.doc
    // Ronda 13: lo que se aplica deja margen; nunca el 100% del tope de la máquina
    const avTope = Math.floor((avMax * 0.9) / 10) * 10
    const rpmTope = Math.floor((rpmMax * 0.9) / 100) * 100
    // Ronda 11: un solo veredicto con color; "Confiable" nunca acompaña a una fresa que roza
    let diag = "Bien: la fresa corta en rango"
    let estado: "ok" | "atencion" | "mal" = "ok"
    if (cl < clMin * 0.6) {
      diag = "No recomendable: sube el avance"
      estado = "mal"
      R.avisos.push(`Carga de viruta ${fmt((cl / clMin) * 100)}% de la mínima recomendada: la fresa frota, se calienta, quema la madera o funde el plástico y se desafila rápido.`)
    } else if (cl < clMin) {
      diag = "Algo baja: sube un poco el avance"
      estado = "atencion"
      R.avisos.push("Si ves quemado o fundido, sube el avance o baja RPM.")
    } else if (cl > clMax * 1.5) {
      diag = "No recomendable: baja el avance"
      estado = "mal"
      R.avisos.push("Riesgo de romper la fresa, vibración y mal acabado. Baja el avance o la profundidad.")
    } else if (cl > clMax) {
      diag = "Algo alta: baja un poco el avance"
      estado = "atencion"
      R.avisos.push("Vigila vibración y ruido; baja un poco el avance si el acabado sale mal.")
    }
    // Ronda 12 (Irene): el veredicto ignoraba una profundidad por pasada excesiva
    const profP = num(e.profundidad)
    if (profP && profP > docTipico * 2) {
      diag = estado === "ok" ? "No recomendable: baja la profundidad por pasada" : `${diag} y baja la profundidad`
      estado = "mal"
      R.avisos.push(`Profundidad de ${fmt(profP, 1)} mm por pasada: más del doble de lo típico (${fmt(docTipico, 1)} mm). Riesgo de romper la fresa; haz más pasadas.`)
    } else if (profP && profP > docTipico * 1.3) {
      if (estado === "ok") { diag = "Algo profunda: baja un poco la profundidad"; estado = "atencion" }
      else diag = `${diag} y baja un poco la profundidad`
      R.avisos.push(`Profundidad de ${fmt(profP, 1)} mm por pasada, arriba de lo típico (${fmt(docTipico, 1)} mm). Vigila vibración.`)
    }
    // Ronda 13: velocidad de corte baja → primero subir RPM (sin tocar la carga de viruta), luego el avance
    const vcBaja = vc < M.vc[0] && rpm < rpmTope
    if (vcBaja) R.avisos.push(`Velocidad de corte baja (${fmt(vc)} m/min; típico ${M.vc[0]}–${M.vc[1]}). Antes de bajar el avance, sube las RPM.`)
    if (av > avMax) R.avisos.unshift(`Tu máquina sólo avanza ${fmt(avMax)} mm/min: el avance que escribiste no se alcanza.`)
    R.veredicto = diag
    R.estado = estado
    R.confianza = estado === "ok" ? 95 : estado === "atencion" ? 65 : 30
    const b = bloque(R, "Diagnóstico")
    b.filas.push({ etiqueta: "Carga de viruta actual", valor: `${fmt(cl, 3)} mm/filo`, nota: `recomendado ${fmt(clMin, 3)}–${fmt(clMax, 3)}` })
    b.filas.push({ etiqueta: "Velocidad de corte", valor: `${fmt(vc)} m/min`, nota: `típico ${M.vc[0]}–${M.vc[1]}` })
    b.filas.push({ etiqueta: "RPM de la calculadora para este caso", valor: fmt(rpmRef) })
    if (profP) b.filas.push({ etiqueta: "Profundidad por pasada", valor: `${fmt(profP, 2)} mm`, nota: profP > docTipico * 1.3 ? `alta: típico hasta ${fmt(docTipico, 1)} mm` : `típico hasta ${fmt(docTipico, 1)} mm` })
    const clObj = (clMin + clMax) / 2
    const b2 = bloque(R, "Qué cambiar")
    // RPM objetivo: si la velocidad de corte es baja, se suben hacia las de la calculadora (con margen)
    const rpmObj = vcBaja ? Math.min(rpmTope, Math.max(rpm, Math.round(rpmRef / 100) * 100)) : rpm
    const avIdeal = Math.round(rpmObj * Z * clObj)
    const campos: Record<string, number> = {}
    const partes: string[] = []
    let rpmSugF = rpmObj
    let avSugF = Math.min(avIdeal, avTope)
    if (avIdeal > avTope) {
      // El avance ideal pasa del tope: se baja la RPM para conservar la carga de viruta
      rpmSugF = Math.min(rpmTope, Math.round(avTope / (Z * clObj) / 100) * 100)
      b2.filas.push({ etiqueta: "Avance sugerido", valor: `${fmt(avTope)} mm/min`, nota: `90% del tope de tu máquina (${fmt(avMax)}); a esas RPM lo ideal pasaría de ahí` })
      b2.filas.push({ etiqueta: "RPM sugeridas con ese avance", valor: rpmSugF < 6000 ? "menos de 6,000: usa una fresa de menos filos" : fmt(rpmSugF) })
    } else {
      if (rpmObj !== rpm) b2.filas.push({ etiqueta: "Primero sube las RPM a", valor: fmt(rpmObj), nota: "así la fresa corta más rápido sin cambiar la viruta" })
      b2.filas.push({ etiqueta: rpmObj !== rpm ? "Avance a esas RPM" : "Avance sugerido a tus RPM", valor: `${fmt(avSugF)} mm/min`, nota: avSugF >= avTope ? "en el límite con margen de tu máquina" : undefined })
      const rpmA = av / (Z * clObj)
      b2.filas.push({ etiqueta: "RPM sugeridas a tu avance", valor: rpmA < 6000 ? "menos de 6,000: mejor sube el avance" : fmt(Math.min(rpmA, rpmTope)) })
    }
    if (estado !== "ok" || vcBaja) {
      const cambiaAv = Math.abs(avSugF - av) / av > 0.05
      if (rpmSugF !== rpm && rpmSugF >= 6000) { campos.rpm = rpmSugF; partes.push(`${fmt(rpmSugF)} RPM`) }
      if (cambiaAv) { campos.avance = avSugF; partes.push(`${fmt(avSugF)} mm/min`) }
    }
    // Ronda 13: la profundidad excesiva también se puede aplicar con un toque
    if (profP && profP > docTipico * 1.3) {
      const docSug = Math.max(0.1, Math.floor(docTipico * 10) / 10)
      campos.profundidad = docSug
      partes.push(`${fmt(docSug, 1)} mm por pasada`)
      b2.filas.push({ etiqueta: "Profundidad sugerida", valor: `${fmt(docSug, 1)} mm por pasada` })
    }
    if (partes.length) R.sugerencia = { texto: `Aplicar ${partes.join(", ")}`, campos }
    if (av >= avMax * 0.98 || rpm >= rpmMax * 0.98) R.avisos.push("Estás en el tope de tu máquina: deja margen (90% o menos) para que el avance real no se quede corto en curvas.")
    R.datos = { carga_viruta: r(cl, 4), recomendado_min: r(clMin, 3), recomendado_max: r(clMax, 3), diagnostico: diag }
    return R
  },
}
