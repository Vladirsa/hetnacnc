// Comentarios del G-code en inglés para /us (ronda 11, Sam: "(1. Corte de pieza)").
// Sólo toca las líneas de comentario "( … )"; los movimientos no cambian.
const FRASES: [RegExp, string][] = [
  [/Roscado: el barreno previo debe estar hecho; prueba con el tornillo y ajusta el diametro de la fresa si queda apretado/, "Threading: the pilot hole must be drilled first; test with the screw and adjust the bit diameter if it is tight"],
  [/Rosca exterior: el perno debe estar cilindrado al diametro nominal y libre alrededor; prueba con la tuerca/, "External thread: the stud must be turned to the nominal diameter and clear all around; test with the nut"],
  [/Cambia la herramienta:/, "Change tool:"],
  [/Herramienta T/, "Tool T"],
  [/Corte de pieza/, "Part cutout"],
  [/Perfilado por fuera/, "Outside profile"],
  [/Perfilado por dentro/, "Inside profile"],
  [/Perfilado sobre la línea/, "On-line profile"],
  [/Cajeado/, "Pocket"],
  [/Grabado en V/, "V-carve"],
  [/Barrenado/, "Drilling"],
  [/Roscado/, "Thread milling"],
  [/Acanalado/, "Fluting"],
  [/Textura/, "Texture"],
  [/Incrustación: caja/, "Inlay: pocket"],
  [/Incrustación: pieza/, "Inlay: plug"],
  [/Láser: corte/, "Laser: cut"],
  [/Láser: línea/, "Laser: line"],
  [/Láser: relleno/, "Laser: fill"],
  // Ronda 16 (Sam): nombres de fresa y de proyecto que salían en español
  [/C[óo]nica de bola/gi, "Tapered ball nose"],
  [/Punta de bola|Punta bola/gi, "Ball nose"],
  [/\bRecta\b/g, "Flat end"],
  [/\bBola\b/g, "Ball nose"],
  [/\bC[óo]nica\b/g, "Tapered"],
  [/\bEn V\b/g, "V-bit"],
  [/RELIEVE_DECORATIVO/g, "DECORATIVE_RELIEF"],
  [/Relieve decorativo/gi, "Decorative relief"],
  [/\bRelieve\b/g, "Relief"],
  [/\bDesbaste\b/gi, "Roughing"],
  [/\bAcabado\b/gi, "Finishing"],
  [/\bPieza\b/g, "Part"],
  [/\bfresa (\d)/g, "bit $1"],
  [/(\d) grados\b/g, "$1 degrees"],
]

/** Quita acentos y caracteres no ASCII de las líneas de comentario: algunos
 *  controladores (Mach3 viejo, GRBL en ciertas placas) fallan con "ó" o "°".
 *  Los movimientos no se tocan. */
export function comentariosAscii(gcode: string): string {
  return gcode
    .split("\n")
    .map((l) => {
      if (!/^\s*\(/.test(l) && !/^\s*;/.test(l)) return l
      return l
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/°/g, " deg")
        .replace(/[^\x00-\x7F]/g, "")
    })
    .join("\n")
}

export function comentariosEnIngles(gcode: string): string {
  return gcode
    .split("\n")
    .map((l) => {
      if (!/^\s*\(/.test(l)) return l
      let s = l
      for (const [re, en] of FRASES) s = s.replace(re, en)
      return s
    })
    .join("\n")
}
