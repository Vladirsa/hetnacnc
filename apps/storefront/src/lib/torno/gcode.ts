/**
 * HETNA TURN STUDIO — Generador de G-code (Node/TypeScript)
 *
 * Laboratorio CAM > Torno 4 ejes (/cam/torno). Port del generador del
 * prototipo (torneado_perfil.py / hetna-turn-studio-ui.jsx). Corre en el
 * servidor de Next.js (POST /api/cam/torno): NO necesita Python.
 *
 * CONVENCIÓN DE EJES (la de tu router con 4to eje):
 *   A = eje rotativo (gira la pieza)
 *   X = longitud a lo largo de la pieza (el eje A va montado paralelo a X,
 *       como en casi todos los routers; se puede elegir Y si el tuyo va
 *       atravesado)
 *   Z = radio de corte (Z0 calibrado en el CENTRO del eje rotativo)
 *
 * AVANCE: por defecto G94 (mm/min), que es lo que Mach3 y Mach4 corren sin
 * problema. Como esos controles suman los grados del eje A como si fueran
 * milímetros, la F de cada bloque se calcula para que el bloque dure lo que
 * debe durar según las RPM de la pieza (igual que hacen los posprocesadores
 * "wrap" de Vectric). Opcionalmente G93 (tiempo inverso, F = 1 / minutos del
 * bloque), que es exacto en LinuxCNC pero en Mach3 no es confiable.
 *
 * CÓMO SE CORTA: cada pasada es una espiral. Mientras la fresa avanza
 * a lo largo, la pieza gira; por cada vuelta completa la fresa avanza un
 * "paso" (lead). El ángulo A se ACUMULA dentro de cada pasada
 * (0, 144, 288, 432...). Al empezar la siguiente pasada se pone G92 A0: el
 * contador vuelve a cero SIN mover la pieza. Así no desenrolla cientos de
 * vueltas en vacío (lo que haría un G0 A0) y los números no crecen sin fin.
 */

import {
  Segmento,
  TipoSegmento,
  Tallados,
  Estrias,
  Espiral,
  Grabado,
  Relieve,
  anguloEspiral,
  radioEn,
  longitudTotal,
  radioMaximo,
  radioMinEnRango,
  MATERIAL_PRESETS,
} from "./pieza";

export interface ParametrosMaquina {
  stockWidthMm: number;
  startOffsetMm: number;
  endOffsetMm: number;
  safeZClearanceMm: number;
}

/** Forma de la punta: de ella depende cuánto se separa la fresa de un escalón. */
export type TipoFresa = "plana" | "bola";

export interface ParametrosHerramienta {
  toolDiameterMm: number;
  feed: number;
  /** Si falta se trata como plana, que es la que más se separa: nunca corta de más. */
  tipo?: TipoFresa;
}

export interface ParametrosRpm {
  /** RPM de la PIEZA (mandril), no de la fresa */
  rpmCilindrado: number;
  rpmDesbaste: number;
  rpmAcabado: number;
}

export type OrigenPunto = "mandril" | "contrapunto";
/** Eje lineal que recorre el largo de la pieza (el eje A gira sobre él). */
export type EjeLargo = "X" | "Y";
import { CONTROLES_TORNO, RITMOS, controlTornoDe, type ControlTorno, type ModoAvance, type RitmoTorno } from "./controles";
export { CONTROLES_TORNO, RITMOS, controlTornoDe, type ControlTorno, type ModoAvance, type RitmoTorno };
export interface EntradaGCode {
  segmentos: Segmento[];
  material: string;
  maquina: ParametrosMaquina;
  herramienta: ParametrosHerramienta;
  rpm: ParametrosRpm;
  origenPunto: OrigenPunto;
  ejeLargo?: EjeLargo;
  avance?: ModoAvance;
  /** Control de destino: decide el avance (G94/G93) y el formato del archivo que se entrega */
  control?: ControlTorno;
  /**
   * Mach3 con «Use Radius for Feedrate» ENCENDIDO: el «Rotation Radius» del eje A capturado en Mach3
   * (pantalla Settings), que es la distancia del cero de Z al centro del giro. Mach3 le SUMA la Z del
   * momento y mide el giro como arco a ese radio; la F se calcula igual. Aquí Z0 va en el centro, así
   * que lo correcto en Mach3 es casi cero (0.001; con 0 exacto se apaga la función).
   * Sin dato o 0 = apagado: los grados se cuentan como milímetros.
   */
  radioMach3?: number;
  numPasadasDesbaste?: number;
  /** Estrías y espiral, que se cortan después del acabado */
  tallados?: Tallados;
  /** Cuánto material se quita por pasada y por vuelta al escuadrar y desbastar. Sin dato: «cuidadoso», el de siempre. */
  ritmo?: RitmoTorno;
  /**
   * Cómo se desbasta. «techo» (el de siempre): todas las pasadas recorren la pieza entera, bajando en proporción.
   * «niveles»: se baja por capas y cada capa sólo recorre los tramos donde todavía falta quitar material.
   */
  desbaste?: "techo" | "niveles";
  /**
   * Giro automático: las RPM capturadas valen para lo más grueso de cada etapa; donde la pieza es más delgada gira más
   * rápido, de modo que la superficie pasa bajo la fresa a la misma velocidad. Nunca gira más lento que con RPM fijas.
   */
  giro?: GiroAutomatico;
}

export interface GiroAutomatico {
  /** lo más que se le pide al eje A, en vueltas por minuto de la pieza */
  rpmTope: number;
}

export interface ResultadoGCode {
  gcode: string;
  totalLineas: number;
  longitudTotalMm: number;
  radioMaximoMm: number;
  /** Minutos aproximados de corte (sin contar movimientos rápidos) */
  minutosEstimados: number;
  /** Avisos para el usuario (datos que no cuadran, cosas por revisar) */
  avisos: string[];
  /** En qué se va el tiempo de corte: minutos de cada etapa */
  minutosPorEtapa: { cilindrado: number; desbaste: number; acabado: number; tallados: number };
  /** Lo más que se le pide girar a la pieza en cada etapa (rpm) */
  rpmPico: { cilindrado: number; desbaste: number; acabado: number };
}

// ── Límites de lo que acepta el generador ──────────────────────────────
// Protegen al servidor (una pieza de 50 m sería un programa de millones de
// líneas) y al usuario (una fresa de 0.01 mm o 5000 rpm de pieza no existen).
export const LIMITES = {
  maxSegmentos: 60,
  maxLargoMm: 3000,
  maxRadioMm: 300,
  maxStockMm: 600,
  herramientaMm: [1, 50] as const,
  rpmPieza: [1, 600] as const,
  maxPasadasDesbaste: 40,
  maxTrazosGrabado: 3000,
  maxPuntosGrabado: 40_000,
  maxLadoRelieve: 320,
  maxLineas: 250_000,
};

const TIPOS: TipoSegmento[] = ["cilindro", "cono", "esfera", "cova"];

const num = (v: unknown): number => (typeof v === "number" ? v : Number(v));
const finito = (v: unknown) => Number.isFinite(num(v));

/**
 * Revisa lo que mandó el navegador y lo convierte en una entrada limpia.
 * Devuelve el error en palabras de taller, no en términos de programación.
 */
export function validarEntrada(body: unknown): { ok: true; entrada: EntradaGCode } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, any>;
  const segs = Array.isArray(b.segmentos) ? b.segmentos : [];
  if (!segs.length) return { ok: false, error: "Falta el diseño: agrega al menos un segmento a la pieza." };
  if (segs.length > LIMITES.maxSegmentos)
    return { ok: false, error: `Son demasiados segmentos (máximo ${LIMITES.maxSegmentos}).` };

  const segmentos: Segmento[] = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i] ?? {};
    const n = i + 1;
    if (!TIPOS.includes(s.tipo)) return { ok: false, error: `El segmento ${n} tiene un tipo que no existe.` };
    if (![s.inicioY, s.finY, s.radioInicio, s.radioFin].every(finito))
      return { ok: false, error: `El segmento ${n} tiene un número vacío o inválido.` };
    const seg: Segmento = {
      id: String(s.id ?? `seg-${n}`).slice(0, 60),
      tipo: s.tipo,
      inicioY: num(s.inicioY),
      finY: num(s.finY),
      radioInicio: num(s.radioInicio),
      radioFin: num(s.radioFin),
    };
    if (seg.inicioY < 0) return { ok: false, error: `El segmento ${n} empieza antes de 0 mm.` };
    if (seg.finY <= seg.inicioY) return { ok: false, error: `En el segmento ${n}, "Termina" debe ser mayor que "Empieza".` };
    if (seg.finY > LIMITES.maxLargoMm)
      return { ok: false, error: `La pieza no puede medir más de ${LIMITES.maxLargoMm} mm de largo.` };
    if (seg.radioInicio <= 0 || seg.radioFin <= 0)
      return { ok: false, error: `En el segmento ${n} los radios deben ser mayores que 0.` };
    if (seg.radioInicio > LIMITES.maxRadioMm || seg.radioFin > LIMITES.maxRadioMm)
      return { ok: false, error: `En el segmento ${n} el radio pasa de ${LIMITES.maxRadioMm} mm.` };
    segmentos.push(seg);
  }

  const m = (b.maquina ?? {}) as Record<string, unknown>;
  const h = (b.herramienta ?? {}) as Record<string, unknown>;
  const r = (b.rpm ?? {}) as Record<string, unknown>;
  const numeros = [m.stockWidthMm, m.startOffsetMm, m.endOffsetMm, m.safeZClearanceMm, h.toolDiameterMm, r.rpmCilindrado, r.rpmDesbaste, r.rpmAcabado];
  if (!numeros.every(finito)) return { ok: false, error: "Faltan datos de la máquina, la fresa o las RPM." };

  const maquina: ParametrosMaquina = {
    stockWidthMm: num(m.stockWidthMm),
    startOffsetMm: num(m.startOffsetMm),
    endOffsetMm: num(m.endOffsetMm),
    safeZClearanceMm: num(m.safeZClearanceMm),
  };
  if (maquina.stockWidthMm <= 0 || maquina.stockWidthMm > LIMITES.maxStockMm)
    return { ok: false, error: `El ancho del bloque debe estar entre 1 y ${LIMITES.maxStockMm} mm.` };
  if (maquina.startOffsetMm < 0 || maquina.endOffsetMm < 0 || maquina.startOffsetMm > 500 || maquina.endOffsetMm > 500)
    return { ok: false, error: "Los márgenes de inicio y fin deben estar entre 0 y 500 mm." };
  if (maquina.safeZClearanceMm < 1 || maquina.safeZClearanceMm > 200)
    return { ok: false, error: "El retiro seguro en Z debe estar entre 1 y 200 mm." };

  const herramienta: ParametrosHerramienta = {
    toolDiameterMm: num(h.toolDiameterMm),
    feed: finito(h.feed) ? num(h.feed) : 0,
    tipo: h.tipo === "bola" ? "bola" : "plana",
  };
  const [dMin, dMax] = LIMITES.herramientaMm;
  if (herramienta.toolDiameterMm < dMin || herramienta.toolDiameterMm > dMax)
    return { ok: false, error: `El diámetro de la fresa debe estar entre ${dMin} y ${dMax} mm.` };

  const rpm: ParametrosRpm = {
    rpmCilindrado: num(r.rpmCilindrado),
    rpmDesbaste: num(r.rpmDesbaste),
    rpmAcabado: num(r.rpmAcabado),
  };
  const [rMin, rMaxRpm] = LIMITES.rpmPieza;
  if ([rpm.rpmCilindrado, rpm.rpmDesbaste, rpm.rpmAcabado].some((v) => v < rMin || v > rMaxRpm))
    return { ok: false, error: `Las RPM de la pieza deben estar entre ${rMin} y ${rMaxRpm}.` };

  const material = typeof b.material === "string" && b.material in MATERIAL_PRESETS ? b.material : "generico";
  const origenPunto: OrigenPunto = b.origenPunto === "contrapunto" ? "contrapunto" : "mandril";
  const ejeLargo: EjeLargo = b.ejeLargo === "Y" ? "Y" : "X";
  // con un control elegido, el avance es el de ese control; sin él, el que venga (compatibilidad)
  const control = controlTornoDe(b.control, b.avance);
  let radioMach3: number | undefined;
  if (control === "mach3" && b.radioMach3 !== undefined && b.radioMach3 !== null && b.radioMach3 !== 0 && b.radioMach3 !== "") {
    const r = Number(b.radioMach3);
    if (!Number.isFinite(r) || r < 0.001 || r > 500) return { ok: false, error: "El radio de giro de Mach3 (Rotation Radius) debe estar entre 0.001 y 500 mm." };
    radioMach3 = r;
  }
  const avance: ModoAvance = CONTROLES_TORNO.find((c) => c.id === control)!.avance;
  const numPasadasDesbaste = finito(b.numPasadasDesbaste)
    ? Math.min(LIMITES.maxPasadasDesbaste, Math.max(1, Math.round(num(b.numPasadasDesbaste))))
    : undefined;

  const ritmo: RitmoTorno | undefined = typeof b.ritmo === "string" && b.ritmo in RITMOS ? (b.ritmo as RitmoTorno) : undefined;
  const desbaste = b.desbaste === "niveles" ? ("niveles" as const) : undefined;
  let giro: GiroAutomatico | undefined;
  if (b.giro && typeof b.giro === "object") {
    const tope = num(b.giro.rpmTope);
    if (!Number.isFinite(tope) || tope < rMin || tope > rMaxRpm) return { ok: false, error: `El giro máximo de la pieza debe estar entre ${rMin} y ${rMaxRpm} RPM.` };
    giro = { rpmTope: tope };
  }

  const largoPieza = Math.max(...segmentos.map((x) => x.finY));
  const t = (b.tallados ?? {}) as Record<string, any>;
  const tallados: Tallados = {};

  if (t.estrias?.activo) {
    const e = t.estrias;
    if (![e.cantidad, e.yDesde, e.yHasta, e.profundidad].every(finito))
      return { ok: false, error: "Faltan datos de las estrías." };
    const est: Estrias = {
      activo: true,
      cantidad: Math.round(num(e.cantidad)),
      yDesde: num(e.yDesde),
      yHasta: num(e.yHasta),
      profundidad: num(e.profundidad),
    };
    if (est.cantidad < 1 || est.cantidad > 60) return { ok: false, error: "Las estrías deben ser entre 1 y 60." };
    const err = revisarTramo("las estrías", est.yDesde, est.yHasta, est.profundidad, segmentos, largoPieza);
    if (err) return { ok: false, error: err };
    tallados.estrias = est;
  }

  if (t.espiral?.activo) {
    const e = t.espiral;
    if (![e.entradas, e.paso, e.yDesde, e.yHasta, e.profundidad].every(finito))
      return { ok: false, error: "Faltan datos de la espiral." };
    const esp: Espiral = {
      activo: true,
      entradas: Math.round(num(e.entradas)),
      paso: num(e.paso),
      yDesde: num(e.yDesde),
      yHasta: num(e.yHasta),
      profundidad: num(e.profundidad),
      sentido: e.sentido === "izquierda" ? "izquierda" : "derecha",
    };
    if (esp.entradas < 1 || esp.entradas > 8) return { ok: false, error: "La espiral puede tener de 1 a 8 hilos." };
    if (esp.paso < 5 || esp.paso > 2000) return { ok: false, error: "El paso de la espiral debe estar entre 5 y 2000 mm por vuelta." };
    const err = revisarTramo("la espiral", esp.yDesde, esp.yHasta, esp.profundidad, segmentos, largoPieza);
    if (err) return { ok: false, error: err };
    tallados.espiral = esp;
  }

  // Grabado y relieve: ocupan un tramo a lo largo y un arco de la vuelta
  const zona = (que: string, e: Record<string, any>): string | null => {
    if (![e.yDesde, e.largo, e.arco, e.anguloInicio, e.profundidad].every(finito)) return `Faltan datos de ${que}.`;
    if (num(e.arco) < 5 || num(e.arco) > 360) return `El arco de ${que} debe estar entre 5 y 360 grados.`;
    if (Math.abs(num(e.anguloInicio)) > 3600) return `El ángulo de inicio de ${que} no es válido.`;
    const err = revisarTramo(que, num(e.yDesde), num(e.yDesde) + num(e.largo), num(e.profundidad), segmentos, largoPieza);
    return err ? err.replace(/ de el /g, " del ") : null;
  };

  if (t.grabado?.activo) {
    const e = t.grabado;
    const err = zona("el grabado", e);
    if (err) return { ok: false, error: err };
    const crudos = Array.isArray(e.trazos) ? e.trazos : [];
    if (!crudos.length) return { ok: false, error: "Sube el dibujo (DXF o SVG) que quieres grabar." };
    if (crudos.length > LIMITES.maxTrazosGrabado) return { ok: false, error: "El dibujo tiene demasiados trazos. Simplifícalo." };
    const trazos: [number, number][][] = [];
    let puntos = 0;
    for (const tr of crudos) {
      if (!Array.isArray(tr) || tr.length < 2) continue;
      const limpio: [number, number][] = [];
      for (const p of tr) {
        if (!Array.isArray(p) || !finito(p[0]) || !finito(p[1])) return { ok: false, error: "El dibujo trae puntos que no se pueden leer." };
        limpio.push([Math.min(1, Math.max(0, num(p[0]))), Math.min(1, Math.max(0, num(p[1])))]);
      }
      puntos += limpio.length;
      if (puntos > LIMITES.maxPuntosGrabado) return { ok: false, error: "El dibujo tiene demasiado detalle para grabarlo. Simplifícalo." };
      trazos.push(limpio);
    }
    if (!trazos.length) return { ok: false, error: "El dibujo no trae líneas que se puedan grabar." };
    tallados.grabado = {
      activo: true, trazos, yDesde: num(e.yDesde), largo: num(e.largo), arco: num(e.arco), anguloInicio: num(e.anguloInicio), profundidad: num(e.profundidad), espejo: e.espejo === true,
    };
  }

  if (t.relieve?.activo) {
    const e = t.relieve;
    const err = zona("el relieve", e);
    if (err) return { ok: false, error: err };
    const nx = Math.round(num(e.nx)), ny = Math.round(num(e.ny));
    const max = LIMITES.maxLadoRelieve;
    if (!(nx >= 2 && ny >= 2 && nx <= max && ny <= max) || !Array.isArray(e.alturas) || e.alturas.length !== nx * ny)
      return { ok: false, error: "Sube el modelo (STL) del relieve." };
    const alturas: number[] = new Array(nx * ny);
    for (let i = 0; i < alturas.length; i++) {
      const v = num(e.alturas[i]);
      if (!Number.isFinite(v)) return { ok: false, error: "El relieve trae datos que no se pueden leer." };
      alturas[i] = Math.min(255, Math.max(0, v));
    }
    const paso = finito(e.paso) ? num(e.paso) : 0.8;
    if (paso < 0.2 || paso > 10) return { ok: false, error: "La separación entre pasadas del relieve debe estar entre 0.2 y 10 mm." };
    tallados.relieve = { activo: true, nx, ny, alturas, yDesde: num(e.yDesde), largo: num(e.largo), arco: num(e.arco), anguloInicio: num(e.anguloInicio), profundidad: num(e.profundidad), paso };
  }

  return {
    ok: true,
    entrada: { segmentos, material, maquina, herramienta, rpm, origenPunto, ejeLargo, avance, control, ...(radioMach3 ? { radioMach3 } : {}), numPasadasDesbaste, tallados, ...(ritmo ? { ritmo } : {}), ...(desbaste ? { desbaste } : {}), ...(giro ? { giro } : {}) },
  };
}

/** Revisa el tramo y la profundidad de un tallado. Devuelve el error o null. */
function revisarTramo(
  que: string,
  yDesde: number,
  yHasta: number,
  profundidad: number,
  segmentos: Segmento[],
  largo: number
): string | null {
  if (yDesde < 0 || yHasta > largo) return `El tramo de ${que} debe quedar dentro de la pieza (0 a ${largo} mm).`;
  if (yHasta - yDesde < 5) return `El tramo de ${que} debe medir al menos 5 mm.`;
  if (profundidad < 0.2 || profundidad > 30) return `La profundidad de ${que} debe estar entre 0.2 y 30 mm.`;
  const rMin = radioMinEnRango(segmentos, yDesde, yHasta, 0.5);
  if (profundidad >= rMin - 1)
    return `Con ${profundidad} mm de profundidad, el tallado atravesaría la pieza en el tramo de ${que}: ahí el radio baja a ${rMin.toFixed(1)} mm.`;
  return null;
}

export function generarGCode(entrada: EntradaGCode): ResultadoGCode {
  const { segmentos, material, maquina, herramienta, rpm, origenPunto } = entrada;
  const L = entrada.ejeLargo === "Y" ? "Y" : "X"; // letra del eje que recorre el largo
  const g93 = entrada.avance === "G93";
  // F equivalente en G94: Mach3/Mach4 miden el bloque como hipot(mm, grados),
  // así que para que dure `tMin` minutos la F debe ser esa "distancia" / tMin.
  // Con «Use Radius for Feedrate» encendido, Mach3 mide el giro como arco a su «Rotation Radius» MÁS la Z:
  // la "distancia" del bloque es hipot(mm, (radio + Z) × ángulo en radianes) y la F se calcula con esa misma.
  const rMach3 = entrada.control !== "mach3" ? 0 : entrada.radioMach3 ?? 0;
  const fEquivalente = (dLargo: number, dRadio: number, dAng: number, tMin: number, zMedia: number) => {
    if (rMach3 > 0) {
      const f = Math.hypot(dLargo, dRadio, (Math.max(rMach3 + zMedia, 0.001) * dAng * Math.PI) / 180) / Math.max(tMin, 1e-6);
      return Math.min(99999, Math.max(0.0001, f)).toFixed(f < 100 ? 4 : 1);
    }
    return Math.min(99999, Math.max(1, Math.round(Math.hypot(dLargo, dRadio, dAng) / Math.max(tMin, 1e-6))));
  };

  const avisos: string[] = [];
  const preset = MATERIAL_PRESETS[material] ?? MATERIAL_PRESETS.generico;
  const largo = longitudTotal(segmentos);
  const rMax = radioMaximo(segmentos);
  const rMinPerfil = radioMinEnRango(segmentos, 0, largo);
  const rEsquina = (maquina.stockWidthMm * Math.SQRT2) / 2;
  const zSeguro = rEsquina + maquina.safeZClearanceMm;

  // ---- Validaciones: avisamos en lugar de generar código peligroso ----
  if (largo <= 0) throw new Error("La pieza tiene longitud 0.");
  if (herramienta.toolDiameterMm <= 0) throw new Error("El diámetro de la fresa debe ser mayor a 0.");
  if (rpm.rpmCilindrado <= 0 || rpm.rpmDesbaste <= 0 || rpm.rpmAcabado <= 0) {
    throw new Error("Las RPM de la pieza deben ser mayores a 0.");
  }
  if (rMax * 2 > maquina.stockWidthMm) {
    avisos.push(
      `El diámetro máximo de la pieza (${(rMax * 2).toFixed(1)}mm) es mayor que el ancho del bloque (${maquina.stockWidthMm}mm): el material no alcanza.`
    );
  }
  // Huecos entre segmentos: radioEn los rellena con el segmento más cercano,
  // pero casi siempre es un error de captura.
  const ordenados = [...segmentos].sort((a, b) => a.inicioY - b.inicioY);
  for (let i = 1; i < ordenados.length; i++) {
    const hueco = ordenados[i].inicioY - ordenados[i - 1].finY;
    if (Math.abs(hueco) > 0.01) {
      avisos.push(
        hueco > 0
          ? `Hay un hueco de ${hueco.toFixed(1)}mm entre ${ordenados[i - 1].finY}mm y ${ordenados[i].inicioY}mm.`
          : `Dos segmentos se enciman entre ${ordenados[i].inicioY}mm y ${ordenados[i - 1].finY}mm.`
      );
    }
  }

  // Si el origen es contrapunto, el perfil se recorre al revés.
  const radioEnOrigen = (y: number): number =>
    radioEn(origenPunto === "contrapunto" ? largo - y : y, segmentos);

  // La fresa tiene ancho: junto a un escalón su orilla toca antes que su
  // centro. Aquí se calcula a qué radio puede bajar la PUNTA en cada posición
  // para que ningún punto de la fresa se meta en el perfil.
  const rFresa = herramienta.toolDiameterMm / 2;
  const esBola = herramienta.tipo === "bola";
  const hRej = 0.05; // resolución con la que se lee el perfil (mm)
  const nRej = Math.round(largo / hRej);
  const perfil = new Float64Array(nRej + 1);
  for (let i = 0; i <= nRej; i++) perfil[i] = radioEnOrigen(Math.min(largo, i * hRej));
  const kFresa = Math.ceil(rFresa / hRej);
  const alturaFresa = new Float64Array(2 * kFresa + 1); // cuánto sube el filo a `d` del centro
  for (let k = -kFresa; k <= kFresa; k++) {
    const d = Math.min(rFresa, Math.abs(k) * hRej);
    alturaFresa[k + kFresa] = esBola ? rFresa - Math.sqrt(rFresa * rFresa - d * d) : 0;
  }
  const punta = new Float64Array(nRej + 1);
  let sobrante = 0; // lo más que se queda sin cortar junto a escalones y cinturas
  for (let i = 0; i <= nRej; i++) {
    let z = perfil[i];
    for (let k = -kFresa; k <= kFresa; k++) {
      const j = Math.min(nRej, Math.max(0, i + k));
      const v = perfil[j] - alturaFresa[k + kFresa];
      if (v > z) z = v;
    }
    punta[i] = z;
    if (z - perfil[i] > sobrante) sobrante = z - perfil[i];
  }
  // Entre dos puntos la máquina va en línea recta. Para que esa recta nunca
  // pase por debajo de lo permitido (en una pared bajaría en rampa a través de
  // ella), cada punto toma el mayor de sus vecinos.
  const seguro = new Float64Array(nRej + 1);
  for (let i = 0; i <= nRej; i++) seguro[i] = Math.max(punta[Math.max(0, i - 1)], punta[i], punta[Math.min(nRej, i + 1)]);
  const radioPunta = (y: number): number => {
    const f = Math.min(nRej, Math.max(0, y / hRej));
    const i = Math.min(nRej - 1, Math.floor(f));
    return nRej === 0 ? seguro[0] : seguro[i] + (seguro[i + 1] - seguro[i]) * (f - i);
  };
  // Puntos del perfil que hacen falta: se quitan los que caen sobre la recta
  // entre sus vecinos (tramos rectos y conos), se conservan curvas y paredes.
  const nodos: number[] = [0];
  let ancla = 0;
  for (let i = 1; i < nRej; i++) {
    let recto = i + 1 - ancla <= 80; // nunca más de 4 mm sin punto
    for (let k = ancla + 1; recto && k <= i; k++) {
      const enRecta = seguro[ancla] + ((seguro[i + 1] - seguro[ancla]) * (k - ancla)) / (i + 1 - ancla);
      if (Math.abs(seguro[k] - enRecta) > 0.004) recto = false;
    }
    if (!recto) {
      nodos.push(i * hRej);
      ancla = i;
    }
  }
  nodos.push(largo);
  if (sobrante > 0.3) {
    avisos.push(
      `Junto a los escalones y en las cinturas angostas la fresa de ${herramienta.toolDiameterMm}mm no llega al fondo: deja material en una franja de hasta ${rFresa.toFixed(1)}mm de ancho, para no cortar la pared de al lado. Una fresa más delgada${esBola ? "" : " o de bola"} deja menos.`
    );
  }

  const avanceRadial = herramienta.feed > 0 ? herramienta.feed : preset.feed;
  const lines: string[] = [];
  const PASO_RECTO = 2; // pasadas a radio fijo: la hélice es exacta con cualquier paso
  let aAcum = 0; // ángulo A acumulado dentro de la pasada
  let minutos = 0;

  type Etapa = "cilindrado" | "desbaste" | "acabado";
  const giroAuto = entrada.giro ?? null;
  const porNiveles = entrada.desbaste === "niveles";
  const ritmo = RITMOS[entrada.ritmo ?? "cuidadoso"];
  const minEtapa = { cilindrado: 0, desbaste: 0, acabado: 0 };
  const rpmPico = { cilindrado: 0, desbaste: 0, acabado: 0 };
  /**
   * RPM de la pieza en un tramo. Fijas (las que capturó el usuario) o, con giro automático, esas mismas RPM en lo más
   * grueso de la etapa (la esquina del bloque al escuadrar, el radio máximo después) y más donde el material que se
   * corta queda a menos radio: la superficie pasa bajo la fresa a la misma velocidad que en lo grueso. Hasta el tope.
   */
  const rGrueso: Record<Etapa, number> = { cilindrado: Math.max(rEsquina, rMax), desbaste: rMax, acabado: rMax };
  const rpmDe = (fijas: number, etapa: Etapa, rFuera: number): number =>
    giroAuto ? Math.min(giroAuto.rpmTope, fijas * Math.max(1, rGrueso[etapa] / Math.max(rFuera, 1))) : fijas;
  const enPieza = (y: number) => Math.min(Math.max(y, 0), largo);

  /**
   * Una pasada en espiral. radioFn(y) da el radio de corte en cada Y.
   * lead = cuánto avanza Y por cada vuelta completa de la pieza (mm/vuelta).
   * rFuera(y) = hasta qué radio llega el material que se va a quitar (para el giro automático).
   * tramos = de dónde a dónde se corta; entre un tramo y el siguiente la fresa salta por arriba.
   * acercar(y) = radio hasta el que se puede bajar en rápido antes de hundir (sin dato, se hunde desde el retiro).
   */
  function pasadaEspiral(
    titulo: string,
    etapa: Etapa,
    rpmFijas: number,
    lead: number,
    radioFn: (y: number) => number,
    rFuera: (y: number) => number,
    tramos: [number, number][],
    paso: number | null = null,
    acercar: ((y: number) => number) | null = null
  ) {
    lines.push(`(--- ${titulo} ---)`);
    lines.push(`G0 Z${zSeguro.toFixed(3)}`);
    lines.push(`G0 ${L}${tramos[0][0].toFixed(3)}`);
    lines.push("G92 A0 (contador del eje A a cero, sin girar)");
    aAcum = 0;
    let zArriba = zSeguro; // dónde está la punta antes de hundir
    tramos.forEach(([ya, yb], q) => {
      if (q > 0) {
        lines.push(`G0 Z${zSalto.toFixed(3)} (saltar el tramo que ya quedo a su medida)`);
        lines.push(`G0 ${L}${ya.toFixed(3)}`);
        zArriba = zSalto;
      }
      let zPrev = radioFn(enPieza(ya));
      if (acercar) {
        // Donde arranca la pasada (el extremo del bloque) cada espiral deja sin tocar una franja angosta, del ancho de un
        // avance por vuelta, que sigue siendo bloque entero en casi todos los ángulos: ahí sólo se baja en rápido hasta
        // la esquina del bloque. En los demás arranques la fresa cae sobre lo que ya quedó a su medida.
        const za = Math.min(zArriba, ya <= yIni + 1e-9 ? rEsquina + 2 : acercar(ya));
        if (za < zArriba - 0.5 && za > zPrev + 0.5) {
          lines.push(`G0 Z${za.toFixed(3)} (acercar)`);
          zArriba = za;
        }
      }
      lines.push(`G1 Z${zPrev.toFixed(3)} F250 (hundir)`);
      const tHundir = Math.abs(zArriba - zPrev) / 250; // la bajada también tarda: sin contarla el tiempo salía ~8 % corto
      minutos += tHundir;
      minEtapa[etapa] += tHundir;
      if (g93) lines.push("G93 (avance en tiempo inverso)");

      let yPrev = ya;
      // con `paso`, puntos parejos; sin él, los nodos del perfil
      const puntos: number[] = [];
      if (paso) for (let y = ya + paso; y < yb; y += paso) puntos.push(y);
      else for (const y of nodos) if (y > ya + 1e-6 && y < yb - 1e-6) puntos.push(y);
      puntos.push(yb);

      // Junto a una pared (un escalón) la espiral no alcanza a dar la vuelta entera a su profundidad: quedaba una rampa
      // de material del ancho de un avance por vuelta, pegada al escalón. Con el programa nuevo la pieza da una vuelta
      // completa sin avanzar antes de subir una pared y después de bajarla, y el anillo queda parejo.
      let subiendo = false, bajando = false;
      const vueltaCompleta = (rFueraAqui: number) => {
        const rpmV = rpmDe(rpmFijas, etapa, rFueraAqui);
        const tV = 1 / rpmV;
        aAcum += 360;
        minutos += tV;
        minEtapa[etapa] += tV;
        lines.push(`G1 A${aAcum.toFixed(2)} F${g93 ? (1 / tV).toFixed(4) : String(fEquivalente(0, 0, 360, tV, zPrev))} (vuelta completa junto al escalon)`);
      };
      for (const y of puntos) {
        const dy = y - yPrev;
        if (dy <= 0) continue;
        const z = radioFn(enPieza(y));
        if (porNiveles) {
          const pared = Math.abs(z - zPrev) > Math.max(0.3, 4 * dy);
          if (pared && z > zPrev && !subiendo) vueltaCompleta(Math.max(rFuera(enPieza(yPrev)), zPrev));
          if (!pared && bajando) vueltaCompleta(Math.max(rFuera(enPieza(yPrev)), zPrev));
          subiendo = pared && z > zPrev;
          bajando = pared && z < zPrev;
        }
        const rpmPieza = rpmDe(rpmFijas, etapa, Math.max(rFuera(enPieza(yPrev)), rFuera(enPieza(y)), z, zPrev));
        if (rpmPieza > rpmPico[etapa]) rpmPico[etapa] = rpmPieza;
        // tiempo del bloque (min) = vueltas / rpm  ->  F = 1 / tiempo. En una
        // pared la fresa sube o baja casi sin avanzar: se le da el tiempo que
        // necesita para no moverse en radio más rápido que su avance, y la pieza
        // sigue girando a sus rpm mientras tanto.
        const t = Math.max(dy / lead / rpmPieza, Math.abs(z - zPrev) / avanceRadial);
        const dA = t * rpmPieza * 360; // grados que gira la pieza en este tramo
        aAcum += dA;
        minutos += t;
        minEtapa[etapa] += t;
        const f = g93 ? (1 / t).toFixed(4) : String(fEquivalente(dy, z - zPrev, dA, t, (z + zPrev) / 2));
        lines.push(`G1 ${L}${y.toFixed(3)} Z${z.toFixed(3)} A${aAcum.toFixed(2)} F${f}`);
        yPrev = y;
        zPrev = z;
      }
      if (g93) lines.push("G94");
    });
    lines.push(`G0 Z${zSeguro.toFixed(3)} (retirar)`);
    lines.push("");
  }

  const yIni = -maquina.startOffsetMm;
  const yFin = largo + maquina.endOffsetMm;
  const todo: [number, number][] = [[yIni, yFin]];
  const profTallado = Math.max(0.5, herramienta.toolDiameterMm * 0.25); // los tallados entran siempre con cuidado
  const profCorte = Math.max(0.5, herramienta.toolDiameterMm * ritmo.prof); // profundidad por pasada
  // Ya escuadrado, todo el material queda dentro del radio máximo: por ahí arriba se salta de un tramo a otro
  const zSalto = Math.min(zSeguro, rMax + 3);

  // Desbaste: las pasadas que pidió el usuario, pero nunca menos de las que
  // hacen falta para no quitar más de `profCorte` por pasada en lo más hondo.
  const necesarias = Math.ceil((rMax - rMinPerfil) / profCorte);
  const pedidas = entrada.numPasadasDesbaste ?? 3;
  const numPasadasDesbaste = Math.min(LIMITES.maxPasadasDesbaste, Math.max(1, pedidas, necesarias));
  if (!porNiveles && numPasadasDesbaste > pedidas) {
    avisos.push(
      `Se usaron ${numPasadasDesbaste - 1} pasadas de desbaste para no quitar más de ${profCorte.toFixed(1)}mm por pasada.`
    );
  }

  // Pasos en Y por vuelta (lead): más grueso al desbastar, fino al acabar.
  const leadDesbaste = herramienta.toolDiameterMm * ritmo.lead;
  const leadAcabado = Math.max(0.5, herramienta.toolDiameterMm * 0.15);

  lines.push("(HETNA TURN STUDIO - Torneado de perfil)");
  lines.push(`(Pieza: ${largo.toFixed(1)}mm de largo | radio maximo ${rMax.toFixed(2)}mm | Material ${preset.nombre})`);
  lines.push(`(Origen: ${origenPunto} | Fresa ${esBola ? "de bola" : "plana"} ${herramienta.toolDiameterMm}mm)`);
  lines.push(`(*** A = rotativo | ${L} = longitud | Z = radio de corte ***)`);
  lines.push("(*** Z0 calibrado en el CENTRO del eje rotativo ***)");
  lines.push(
    g93
      ? "(*** Avance G93 tiempo inverso: LinuxCNC, grblHAL o Syntec. En Mach3 usa G94 ***)"
      : rMach3 > 0
        ? `(*** Avance G94 para Mach3 con Use Radius for Feedrate ENCENDIDO y Rotation Radius del eje A = ${rMach3} ***)`
        : "(*** Avance G94 en mm/min, con los grados de A contados como mm: Mach3 / Mach4 con Use Radius for Feedrate APAGADO ***)"
  );
  if (giroAuto) lines.push(`(*** Giro automatico: mas vueltas donde la pieza es mas delgada, hasta ${giroAuto.rpmTope} rpm ***)`);
  lines.push("(*** PRUEBA PRIMERO EN AIRE o con material de descarte ***)");
  lines.push("");
  lines.push("G92.1 (borra cualquier desfase G92 que haya quedado de otro programa)");
  lines.push("G21 G17 G90 G40 G49 G80 (mm, plano XY, absoluto, cancela comp. fresa/longitud/ciclos)");
  lines.push("G94");
  lines.push(`M3 S${preset.spindleRpm} (husillo encendido)`);
  lines.push("");

  // ETAPA 1: escuadrado, de la esquina del cuadrado hasta el radio máximo
  let zActual = rEsquina;
  let n = 1;
  while (zActual > rMax) {
    const zAntes = zActual;
    zActual = Math.max(rMax, zActual - profCorte);
    const zFijo = zActual;
    // desde la segunda pasada se sabe hasta dónde llega el material (la pasada anterior): se baja en rápido hasta 2 mm antes
    pasadaEspiral(`ETAPA 1: Escuadrado pasada ${n}`, "cilindrado", rpm.rpmCilindrado, leadDesbaste, () => zFijo, () => zAntes, todo, PASO_RECTO, porNiveles && n > 1 ? () => zAntes + 2 : null);
    n++;
    if (n > 200) {
      avisos.push("Escuadrado cortado a 200 pasadas: revisa el diámetro de fresa.");
      break;
    }
  }

  if (!porNiveles) {
    // ETAPA 2: desbaste con techo decreciente hacia el perfil
    for (let p = 1; p < numPasadasDesbaste; p++) {
      const factor = p / numPasadasDesbaste;
      const antes = (p - 1) / numPasadasDesbaste;
      pasadaEspiral(
        `ETAPA 2: Desbaste ${p}/${numPasadasDesbaste - 1}`,
        "desbaste",
        rpm.rpmDesbaste,
        leadDesbaste,
        (y) => {
          const rPerfil = radioPunta(y);
          return rMax - (rMax - rPerfil) * factor;
        },
        (y) => rMax - (rMax - radioPunta(y)) * antes,
        todo
      );
    }

    // ETAPA 3: acabado, sigue el perfil exacto
    const antes = (numPasadasDesbaste - 1) / numPasadasDesbaste;
    pasadaEspiral("ETAPA 3: Acabado, perfil exacto", "acabado", rpm.rpmAcabado, leadAcabado, radioPunta, (y) => rMax - (rMax - radioPunta(y)) * antes, todo);
  } else {
    // ETAPA 2 por niveles: se baja por capas parejas y cada capa sólo recorre los tramos donde todavía hay material
    // arriba de la medida. Lo que ya quedó a su medida se salta por arriba, en rápido.
    const sobre = Math.min(0.5, profCorte / 3); // lo que se deja para el acabado
    const objetivo = (y: number) => radioPunta(y) + sobre;
    let fondo = Infinity;
    for (let i = 0; i <= nRej; i++) if (seguro[i] < fondo) fondo = seguro[i];
    fondo += sobre;
    // lo más alto que puede estar el material bajo el ancho de la fresa, ya desbastado a su medida
    const techoBajoFresa = (y: number) => {
      const i0 = Math.max(0, Math.floor((enPieza(y) - rFresa) / hRej) - 1), i1 = Math.min(nRej, Math.ceil((enPieza(y) + rFresa) / hRej) + 1);
      let m = 0;
      for (let i = i0; i <= i1; i++) if (seguro[i] > m) m = seguro[i];
      return m + sobre;
    };
    const capas = rMax - fondo > 1e-6 ? Math.ceil((rMax - fondo) / profCorte - 1e-9) : 0;
    const bajada = capas ? (rMax - fondo) / capas : 0;
    const margen = rFresa + 1; // cada tramo empieza y termina un poco antes y después, sobre lo ya cortado
    const brinco = Math.max(8, herramienta.toolDiameterMm * 3); // huecos más cortos que esto no vale la pena saltarlos
    for (let k = 1; k <= capas; k++) {
      const anterior = rMax - (k - 1) * bajada, nivel = k === capas ? fondo : rMax - k * bajada;
      const tramos: [number, number][] = [];
      let desde = -1;
      for (let i = 0; i <= nRej + 1; i++) {
        const falta = i <= nRej && seguro[i] + sobre < anterior - 1e-4; // aquí todavía hay material arriba de la medida
        if (falta && desde < 0) desde = i;
        if (!falta && desde >= 0) {
          let ya = desde === 0 ? yIni : Math.max(yIni, desde * hRej - margen);
          if (ya - yIni < brinco) ya = yIni; // tan cerca del arranque no vale la pena (ni es seguro) empezar a medio camino
          const yb = i - 1 >= nRej ? yFin : Math.min(yFin, (i - 1) * hRej + margen);
          const ultimo = tramos[tramos.length - 1];
          if (ultimo && ya - ultimo[1] < brinco) ultimo[1] = yb;
          else tramos.push([ya, yb]);
          desde = -1;
        }
      }
      if (!tramos.length) continue;
      pasadaEspiral(
        `ETAPA 2: Desbaste nivel ${k}/${capas}`,
        "desbaste",
        rpm.rpmDesbaste,
        leadDesbaste,
        (y) => Math.max(nivel, objetivo(y)),
        () => anterior,
        tramos,
        null,
        (y) => Math.max(anterior, techoBajoFresa(y)) + 2
      );
    }

    // ETAPA 3: acabado, sigue el perfil exacto y se lleva lo que dejó el desbaste
    pasadaEspiral("ETAPA 3: Acabado, perfil exacto", "acabado", rpm.rpmAcabado, leadAcabado, radioPunta, (y) => radioPunta(y) + sobre, todo, null, (y) => Math.max(capas ? 0 : rMax, techoBajoFresa(y)) + 2);
  }

  // ETAPA 4 y 5: tallados (estrías y espiral), con la pieza ya en su perfil.
  // El ángulo de cada canal se toma desde donde quedó la pieza al terminar el
  // acabado; lo que importa es que los canales queden repartidos entre sí.
  const tallados = entrada.tallados ?? {};
  if (tallados.estrias?.activo || tallados.espiral?.activo || tallados.grabado?.activo || tallados.relieve?.activo) {
    const feedTallado = herramienta.feed > 0 ? herramienta.feed : preset.feed;
    // Coordenada de máquina a lo largo para una Y de la pieza (desde el contrapunto, al revés)
    const yMaq = (yPieza: number) => (origenPunto === "contrapunto" ? largo - yPieza : yPieza);
    let aActual = 0;
    const normalizarA = () => {
      // vuelve el contador a su equivalente entre 0 y 360 SIN girar la pieza,
      // para que el siguiente G0 A gire menos de una vuelta
      const equiv = ((aActual % 360) + 360) % 360;
      if (Math.abs(equiv - aActual) > 1e-6) lines.push(`G92 A${equiv.toFixed(3)}`);
      aActual = equiv;
    };
    const pasadasDe = (prof: number) => Math.max(1, Math.ceil(prof / profTallado));
    const anchoCanal = (prof: number) => {
      const r = herramienta.toolDiameterMm / 2;
      return prof >= r ? 2 * r : 2 * Math.sqrt(r * r - (r - prof) ** 2);
    };

    // Un dibujo envuelto se estira donde la pieza es más gruesa y se encoge donde es más delgada
    const avisarRadio = (que: string, yDesde: number, largoZona: number) => {
      let lo = Infinity, hi = 0;
      for (let y = yDesde; y <= yDesde + largoZona; y += 1) {
        const r = radioEn(y, segmentos);
        if (r < lo) lo = r;
        if (r > hi) hi = r;
      }
      if (hi > lo * 1.25) avisos.push(`${que} cubre una zona donde el radio va de ${lo.toFixed(1)} a ${hi.toFixed(1)}mm: el dibujo sale más ancho donde la pieza es más gruesa. Para que no se deforme, ponlo en un tramo cilíndrico.`);
    };

    lines.push("(--- TALLADOS: la pieza ya tiene su perfil ---)");
    lines.push(`G0 Z${zSeguro.toFixed(3)}`);
    lines.push("G92 A0");
    lines.push("G94");

    const es = tallados.estrias;
    if (es?.activo) {
      const n = pasadasDe(es.profundidad);
      const rMinTramo = radioMinEnRango(segmentos, es.yDesde, es.yHasta, 0.5);
      if (es.cantidad * anchoCanal(es.profundidad) > 2 * Math.PI * (rMinTramo - es.profundidad)) {
        avisos.push("Las estrías se enciman en la parte más delgada: usa menos estrías, menos profundidad o una fresa más chica.");
      }
      lines.push(`(--- ETAPA 4: ${es.cantidad} estrias de ${es.profundidad}mm, de ${es.yDesde} a ${es.yHasta}mm ---)`);
      let ida = true;
      for (let p = 1; p <= n; p++) {
        const d = (es.profundidad * p) / n;
        for (let k = 0; k < es.cantidad; k++) {
          const ang = (360 * k) / es.cantidad;
          const ys: number[] = [];
          for (let y = es.yDesde; y < es.yHasta; y += PASO_RECTO) ys.push(y);
          ys.push(es.yHasta);
          if (!ida) ys.reverse();
          ida = !ida;
          lines.push(`(estria ${k + 1}/${es.cantidad}, pasada ${p}/${n})`);
          lines.push(`G0 Z${zSeguro.toFixed(3)}`);
          lines.push(`G0 A${ang.toFixed(3)}`);
          aActual = ang;
          lines.push(`G0 ${L}${yMaq(ys[0]).toFixed(3)}`);
          lines.push(`G1 Z${(radioEn(ys[0], segmentos) - d).toFixed(3)} F250`);
          minutos += Math.abs(zSeguro - (radioEn(ys[0], segmentos) - d)) / 250;
          let yPrev = ys[0];
          for (const y of ys.slice(1)) {
            lines.push(`G1 ${L}${yMaq(y).toFixed(3)} Z${(radioEn(y, segmentos) - d).toFixed(3)} F${feedTallado.toFixed(0)}`);
            minutos += Math.abs(y - yPrev) / feedTallado;
            yPrev = y;
          }
          lines.push(`G0 Z${zSeguro.toFixed(3)}`);
        }
        normalizarA();
      }
      lines.push("");
    }

    const sp = tallados.espiral;
    if (sp?.activo) {
      const n = pasadasDe(sp.profundidad);
      lines.push(
        `(--- ETAPA 5: espiral de ${sp.entradas} hilos, paso ${sp.paso}mm, ${sp.sentido}, de ${sp.yDesde} a ${sp.yHasta}mm ---)`
      );
      for (let p = 1; p <= n; p++) {
        const d = (sp.profundidad * p) / n;
        for (let k = 0; k < sp.entradas; k++) {
          const ys: number[] = [];
          for (let y = sp.yDesde; y < sp.yHasta; y += PASO_RECTO / 2) ys.push(y);
          ys.push(sp.yHasta);
          lines.push(`(hilo ${k + 1}/${sp.entradas}, pasada ${p}/${n})`);
          lines.push(`G0 Z${zSeguro.toFixed(3)}`);
          normalizarA();
          const a0 = ((anguloEspiral(sp, k, ys[0]) % 360) + 360) % 360;
          lines.push(`G0 A${a0.toFixed(3)}`);
          aActual = a0;
          lines.push(`G0 ${L}${yMaq(ys[0]).toFixed(3)}`);
          let rPrev = radioEn(ys[0], segmentos) - d;
          lines.push(`G1 Z${rPrev.toFixed(3)} F250`);
          minutos += Math.abs(zSeguro - rPrev) / 250;
          if (g93) lines.push("G93 (avance en tiempo inverso)");
          let yPrev = ys[0];
          for (const y of ys.slice(1)) {
            const dA = anguloEspiral(sp, k, y) - anguloEspiral(sp, k, yPrev);
            const r = radioEn(y, segmentos) - d;
            const largoTramo = Math.hypot(y - yPrev, (Math.abs(dA) * Math.PI * Math.max(r, 1)) / 180);
            const tMin = Math.max(largoTramo / feedTallado, 1e-5);
            aActual += dA;
            minutos += tMin;
            const f = g93 ? (1 / tMin).toFixed(4) : String(fEquivalente(y - yPrev, r - rPrev, Math.abs(dA), tMin, (r + rPrev) / 2));
            lines.push(`G1 ${L}${yMaq(y).toFixed(3)} Z${r.toFixed(3)} A${aActual.toFixed(3)} F${f}`);
            yPrev = y;
            rPrev = r;
          }
          if (g93) lines.push("G94");
          lines.push(`G0 Z${zSeguro.toFixed(3)}`);
        }
      }
      lines.push("");
    }

    // Un recorrido sobre la superficie: cada punto es (y a lo largo, ángulo, radio de la punta).
    // Baja al primero desde la altura segura, recorre el resto y se retira.
    type Pt = { y: number; a: number; z: number };
    const recorrer = (pts: Pt[]) => {
      if (pts.length < 2) return;
      lines.push(`G0 Z${zSeguro.toFixed(3)}`);
      normalizarA();
      // se llega al primer ángulo por el camino corto y el resto se mide desde ahí
      const a0 = ((pts[0].a % 360) + 360) % 360;
      const base = a0 - pts[0].a;
      lines.push(`G0 A${a0.toFixed(3)}`);
      aActual = a0;
      lines.push(`G0 ${L}${yMaq(pts[0].y).toFixed(3)}`);
      lines.push(`G1 Z${pts[0].z.toFixed(3)} F250`);
      minutos += Math.abs(zSeguro - pts[0].z) / 250;
      if (g93) lines.push("G93 (avance en tiempo inverso)");
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i], q = pts[i - 1];
        const dA = p.a - q.a;
        const arco = (Math.abs(dA) * Math.PI * Math.max((p.z + q.z) / 2, 1)) / 180;
        const tMin = Math.max(Math.hypot(p.y - q.y, p.z - q.z, arco) / feedTallado, 1e-5);
        minutos += tMin;
        aActual = p.a + base;
        const f = g93 ? (1 / tMin).toFixed(4) : String(fEquivalente(p.y - q.y, p.z - q.z, Math.abs(dA), tMin, (p.z + q.z) / 2));
        lines.push(`G1 ${L}${yMaq(p.y).toFixed(3)} Z${p.z.toFixed(3)} A${aActual.toFixed(3)} F${f}`);
      }
      if (g93) lines.push("G94");
      lines.push(`G0 Z${zSeguro.toFixed(3)}`);
    };

    const gr = tallados.grabado;
    if (gr?.activo) {
      const n = pasadasDe(gr.profundidad);
      const rMedio = (radioMinEnRango(segmentos, gr.yDesde, gr.yDesde + gr.largo, 0.5) + rMax) / 2;
      lines.push(`(--- ETAPA 6: grabado de ${gr.trazos.length} trazos, ${gr.profundidad}mm de hondo, de ${gr.yDesde} a ${gr.yDesde + gr.largo}mm, ${gr.arco} grados ---)`);
      avisarRadio("El grabado", gr.yDesde, gr.largo);
      for (let p = 1; p <= n; p++) {
        const d = (gr.profundidad * p) / n;
        for (const tr of gr.trazos) {
          const pts: Pt[] = [];
          for (let i = 0; i < tr.length; i++) {
            const y1 = gr.yDesde + tr[i][0] * gr.largo;
            const a1 = gr.anguloInicio + (gr.espejo ? 1 - tr[i][1] : tr[i][1]) * gr.arco;
            if (i === 0) {
              pts.push({ y: y1, a: a1, z: radioEn(y1, segmentos) - d });
              continue;
            }
            // tramos cortos: el radio de la pieza cambia a lo largo y el eje A gira
            const y0 = pts[pts.length - 1].y, a0 = pts[pts.length - 1].a;
            const partes = Math.max(1, Math.ceil(Math.max(Math.abs(y1 - y0) / 1, (Math.abs(a1 - a0) * Math.PI * rMedio) / 180 / 1)));
            for (let k = 1; k <= partes; k++) {
              const y = y0 + ((y1 - y0) * k) / partes;
              pts.push({ y, a: a0 + ((a1 - a0) * k) / partes, z: radioEn(y, segmentos) - d });
            }
          }
          recorrer(pts);
        }
      }
      lines.push("");
    }

    const rl = tallados.relieve;
    if (rl?.activo) {
      const rRef = rMax;
      const filas = Math.max(2, Math.ceil(((rl.arco * Math.PI) / 180) * rRef / rl.paso));
      const cols = Math.max(2, Math.ceil(rl.largo / Math.min(1, rl.paso)));
      const n = pasadasDe(rl.profundidad);
      // altura del relieve (0..1) en un punto de la zona, interpolada de la cuadrícula
      const alto = (u: number, v: number) => {
        const fx = u * (rl.nx - 1), fy = v * (rl.ny - 1);
        const i = Math.min(rl.nx - 2, Math.floor(fx)), j = Math.min(rl.ny - 2, Math.floor(fy));
        const a = fx - i, b = fy - j, h = rl.alturas;
        return (h[j * rl.nx + i] * (1 - a) * (1 - b) + h[j * rl.nx + i + 1] * a * (1 - b) + h[(j + 1) * rl.nx + i] * (1 - a) * b + h[(j + 1) * rl.nx + i + 1] * a * b) / 255;
      };
      lines.push(`(--- ETAPA 7: relieve de ${rl.profundidad}mm, de ${rl.yDesde} a ${rl.yDesde + rl.largo}mm, ${rl.arco} grados, ${filas} pasadas cada ${rl.paso}mm ---)`);
      avisarRadio("El relieve", rl.yDesde, rl.largo);
      if (herramienta.tipo !== "bola") avisos.push("El relieve se calcula para fresa de bola: con una plana los detalles salen escalonados.");
      for (let p = 1; p <= n; p++) {
        const tope = (rl.profundidad * p) / n; // en cada nivel no se baja más que esto
        const pts: Pt[] = [];
        for (let j = 0; j <= filas; j++) {
          const v = j / filas, a = rl.anguloInicio + v * rl.arco;
          for (let c = 0; c <= cols; c++) {
            const u = (j % 2 ? cols - c : c) / cols; // ida y vuelta
            const y = rl.yDesde + u * rl.largo;
            pts.push({ y, a, z: radioEn(y, segmentos) - Math.min(tope, rl.profundidad * (1 - alto(u, v))) });
          }
        }
        lines.push(`(relieve, nivel ${p}/${n})`);
        recorrer(pts);
      }
      lines.push("");
    }
  }

  lines.push("G92.1 (quita el desfase de G92)");
  lines.push("M5 (husillo apagado)");
  lines.push("M30 (fin de programa)");

  if (lines.length > LIMITES.maxLineas) {
    throw new Error(
      `el programa saldría de ${lines.length.toLocaleString("es-MX")} líneas. Usa una fresa más grande o un bloque más cercano a la medida de la pieza.`
    );
  }

  return {
    gcode: lines.join("\n"),
    totalLineas: lines.length,
    longitudTotalMm: largo,
    radioMaximoMm: rMax,
    minutosEstimados: minutos,
    avisos,
    minutosPorEtapa: { ...minEtapa, tallados: Math.max(0, minutos - minEtapa.cilindrado - minEtapa.desbaste - minEtapa.acabado) },
    rpmPico,
  };
}

/**
 * Adapta el programa (ya generado y verificado) al control de destino. No cambia ningún movimiento:
 * sólo el envoltorio del archivo y las líneas que ese control no entiende igual.
 * - mach3 / linuxcnc: tal cual.
 * - grblhal: tal cual (acepta G92, G92.1, G93 y comentarios entre paréntesis); sólo se anota arriba.
 * - syntec: estilo Fanuc → «%» y número de programa, fin de línea CR+LF, y sin «G92.1», que en los
 *   controles tipo Fanuc NO significa «quitar el desfase G92» como en LinuxCNC/Mach.
 * Devuelve el texto y los avisos que hay que enseñar al operador.
 */
export function paraControl(gcode: string, control: ControlTorno | undefined): { gcode: string; avisos: string[] } {
  if (control === "grblhal")
    return {
      gcode: `(Control: grblHAL / FluidNC con eje A, avance en tiempo inverso G93)\n${gcode}`,
      avisos: ["Formato grblHAL / FluidNC: necesita un control con eje A habilitado. El GRBL clásico de 3 ejes ignora el rotativo."],
    };
  if (control === "syntec") {
    const lineas = gcode.split("\n").filter((l) => !/^G92\.1\b/.test(l.trim()));
    return {
      gcode: ["%", "O0001 (HETNA TORNO - SYNTEC)", ...lineas, "%"].join("\r\n") + "\r\n",
      avisos: [
        "Formato Syntec: sale con «%», número de programa O0001 y tiempo inverso (G93). No está probado en un control Syntec real: córrelo primero en el aire y confirma en tu manual que G93 está habilitado.",
        "En Syntec el programa no borra desfases G92 de otros programas (se quitó G92.1): reinicia el control o revisa las coordenadas antes de correr.",
      ],
    };
  }
  return { gcode, avisos: [] };
}

/**
 * Invierte el sentido de giro del eje A de un programa ya generado (A30 pasa a ser A-30).
 * Sirve cuando en la máquina +A gira al revés de la regla de la mano derecha y no se quiere tocar la
 * configuración del control. Los comentarios entre paréntesis no se tocan; el resto del programa
 * (avances, X, Y, Z) queda idéntico. Aplicarlo dos veces regresa el programa original.
 */
export function invertirGiroA(gcode: string): string {
  const signo = (codigo: string) => codigo.replace(/\bA(-?)(\d*\.?\d+)/g, (_m, menos: string, num: string) => (Number(num) === 0 ? `A${num}` : `A${menos ? "" : "-"}${num}`))
  return gcode
    .split("\n")
    .map((linea) =>
      // el número de programa (O0001) y el «%» no llevan ejes; los comentarios tampoco se tocan
      linea
        .split(/(\([^)]*\))/)
        .map((parte) => (parte.startsWith("(") ? parte : signo(parte)))
        .join("")
    )
    .join("\n")
}
