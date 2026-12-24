// SIMULACIONES DE VERIFICACIÓN DEL MOTOR DEL TORNO.
// Cada caso genera el programa, lo corre en un simulador que no comparte código con el generador
// (simulador-independiente.ts) y revisa lo que de verdad importa en la máquina: que no se coma la
// pieza, que no queden rápidos dentro del material, que el tiempo anunciado sea el real y que el eje A
// nunca reciba más velocidad de la pedida.
import { describe, expect, test } from "bun:test"

import { generarGCode, invertirGiroA, paraControl, validarEntrada, type EntradaGCode } from "./gcode"
import { radioEn, type Segmento } from "./pieza"
import { simular, type CasoSim } from "./simulador-independiente"
import { verificarPrograma } from "./verificar"

const seg = (lista: Omit<Segmento, "id">[]): Segmento[] => lista.map((s, i) => ({ id: `s${i}`, ...s }))
const PIEZAS: Record<string, Segmento[]> = {
  cilindro: seg([{ tipo: "cilindro", inicioY: 0, finY: 60, radioInicio: 16, radioFin: 16 }]),
  cono: seg([{ tipo: "cono", inicioY: 0, finY: 60, radioInicio: 18, radioFin: 9 }]),
  escalón: seg([{ tipo: "cilindro", inicioY: 0, finY: 30, radioInicio: 18, radioFin: 18 }, { tipo: "cilindro", inicioY: 30, finY: 60, radioInicio: 10, radioFin: 10 }]),
  bola: seg([{ tipo: "cilindro", inicioY: 0, finY: 15, radioInicio: 10, radioFin: 10 }, { tipo: "esfera", inicioY: 15, finY: 50, radioInicio: 10, radioFin: 18 }, { tipo: "cilindro", inicioY: 50, finY: 65, radioInicio: 10, radioFin: 10 }]),
  cintura: seg([{ tipo: "cilindro", inicioY: 0, finY: 15, radioInicio: 18, radioFin: 18 }, { tipo: "cova", inicioY: 15, finY: 50, radioInicio: 18, radioFin: 9 }, { tipo: "cilindro", inicioY: 50, finY: 65, radioInicio: 18, radioFin: 18 }]),
}
const BLOQUE = 40, MARGEN = 8, RETIRO = 12
const RPM = { rpmCilindrado: 60, rpmDesbaste: 40, rpmAcabado: 30 }

function preparar(segmentos: Segmento[], extra: Record<string, unknown> = {}) {
  const v = validarEntrada({
    segmentos, material: "pino", origenPunto: "mandril", ejeLargo: "X", control: "mach3",
    maquina: { stockWidthMm: BLOQUE, startOffsetMm: MARGEN, endOffsetMm: MARGEN, safeZClearanceMm: RETIRO },
    herramienta: { toolDiameterMm: 6, tipo: "plana" }, rpm: RPM, ...extra,
  })
  if (!v.ok) throw new Error(v.error)
  return { entrada: v.entrada, ...generarGCode(v.entrada) }
}
function caso(e: EntradaGCode, gcode: string): CasoSim {
  const largo = e.segmentos[e.segmentos.length - 1].finY
  return {
    gcode, radio: (s) => radioEn(s, e.segmentos), largo, bloque: e.maquina.stockWidthMm, fresaD: e.herramienta.toolDiameterMm, bola: e.herramienta.tipo === "bola",
    ejeLargo: e.ejeLargo ?? "X", origen: e.origenPunto,
    avance: e.avance === "G93" ? { modo: "G93" } : e.radioMach3 ? { modo: "G94", radio: e.radioMach3 } : { modo: "G94" },
  }
}

describe("simulación del torno: pieza, rápidos, tiempo y eje A", () => {
  let i = 0
  for (const [nombre, segmentos] of Object.entries(PIEZAS))
    for (const tipo of ["plana", "bola"] as const) {
      // se alternan las dos orientaciones de máquina y los dos modos de avance
      const cfg = i++ % 2 ? { ejeLargo: "Y", origenPunto: "contrapunto", control: "linuxcnc" } : { ejeLargo: "X", origenPunto: "mandril", control: "mach3" }
      test(`${nombre} con fresa ${tipo} (${cfg.ejeLargo}, ${cfg.origenPunto}, ${cfg.control})`, () => {
        const p = preparar(segmentos, { ...cfg, herramienta: { toolDiameterMm: 6, tipo } })
        const largo = segmentos[segmentos.length - 1].finY
        const r = simular(caso(p.entrada, p.gcode))
        expect(r.errores).toEqual([])
        // 1. No se come la pieza
        expect(r.cortoDeMas).toBeLessThan(0.05)
        // 2. Ningún rápido toca material
        expect(r.rapidos).toBe(0)
        // 3. Queda terminada: casi nada de sobrante; en el rincón de un escalón, la bola deja su propio radio
        expect(r.sobrante95).toBeLessThan(0.3)
        expect(r.sobranteMax).toBeLessThan(tipo === "bola" && nombre === "escalón" ? 3.05 : 0.6)
        // 4. El tiempo anunciado es el que de verdad tarda el programa
        expect(Math.abs(p.minutosEstimados - r.minutos) / r.minutos).toBeLessThan(0.02)
        // 5. Al eje A nunca se le pide más que las rpm capturadas
        expect(r.gradosMinMax).toBeLessThanOrEqual(60 * 360 * 1.01)
        // 6. Recorridos: el eje del largo dentro de la pieza y sus márgenes, el otro eje quieto, Z nunca
        //    por debajo de la pieza, y termina retirado
        expect(r.largoMin).toBeGreaterThanOrEqual(-MARGEN - 1e-6)
        expect(r.largoMax).toBeLessThanOrEqual(largo + MARGEN + 1e-6)
        expect(r.cruzadoMax).toBe(0)
        expect(r.zMin).toBeGreaterThanOrEqual(Math.min(...segmentos.flatMap((s) => [s.radioInicio, s.radioFin])) - 0.01)
        expect(r.zFinal).toBeGreaterThan(BLOQUE / 2 + RETIRO)
        // 7. La revisión que ve el usuario en pantalla coincide con esta simulación
        const v = verificarPrograma(p.gcode, p.entrada)
        expect(v.revisado).toBe(true)
        expect(v.cortoDeMas).toBeLessThan(0.05)
        expect(v.rapidos).toBe(0)
      }, 120_000)
    }
})

describe("simulación del torno: todos los controles cortan la misma pieza en el mismo tiempo", () => {
  test("Mach3 (radio apagado y encendido), LinuxCNC, grblHAL y Syntec", () => {
    const base = PIEZAS.bola
    const variantes: [string, Record<string, unknown>][] = [
      ["mach3 apagado", { control: "mach3" }], ["mach3 radio 18", { control: "mach3", radioMach3: 18 }], ["mach3 radio 0.001", { control: "mach3", radioMach3: 0.001 }],
      ["linuxcnc", { control: "linuxcnc" }], ["grblhal", { control: "grblhal" }], ["syntec", { control: "syntec" }],
    ]
    const res = variantes.map(([nombre, extra]) => {
      const p = preparar(base, extra)
      const texto = paraControl(p.gcode, p.entrada.control).gcode
      return { nombre, estimado: p.minutosEstimados, ...simular(caso(p.entrada, texto)) }
    })
    for (const r of res) {
      expect(r.errores).toEqual([])
      expect(r.cortoDeMas).toBeLessThan(0.05)
      expect(r.rapidos).toBe(0)
      // misma pieza
      expect(r.sobrante95).toBeCloseTo(res[0].sobrante95, 2)
      expect(r.vueltas).toBeCloseTo(res[0].vueltas, 0)
      // mismo tiempo en la máquina, sea cual sea la forma de medir el avance
      expect(Math.abs(r.minutos - res[0].minutos) / res[0].minutos).toBeLessThan(0.02)
      expect(Math.abs(r.estimado - r.minutos) / r.minutos).toBeLessThan(0.02)
      expect(r.gradosMinMax).toBeLessThanOrEqual(60 * 360 * 1.01)
    }
  }, 180_000)

  test("con «Use Radius for Feedrate» mal puesto, el simulador lo delata (por eso la hoja pide cronometrar)", () => {
    const p = preparar(PIEZAS.cilindro, { control: "mach3", radioMach3: 16 })
    const bien = simular(caso(p.entrada, p.gcode))
    // el mismo archivo en un Mach3 con el ajuste apagado: los grados se cuentan como mm
    const mal = simular({ ...caso(p.entrada, p.gcode), avance: { modo: "G94" } })
    expect(mal.minutos / bien.minutos).toBeGreaterThan(2) // tarda varias veces más: se nota en la primera pasada
    expect(mal.cortoDeMas).toBeLessThan(0.05) // pero la pieza sale igual: es un error de tiempo, no de forma
  }, 120_000)

  test("invertir el giro no cambia la pieza ni el tiempo", () => {
    const p = preparar(PIEZAS.cono)
    const a = simular(caso(p.entrada, p.gcode)), b = simular(caso(p.entrada, invertirGiroA(p.gcode)))
    expect(b.errores).toEqual([])
    expect(b.cortoDeMas).toBeLessThan(0.05)
    expect(b.rapidos).toBe(0)
    expect(b.minutos).toBeCloseTo(a.minutos, 3)
    expect(b.sobrante95).toBeCloseTo(a.sobrante95, 1)
  }, 120_000)
})

describe("simulación del torno: tallados", () => {
  test("estrías y espiral: sin rápidos dentro del material, tiempo real y sin tocar fuera de su tramo", () => {
    const segmentos = PIEZAS.cilindro
    const p = preparar(segmentos, {
      herramienta: { toolDiameterMm: 6, tipo: "bola" },
      tallados: { estrias: { activo: true, cantidad: 6, profundidad: 2, yDesde: 15, yHasta: 45 }, espiral: { activo: false } },
    })
    const r = simular(caso(p.entrada, p.gcode))
    expect(r.errores).toEqual([])
    expect(r.rapidos).toBe(0)
    expect(Math.abs(p.minutosEstimados - r.minutos) / r.minutos).toBeLessThan(0.02)
    // las estrías bajan lo pedido (2 mm) y no más
    expect(r.cortoDeMas).toBeGreaterThan(1.5)
    expect(r.cortoDeMas).toBeLessThan(2.1)
    // y sólo dentro de su tramo
    expect(r.cortoDeMasEn[0]).toBeGreaterThanOrEqual(15 - 3)
    expect(r.cortoDeMasEn[0]).toBeLessThanOrEqual(45 + 3)
    expect(r.zMin).toBeGreaterThanOrEqual(16 - 2 - 0.01)
  }, 120_000)
})

// ---------------- tiempo real (con aceleración) sobre programas reales del torno ----------------
import { tiempoRealDeGcode, type Dinamica } from "@/lib/cam/tiempo-real"

describe("tiempo real del programa del torno", () => {
  // eje A capaz de dar las 60 rpm que piden estos casos (21 600 °/min)
  const DIN: Dinamica = { vxy: 5500, axy: 450, vz: 3500, az: 400, va: 30000, aa: 3000, cv: true, tol: 0.05, k: 1 }
  const variantes: [string, Record<string, unknown>][] = [
    ["Mach3 con Use Radius", { control: "mach3", radioMach3: 18 }],
    ["Mach3 sin Use Radius", { control: "mach3" }],
    ["LinuxCNC G93", { control: "linuxcnc" }],
    ["Syntec G93", { control: "syntec" }],
  ]
  const tiempos: number[] = []
  for (const [nombre, extra] of variantes)
    test(`bola · ${nombre}: el papel coincide con el generador y el real nunca es menor`, () => {
      const p = preparar(PIEZAS.bola, extra), t = tiempoRealDeGcode(p.gcode, DIN, { radioMach3: p.entrada.radioMach3 })
      // el «papel» de aquí incluye los rápidos a tope de eje; el del generador sólo el corte y las bajadas
      expect(t.minutosPapel).toBeGreaterThan(p.minutosEstimados * 0.97)
      expect(t.minutosPapel).toBeLessThan(p.minutosEstimados * 1.1)
      expect(t.minutos).toBeGreaterThanOrEqual(t.minutosPapel - 1e-9)
      expect(t.minutos).toBeLessThan(t.minutosPapel * 1.6)
      tiempos.push(t.minutos)
    })
  test("los cuatro controles mueven la máquina igual: mismo tiempo real (±3 %)", () => {
    expect(tiempos.length).toBe(4)
    for (const t of tiempos) expect(Math.abs(t - tiempos[0]) / tiempos[0]).toBeLessThan(0.03)
  })
  test("si el eje A no da las RPM pedidas, el tiempo real lo delata", () => {
    // tope de 4500 °/min = 12.5 rpm; el cilindrado pide 60 rpm → el programa tarda varias veces más
    const p = preparar(PIEZAS.cilindro, { control: "linuxcnc" })
    const t = tiempoRealDeGcode(p.gcode, { ...DIN, va: 4500, aa: 450 })
    expect(t.minutos).toBeGreaterThan(t.minutosPapel * 2)
  })
  test("una máquina más floja tarda más con el mismo programa", () => {
    const p = preparar(PIEZAS.cintura, { control: "linuxcnc" })
    const normal = tiempoRealDeGcode(p.gcode, DIN).minutos, floja = tiempoRealDeGcode(p.gcode, { ...DIN, va: 1500, aa: 60, axy: 80, az: 80 }).minutos
    expect(floja).toBeGreaterThan(normal * 1.05)
  })
})
