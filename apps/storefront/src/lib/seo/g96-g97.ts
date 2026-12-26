// Datos de la guía G96/G97 del foro (components/hetna/foro/GuiaG96G97.tsx).
// El programa se prueba en g96-g97.test.ts con el intérprete del simulador.
export const VC_EJEMPLO = 180 // m/min
export const TOPE_EJEMPLO = 2500 // rpm (G50)

/** RPM para una velocidad de corte (m/min) y un diámetro (mm): n = 1000·Vc / (π·D). */
export const rpmDe = (vc: number, diametro: number) => Math.round((1000 * vc) / (Math.PI * diametro))

export const DIAMETROS_EJEMPLO = [50, 30, 20, 10]

export const PROGRAMA_G96_G97 = `%
(Refrentado y cilindrado con G96, barreno con G97)
G21 G99
T0101
G50 S2500
G96 S180 M3
G0 X42 Z0
G1 X-1 F0.15
G0 X36 Z2
G1 Z-30 F0.2
G0 X100 Z50
T0303
G97 S900 M3
G0 X0 Z3
G1 Z-20 F0.12
G0 Z50
M5
M30
%`
