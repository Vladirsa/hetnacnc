// Controles a los que el Torno puede entregar el programa. Archivo chico y sin dependencias: lo usan la
// pantalla (lista de opciones) y el generador (lib/torno/gcode.ts).

/** G94 = avance normal en mm/min (Mach3/Mach4). G93 = tiempo inverso (LinuxCNC, grblHAL, Syntec). */
export type ModoAvance = "G94" | "G93";
/** Control al que va el programa. Mach3 usa G94; los demás, tiempo inverso (G93). */
export type ControlTorno = "mach3" | "linuxcnc" | "grblhal" | "syntec";
export const CONTROLES_TORNO: { id: ControlTorno; nombre: string; avance: ModoAvance; nota: string }[] = [
  { id: "mach3", nombre: "Mach3 / Mach4 / GRBL — avance normal (G94)", avance: "G94", nota: "El avance ya viene calculado contando los grados del eje A como milímetros: en Mach3 deja apagado «Use Radius for Feedrate». Si una pasada tarda muy distinto a lo estimado, revisa ese ajuste." },
  { id: "linuxcnc", nombre: "LinuxCNC — tiempo inverso (G93)", avance: "G93", nota: "Cada línea dice en cuánto tiempo debe terminar: el avance sale igual sin importar el radio." },
  { id: "grblhal", nombre: "grblHAL / FluidNC — tiempo inverso (G93)", avance: "G93", nota: "Necesita grblHAL o FluidNC con eje A. El GRBL clásico de 3 ejes no mueve el rotativo." },
  { id: "syntec", nombre: "Syntec — tiempo inverso (G93)", avance: "G93", nota: "Sale con % y número de programa. No está probado en un control Syntec real: corre primero en el aire." },
];
export const controlTornoDe = (v: unknown, avance?: unknown): ControlTorno =>
  CONTROLES_TORNO.some((c) => c.id === v) ? (v as ControlTorno) : avance === "G93" ? "linuxcnc" : "mach3";

/** Ritmo del escuadrado y del desbaste: cuánto material se quita por pasada y por vuelta. */
export type RitmoTorno = "cuidadoso" | "normal" | "rapido";
/** Profundidad por pasada y avance por vuelta, como fracción del diámetro de la fresa. «Cuidadoso» es el de siempre. */
export const RITMOS: Record<RitmoTorno, { nombre: string; prof: number; lead: number }> = {
  cuidadoso: { nombre: "Cuidadoso", prof: 0.25, lead: 0.4 },
  normal: { nombre: "Normal", prof: 0.4, lead: 0.5 },
  rapido: { nombre: "Rápido", prof: 0.6, lead: 0.6 },
};
