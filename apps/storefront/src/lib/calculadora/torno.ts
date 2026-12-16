// Torno (manual y CNC): RPM, avance por vuelta, profundidad y número de pasadas, potencia,
// flecha (cuánto se dobla la pieza) y tiempo de corte.
//
// Son cuentas directas de maquinado (sin IA):
//   RPM = 1000 · Vc ÷ (π · D)                      Vc = velocidad de corte en m/min
//   Potencia de corte = ap · f · Vc · kc ÷ 60 000  kW (kc = fuerza específica del material, N/mm²)
//   Acabado teórico Ra = f² ÷ (32 · r) · 1000      µm (r = radio de la punta del inserto, mm)
//   Flecha = 2 · Fr · L³ ÷ (K · E · I)             K = 3 sin apoyo, ≈ 110 con contrapunto
//
// Las velocidades y avances son PUNTOS DE PARTIDA de rangos típicos de fabricantes de insertos
// (carburo recubierto) y de manuales de maquinado para HSS; no están calibrados con cortes del
// taller. Siempre se confirman con una prueba en un retazo.

import { type Calculadora, type Campo, type Entrada, type Preset, type Resultado, bloque, clamp, fmt, minutos, nuevo, num, opciones, r, txt } from "./comun"

export const TORNOS: Record<string, { nombre: string; rpmMax: number; kw: number; rig: number; nota: string }> = {
  mini: { nombre: "Mini torno de banco (7×12 / 7×14, ≈ 0.5 kW)", rpmMax: 2500, kw: 0.5, rig: 0.35, nota: "Poca potencia y poca rigidez: pasadas finas (0.2–0.5 mm) y avance bajo; mejor con insertos de filo vivo." },
  taller: { nombre: "Torno paralelo de taller (1–3 HP, manual o con lectura digital)", rpmMax: 2000, kw: 2.2, rig: 0.7, nota: "Cambia las RPM a mano: elige la banda de poleas más cercana a la calculada." },
  cnc_chico: { nombre: "Torno CNC de cama plana (tipo CK6140, 4–7.5 kW)", rpmMax: 3000, kw: 5.5, rig: 1, nota: "Usa velocidad de corte constante (G96) con tope de RPM (G50 o G92 según el control)." },
  cnc_servo: { nombre: "Torno CNC de producción (servo, 7.5–15 kW)", rpmMax: 4000, kw: 11, rig: 1.3, nota: "Con esa potencia el límite lo pone la fijación de la pieza y la vibración, no el motor." },
}
export const PRESETS_TORNO: Preset[] = Object.entries(TORNOS).map(([id, t]) => ({ id, nombre: t.nombre, valores: { maquina: id } }))

type MatT = {
  nombre: string
  grupo: string
  vc: number // carburo recubierto: velocidad de corte de arranque, m/min
  vcMin: number
  vcMax: number
  vcHss: number // acero rápido (HSS), m/min
  f: number // avance por vuelta de desbaste, mm/vuelta
  ap: number // profundidad máxima por pasada con rigidez 1, mm
  kc: number // fuerza específica de corte, N/mm²
  E: number // módulo de elasticidad, GPa
  refrigerante: string
  inserto: string
  nota: string
}
export const MAT_TORNO: Record<string, MatT> = {
  aluminio: { nombre: "Aluminio (6061, 7075)", grupo: "Metales", vc: 350, vcMin: 250, vcMax: 500, vcHss: 120, f: 0.2, ap: 3, kc: 700, E: 69, refrigerante: "taladrina o aceite ligero; con aire también sale bien", inserto: "Inserto sin recubrimiento, filo vivo pulido (tipo CCGT / DCGT / TCGT)", nota: "Filo vivo y pulido: el recubierto se llena de aluminio pegado. Si la viruta se enreda, sube el avance." },
  laton: { nombre: "Latón (CuZn, maquinado libre)", grupo: "Metales", vc: 200, vcMin: 150, vcMax: 300, vcHss: 90, f: 0.15, ap: 2.5, kc: 750, E: 100, refrigerante: "en seco o con aire", inserto: "Inserto de ángulo de corte neutro o ligeramente negativo, sin rompevirutas fuerte (tipo CCMT / TCMT)", nota: "Corta fácil y deja viruta corta. Un filo muy positivo se 'clava'; usa ángulo neutro." },
  cobre: { nombre: "Cobre y bronce suave", grupo: "Metales", vc: 180, vcMin: 120, vcMax: 250, vcHss: 60, f: 0.15, ap: 2, kc: 1000, E: 120, refrigerante: "taladrina; el cobre puro se pega al filo", inserto: "Inserto de filo vivo pulido (tipo CCGT / DCGT)", nota: "El cobre puro es gomoso: filo muy afilado y avance constante, sin dejar que la herramienta 'roce'." },
  acero_dulce: { nombre: "Acero al carbono (1018, 1020, A36)", grupo: "Metales", vc: 180, vcMin: 150, vcMax: 250, vcHss: 30, f: 0.18, ap: 2.5, kc: 1800, E: 210, refrigerante: "taladrina abundante (o en seco con carburo si hay buen flujo de viruta)", inserto: "Inserto recubierto con rompevirutas (tipo CNMG 120408 / WNMG 080408)", nota: "El material de todos los días. Si hay filo recrecido, sube un poco la velocidad." },
  acero_aleado: { nombre: "Acero aleado / medio carbono (1045, 4140)", grupo: "Metales", vc: 150, vcMin: 120, vcMax: 200, vcHss: 22, f: 0.15, ap: 2, kc: 2000, E: 210, refrigerante: "taladrina abundante", inserto: "Inserto recubierto con rompevirutas (tipo CNMG / WNMG), calidad para acero", nota: "Más duro que el dulce: baja un poco velocidad y profundidad." },
  inox: { nombre: "Acero inoxidable (304, 316)", grupo: "Metales", vc: 100, vcMin: 80, vcMax: 140, vcHss: 15, f: 0.12, ap: 1.5, kc: 2200, E: 195, refrigerante: "taladrina abundante, siempre", inserto: "Inserto recubierto para inoxidable, filo agudo (tipo CNMG / WNMG con calidad M)", nota: "Se endurece si la herramienta roza: avance firme, nunca 'dejar que patine'. No pares el giro con la herramienta tocando." },
  fundicion: { nombre: "Fundición gris", grupo: "Metales", vc: 130, vcMin: 100, vcMax: 180, vcHss: 25, f: 0.2, ap: 3, kc: 1100, E: 110, refrigerante: "en seco (el polvo de grafito se aspira)", inserto: "Inserto recubierto o cerámico para fundición (tipo CNMG calidad K)", nota: "Deja polvo y viruta quebradiza; la costra exterior desgasta: la primera pasada debe pasar por debajo de la costra." },
  delrin: { nombre: "Delrin / acetal (POM)", grupo: "Plásticos", vc: 200, vcMin: 150, vcMax: 300, vcHss: 150, f: 0.2, ap: 3, kc: 300, E: 3, refrigerante: "aire; sin taladrina si la pieza va a medirse", inserto: "Inserto de filo vivo pulido (el mismo del aluminio)", nota: "Se maquina muy bien. Deja que la pieza se enfríe antes de medir: se dilata con el calor." },
  nylon: { nombre: "Nylon / poliamida", grupo: "Plásticos", vc: 160, vcMin: 100, vcMax: 250, vcHss: 100, f: 0.2, ap: 3, kc: 300, E: 3, refrigerante: "aire", inserto: "Inserto de filo vivo pulido y ángulo positivo", nota: "Absorbe humedad y se estira: mide al final y deja 0.1–0.2 mm para la pasada de acabado." },
}

export const OPERACIONES: Record<string, { nombre: string; vc: number; f: number; ap: number }> = {
  cilindrado: { nombre: "Cilindrado exterior (bajar el diámetro)", vc: 1, f: 1, ap: 1 },
  refrentado: { nombre: "Refrentado (aplanar la cara)", vc: 1, f: 0.9, ap: 0.6 },
  tronzado: { nombre: "Tronzado (cortar la pieza)", vc: 0.6, f: 0.35, ap: 1 },
  barrenado: { nombre: "Barrenado interior (agrandar un agujero)", vc: 0.8, f: 0.7, ap: 0.5 },
}

const SOBRANTE_ACABADO = 0.3 // mm de radio que se deja para la pasada de acabado

const CAMPOS: Campo[] = [
  { k: "maquina", basico: true, etiqueta: "Tu torno", tipo: "opcion", opciones: opciones(TORNOS), inicial: "taller", seccion: "Máquina", maquina: true, explica: "La potencia y la rigidez del torno deciden qué tan profundo puedes cortar en cada pasada." },
  { k: "rpm_max", etiqueta: "RPM máximas del husillo", tipo: "numero", unidad: "rpm", seccion: "Máquina", maquina: true, ayuda: "Vacío = lo típico de tu tipo de torno." },
  { k: "potencia_kw", etiqueta: "Potencia del motor", tipo: "numero", unidad: "kW", seccion: "Máquina", maquina: true, ayuda: "Vacío = lo típico de tu tipo de torno. 1 HP ≈ 0.75 kW." },
  { k: "material", basico: true, etiqueta: "Material de la pieza", tipo: "opcion", opciones: opciones(MAT_TORNO), inicial: "acero_dulce", seccion: "Material", req: true },
  { k: "herramienta", etiqueta: "Herramienta de corte", tipo: "opcion", opciones: [{ v: "carburo", t: "Inserto de carburo" }, { v: "hss", t: "Buril de acero rápido (HSS)" }], inicial: "carburo", seccion: "Herramienta", explica: "El carburo corta de 4 a 8 veces más rápido que el buril de acero rápido, pero necesita más rigidez." },
  { k: "radio_punta", etiqueta: "Radio de la punta", tipo: "opcion", opciones: [{ v: "0.2", t: "0.2 mm (acabado fino, mini torno)" }, { v: "0.4", t: "0.4 mm (el más común)" }, { v: "0.8", t: "0.8 mm (desbaste fuerte)" }], inicial: "0.4", seccion: "Herramienta", explica: "Punta más redonda = mejor acabado y más resistencia, pero más fuerza contra la pieza." },
  { k: "operacion", basico: true, etiqueta: "¿Qué vas a hacer?", tipo: "opcion", opciones: opciones(OPERACIONES), inicial: "cilindrado", seccion: "Trabajo", explica: "Cilindrado = bajar el diámetro. Refrentado = dejar plana la cara. Tronzado = cortar la pieza de la barra. Barrenado = agrandar un agujero por dentro." },
  { k: "diametro", basico: true, etiqueta: "Diámetro de la pieza (o del agujero inicial)", tipo: "numero", unidad: "mm", inicial: 30, seccion: "Pieza", req: true, min: 1, max: 600 },
  { k: "diametro_final", basico: true, etiqueta: "Diámetro final", tipo: "numero", unidad: "mm", inicial: 24, seccion: "Pieza", si: { k: "operacion", v: ["cilindrado", "barrenado"] } },
  { k: "longitud", basico: true, etiqueta: "Largo que se trabaja", tipo: "numero", unidad: "mm", inicial: 80, seccion: "Pieza", si: { k: "operacion", v: ["cilindrado", "barrenado"] }, ayuda: "En barrenado, la profundidad del agujero." },
  { k: "sobrante", etiqueta: "Material a quitar de la cara", tipo: "numero", unidad: "mm", inicial: 1, seccion: "Pieza", si: { k: "operacion", v: "refrentado" } },
  { k: "apoyo", etiqueta: "Apoyo de la pieza", tipo: "opcion", opciones: [{ v: "ninguno", t: "Sólo el chuck (en voladizo)" }, { v: "contrapunto", t: "Con contrapunto" }, { v: "luneta", t: "Con luneta" }], inicial: "ninguno", seccion: "Pieza", si: { k: "operacion", v: "cilindrado" }, explica: "Una pieza larga y delgada se dobla al empujarla la herramienta y queda cónica. El contrapunto o la luneta la sostienen." },
  { k: "acabado", etiqueta: "Pasada final de acabado", tipo: "opcion", opciones: [{ v: "si", t: "Sí, dejar 0.3 mm para el acabado" }, { v: "no", t: "No, sólo desbaste" }], inicial: "si", seccion: "Acabado", si: { k: "operacion", v: "cilindrado" } },
  { k: "ra_objetivo", etiqueta: "Acabado superficial buscado (Ra)", tipo: "numero", unidad: "µm", inicial: 1.6, seccion: "Acabado", si: { k: "operacion", v: ["cilindrado", "refrentado"] }, ayuda: "3.2 = acabado normal de torno · 1.6 = bueno · 0.8 = fino.", explica: "Ra es qué tan rugosa queda la superficie: menor número, más lisa. Se logra bajando el avance y con punta más redonda." },
]

// Segundos de corte para recorrer un radio de la cara (refrentado y tronzado). Con velocidad de
// corte constante (CNC) las RPM suben hacia el centro y el tiempo es π·R² ÷ (1000·Vc·f); sin ella
// (torno manual) las RPM son fijas.
const minFrente = (R: number, vc: number, f: number, n: number, css: boolean) => (css ? (Math.PI * R * R) / (1000 * vc * f) : R / (f * n))

export const calcTorno = (e: Entrada): Resultado => {
  const R = nuevo("Torno: velocidad, avance, pasadas, potencia y tiempo")
  const idMaq = txt(e.maquina)
  const T = TORNOS[idMaq] || TORNOS.taller
  const M = MAT_TORNO[txt(e.material)] || MAT_TORNO.acero_dulce
  const idOp = OPERACIONES[txt(e.operacion)] ? txt(e.operacion) : "cilindrado"
  const OP = OPERACIONES[idOp]
  const hss = txt(e.herramienta) === "hss"
  const rpmMax = num(e.rpm_max) && (num(e.rpm_max) as number) > 0 ? (num(e.rpm_max) as number) : T.rpmMax
  const kw = num(e.potencia_kw) && (num(e.potencia_kw) as number) > 0 ? (num(e.potencia_kw) as number) : T.kw
  const rn = num(e.radio_punta) || 0.4
  const D0 = num(e.diametro)
  const Df = num(e.diametro_final)
  const L = num(e.longitud)
  const css = idMaq.startsWith("cnc")
  const conLargo = idOp === "cilindrado" || idOp === "barrenado"

  if (!D0 || D0 <= 0) R.faltan.push("Diámetro de la pieza (mm)")
  if (conLargo && !(Df && Df > 0)) R.faltan.push(idOp === "barrenado" ? "Diámetro final del agujero (mm)" : "Diámetro final (mm)")
  if (conLargo && !(L && L > 0)) R.faltan.push(idOp === "barrenado" ? "Profundidad del agujero (mm)" : "Largo que se trabaja (mm)")
  if (!D0 || D0 <= 0) {
    R.confianza = 30
    return R
  }

  // ---------- velocidad y RPM ----------
  const Dref = idOp === "barrenado" ? Df || D0 : D0
  const vcBase = hss ? M.vcHss : M.vc
  const vcIdeal = vcBase * OP.vc
  const nIdeal = (1000 * vcIdeal) / (Math.PI * Dref)
  const n = Math.max(20, Math.min(nIdeal, rpmMax))
  const topeRpm = nIdeal > rpmMax
  const vc = (Math.PI * Dref * n) / 1000
  const b1 = bloque(R, "Velocidad y giro")
  b1.filas.push({ etiqueta: "Velocidad de corte", valor: `${fmt(vcIdeal)} m/min`, nota: hss ? "buril de acero rápido" : `rango del carburo ${fmt(M.vcMin)}–${fmt(M.vcMax)} m/min` })
  b1.filas.push({ etiqueta: "RPM del husillo", valor: `${fmt(n)} rpm`, nota: topeRpm ? `tope de tu torno (${fmt(rpmMax)} rpm): la velocidad real baja a ${fmt(vc)} m/min` : css ? `con velocidad constante (G96) las RPM suben al reducir el diámetro; tope ${fmt(rpmMax)}` : "para el diámetro más grande; en torno manual usa la banda más cercana", destacado: true })
  if (topeRpm) R.confianza -= 5
  if (topeRpm && vc < M.vcMin * 0.5 && !hss) R.avisos.push(`Con ${fmt(n)} rpm el carburo trabaja a ${fmt(vc)} m/min, muy por debajo de lo ideal (${fmt(M.vcMin)}+): se desgasta antes y deja peor acabado. Un buril de acero rápido (HSS) rinde mejor a esa velocidad.`)
  if (D0 > 150 && n > 1500) R.avisos.push("Pieza de diámetro grande a RPM altas: si no está bien balanceada vibra y puede soltarse. Baja las RPM y revisa que el chuck apriete parejo.")

  // ---------- avance ----------
  const fRig = clamp(0.6 + 0.4 * T.rig, 0.65, 1.1)
  let f = M.f * OP.f * fRig * (hss ? 0.8 : 1)
  if (idOp !== "tronzado") f = Math.min(f, 0.5 * rn) // regla: el avance no pasa de la mitad del radio de la punta
  f = Math.max(0.03, r(f, 3))

  // ---------- profundidad por pasada ----------
  const apRig = M.ap * T.rig * (hss ? 0.7 : 1) * OP.ap
  const apPot = (kw * 0.85 * 0.8 * 60000) / (vc * f * M.kc) // usa hasta 85 % de la potencia, con 80 % de rendimiento
  const radialTotal = conLargo && Df ? Math.abs(D0 - Df) / 2 : 0
  const conAcabado = idOp === "cilindrado" && txt(e.acabado) !== "no"
  const apApoyo = txt(e.apoyo) || "ninguno"
  const K = apApoyo === "ninguno" ? 3 : 110
  const Dprom = idOp === "cilindrado" && Df ? (D0 + Df) / 2 : Dref
  const flecha = (ap: number, fx: number) => {
    // error en el diámetro (mm): la herramienta empuja radialmente con ≈ 40 % de la fuerza de corte
    if (!(L && L > 0) || idOp !== "cilindrado") return 0
    const Fr = 0.4 * ap * fx * M.kc
    const I = (Math.PI * Math.pow(Dprom, 4)) / 64
    return (2 * Fr * Math.pow(L, 3)) / (K * M.E * 1000 * I)
  }
  const TOL_DESBASTE = 0.2 // mm en el diámetro; la pasada de acabado lo corrige
  let apLim = Math.min(apRig, apPot)
  let porFlecha = false
  if (idOp === "cilindrado" && L) {
    const err = flecha(apLim, f)
    if (err > TOL_DESBASTE) {
      apLim = (apLim * TOL_DESBASTE) / err
      porFlecha = true
    }
  }
  apLim = Math.max(0.1, apLim)
  const b2 = bloque(R, "Avance y profundidad")
  b2.filas.push({ etiqueta: "Avance", valor: `${fmt(f, 3)} mm/vuelta`, nota: `${fmt(f * n)} mm/min a ${fmt(n)} rpm`, destacado: true })

  // ---------- pasadas y tiempo ----------
  let tMin = 0
  let apPasada = apLim
  let pasadas = 1
  const ACERCAMIENTO = 2 // mm de entrada y salida de la herramienta
  if (idOp === "cilindrado" || idOp === "barrenado") {
    if (Df && L) {
      const util = Math.max(0, radialTotal - (conAcabado ? SOBRANTE_ACABADO : 0))
      if (radialTotal <= 0) R.avisos.push("El diámetro final es igual al inicial: no hay material que quitar.")
      else if (idOp === "cilindrado" && Df > D0) R.avisos.push("El diámetro final es mayor que el inicial: en cilindrado sólo se puede bajar el diámetro.")
      else if (idOp === "barrenado" && Df < D0) R.avisos.push("El diámetro final es menor que el del agujero inicial: en barrenado sólo se puede agrandar.")
      pasadas = util > 0 ? Math.ceil(util / apLim) : 0
      apPasada = pasadas ? util / pasadas : 0
      const tDes = pasadas * ((L + ACERCAMIENTO) / (f * n))
      tMin = tDes
      b2.filas.push({ etiqueta: "Profundidad por pasada", valor: pasadas ? `${fmt(apPasada, 2)} mm de radio` : "—", nota: pasadas ? `${fmt(apPasada * 2, 2)} mm menos de diámetro por pasada${porFlecha ? " · limitada porque la pieza se dobla" : apPot < apRig ? " · limitada por la potencia del motor" : ""}` : undefined, destacado: true })
      b2.filas.push({ etiqueta: "Pasadas de desbaste", valor: `${pasadas}` })
      if (conAcabado && idOp === "cilindrado") {
        const ra = num(e.ra_objetivo) || 1.6
        const fAc = clamp(Math.sqrt((ra * 32 * rn) / 1000), 0.04, 0.25)
        const nAc = Math.min((1000 * vcBase * 1.15) / (Math.PI * Df), rpmMax)
        tMin += (L + ACERCAMIENTO) / (fAc * nAc)
        b2.filas.push({ etiqueta: "Pasada de acabado", valor: `${fmt(SOBRANTE_ACABADO, 1)} mm de radio a ${fmt(fAc, 3)} mm/vuelta`, nota: `${fmt(nAc)} rpm · Ra teórico ${fmt(((fAc * fAc) / (32 * rn)) * 1000, 2)} µm (en la práctica sale 1.5–2 veces más)`, destacado: true })
        const errAc = flecha(SOBRANTE_ACABADO, fAc)
        if (errAc > 0.03) R.avisos.push(`En la pasada de acabado la pieza se dobla ≈ ${fmt(errAc, 2)} mm de diámetro: queda cónica. Usa contrapunto o luneta, o da una segunda pasada sin profundidad ("pasada de resorte").`)
      }
      if (idOp === "barrenado") {
        R.avisos.push("Barrenado: usa la barra más gruesa que quepa en el agujero y que sobresalga lo mínimo (máx. 4 veces su diámetro en acero, 7 en carburo). Es lo que más vibra en el torno.")
        if (L / D0 > 4) R.avisos.push(`Agujero profundo (${fmt(L / D0, 1)} veces su diámetro): baja avance y profundidad a la mitad o usa barra de carburo / antivibración.`)
        R.confianza -= 5
      }
    }
  } else if (idOp === "refrentado") {
    const sobrante = num(e.sobrante) ?? 1
    const apAx = Math.max(0.1, Math.min(apLim, sobrante))
    pasadas = Math.max(1, Math.ceil(sobrante / apAx))
    apPasada = sobrante / pasadas
    tMin = pasadas * minFrente(D0 / 2, vc, f, n, css)
    b2.filas.push({ etiqueta: "Profundidad por pasada", valor: `${fmt(apPasada, 2)} mm`, destacado: true })
    b2.filas.push({ etiqueta: "Pasadas", valor: `${pasadas}` })
    if (txt(e.operacion) === "refrentado" && !css) R.supuestos.push("Torno manual: las RPM se quedan fijas en el valor calculado para el diámetro más grande.")
    const ra = num(e.ra_objetivo) || 1.6
    const fAc = clamp(Math.sqrt((ra * 32 * rn) / 1000), 0.04, 0.25)
    if (fAc < f) b2.filas.push({ etiqueta: "Para el acabado buscado", valor: `${fmt(fAc, 3)} mm/vuelta en la última pasada`, nota: `Ra teórico ${fmt(ra, 1)} µm` })
  } else if (idOp === "tronzado") {
    apPasada = 0
    tMin = minFrente(D0 / 2, vc, f, n, css)
    b2.filas.push({ etiqueta: "Avance de tronzado", valor: `${fmt(f, 3)} mm/vuelta`, nota: "constante; baja a la mitad el último milímetro", destacado: true })
    R.avisos.push("Tronzado: pon la cuchilla exactamente a la altura del centro y lo más cerca del chuck que se pueda; sin taladrina se atora. Cuando falten 2 mm baja el avance a la mitad para que la pieza no se rompa y se lleve la cuchilla.")
    if (D0 > 40) R.avisos.push("Con diámetros grandes (más de 40 mm) la cuchilla tiene que salir mucho: usa una cuchilla alta y de buena marca, y afloja el avance si sientes vibración.")
  }

  // ---------- potencia y rigidez ----------
  const apFuerza = idOp === "tronzado" ? 3 : apPasada || apLim
  const pCorte = (apFuerza * f * vc * M.kc) / 60000 // kW en el filo
  const pMotor = pCorte / 0.8
  const b3 = bloque(R, "Potencia y rigidez")
  b3.filas.push({ etiqueta: "Potencia que pide el corte", valor: `${fmt(pMotor, 2)} kW`, nota: `${fmt((pMotor / kw) * 100)} % de tu motor (${fmt(kw, 1)} kW)`, medidor: { valor: (pMotor / kw) * 100, escalaMin: 0, escalaMax: 120, okMin: 20, okMax: 85 } })
  if (pMotor > kw) R.avisos.push("El corte pide más potencia de la que tiene el motor: el husillo se frena o la banda patina. Baja la profundidad o el avance.")
  if (idOp === "cilindrado" && L && D0) {
    const ld = L / D0
    const err = flecha(apPasada || apLim, f)
    b3.filas.push({ etiqueta: "Largo ÷ diámetro", valor: fmt(ld, 1), nota: apApoyo === "ninguno" ? "sin apoyo, hasta 3 veces el diámetro se trabaja sin problema" : "con apoyo en el extremo" })
    b3.filas.push({ etiqueta: "Pieza que se dobla", valor: `${fmt(err, 3)} mm en el diámetro`, nota: err > 0.1 ? "queda cónica: apoya la pieza" : "dentro de lo aceptable" })
    if (ld > 3 && apApoyo === "ninguno") R.avisos.push(`La pieza mide ${fmt(ld, 1)} veces su diámetro y sólo la sostiene el chuck: se dobla y queda cónica. Usa contrapunto (hasta unas 8 veces) o luneta (más de 8).`)
    if (ld > 8 && apApoyo !== "luneta") R.avisos.push("Más de 8 veces el diámetro: además del contrapunto necesita luneta, o dar la última pasada con la herramienta cerca de ella.")
  }

  // ---------- tiempo ----------
  if (tMin > 0) {
    const b4 = bloque(R, "Tiempo")
    b4.filas.push({ etiqueta: "Tiempo de corte", valor: minutos(tMin), nota: "sólo el filo cortando: no incluye cargar la pieza, cambiar herramienta ni medir", destacado: true })
  }

  // ---------- consejos, herramienta y supuestos ----------
  R.recomendacion = { titulo: "Herramienta recomendada", nombre: M.inserto, porque: `Es la geometría que mejor corta ${M.nombre.split(" (")[0].toLowerCase()}: ${M.nota}`, aplicada: false }
  R.consejos.push(`Refrigerante: ${M.refrigerante}.`)
  R.consejos.push(T.nota)
  R.consejos.push("Seguridad: sin guantes, sin mangas ni cadenas sueltas, y saca la llave del chuck antes de encender. Una barra que sobresale del husillo debe ir protegida.")
  R.supuestos.push("Velocidades y avances de rangos típicos de fabricantes de insertos y manuales de maquinado, todavía sin calibrar con cortes de un taller: hay que confirmarlos con una prueba.")
  R.supuestos.push(`Fuerza de corte de ${fmt(M.kc)} N/mm² (valor medio del material) y 80 % de rendimiento del motor.`)
  R.confianza = clamp(R.confianza - 22 - R.faltan.length * 10, 20, 100)

  R.datos = {
    rpm: r(n, 0),
    velocidad_corte: r(vc, 0),
    avance_mm_vuelta: r(f, 3),
    avance_mm_min: r(f * n, 0),
    profundidad_pasada: r(apPasada, 2),
    pasadas,
    potencia_kw: r(pMotor, 2),
    tiempo_min: r(tMin, 3),
  }
  return R
}

export const TORNO: Calculadora = {
  id: "torno",
  nombre: "Torno",
  proceso: "torno",
  resumen: "RPM, avance por vuelta, pasadas, potencia del motor, cuánto se dobla la pieza y tiempo de corte para torno manual y CNC.",
  campos: CAMPOS,
  calcular: calcTorno,
}
