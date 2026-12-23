// MECANIZADO DESDE DISEÑAR: arma las operaciones que el CAM 2D haría con el dibujo, una por capa de
// fabricación, con los valores de fábrica. Sirve para ver el tiempo y el recorrido sin salir de Diseñar;
// el ajuste fino (fresas, pestañas, máquina) y la descarga del G-code siguen en Maquinar.

/** Capa del dibujo → operación del motor, en el orden en que conviene hacerlas (el corte al final). */
export const OPS_DE_CAPA: readonly (readonly [string, string])[] = [
  ["barrenos", "barrenado"],
  ["semitono", "puntos_v"],
  ["foto", "foto_v"],
  ["grabado", "grabado_v"],
  ["cajeado", "cajeado"],
  ["corte", "corte"],
]

export type OpMotor = { tipo: string; capa: string; diametro: number; profundidad: number; angulo?: number; pestanas?: number; con_pestanas?: boolean }

/** Operaciones de fábrica para las capas presentes. Las capas que el motor no conoce no se maquinan aquí. */
export function operacionesDeCapas(capas: string[], espesor: number): OpMotor[] {
  const hay = new Set(capas)
  const e = espesor > 0 ? espesor : 18
  return OPS_DE_CAPA.filter(([capa]) => hay.has(capa)).map(([capa, tipo]) => {
    if (tipo === "foto_v") return { tipo, capa, diametro: 12, angulo: 90, profundidad: Math.min(4, e) }
    if (tipo === "puntos_v") return { tipo, capa, diametro: 12, angulo: 90, profundidad: Math.min(4, e) }
    if (tipo === "grabado_v") return { tipo, capa, diametro: 12, angulo: 90, profundidad: Math.min(4, e) }
    if (tipo === "cajeado") return { tipo, capa, diametro: 6, profundidad: Math.min(3, e) }
    if (tipo === "corte") return { tipo, capa, diametro: 6, profundidad: e, pestanas: 4, con_pestanas: true }
    return { tipo, capa, diametro: 6, profundidad: e }
  })
}

/** Capas del dibujo que no entran al cálculo (para avisarlo). */
export function capasSinOperacion(capas: string[]): string[] {
  const conocidas = new Set(OPS_DE_CAPA.map(([c]) => c))
  return [...new Set(capas)].filter((c) => !conocidas.has(c))
}

export type ConfigMecanizado = { cero_z: string; origen_xy: string; maquina: { tipo: "router"; post: string; seguridad: number }; operaciones: OpMotor[] }

export function configMecanizado(capas: string[], espesor: number, ceroZ: "superficie" | "cama" = "superficie", post = "mach3"): ConfigMecanizado {
  return { cero_z: ceroZ, origen_xy: "bi", maquina: { tipo: "router", post, seguridad: 5 }, operaciones: operacionesDeCapas(capas, espesor) }
}

export type TramoMecanizado = { corte: boolean; pts: [number, number][] }

/** Los tramos de la trayectoria como rutas SVG en coordenadas del dibujo: cortes y traslados en el aire. */
export function rutasDeTrayectoria(tramos: TramoMecanizado[]): { corte: string; aire: string } {
  const ruta = (lista: TramoMecanizado[]) => lista.filter((t) => t.pts.length >= 2).map((t) => "M" + t.pts.map(([x, y]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`).join("L")).join("")
  return { corte: ruta(tramos.filter((t) => t.corte)), aire: ruta(tramos.filter((t) => !t.corte)) }
}
