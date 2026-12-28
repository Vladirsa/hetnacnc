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
    const p = preparar(PIEZAS.cilindro, { control: "mach3", radioMach3: 0.001 })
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

// ---------------- torno más rápido: desbaste por niveles, ritmo y giro automático ----------------
import { estadoPista, pistaSimulacion } from "./pista"

describe("torno más rápido: mismo cuidado con la pieza, menos tiempo", () => {
  // un balaustre con partes gruesas y delgadas: ahí es donde el desbaste de siempre pasea la fresa por tramos que ya están a su medida
  const BALAUSTRE = seg([
    { tipo: "cilindro", inicioY: 0, finY: 30, radioInicio: 19, radioFin: 19 },
    { tipo: "cova", inicioY: 30, finY: 70, radioInicio: 19, radioFin: 9 },
    { tipo: "esfera", inicioY: 70, finY: 110, radioInicio: 10, radioFin: 19 },
    { tipo: "cono", inicioY: 110, finY: 170, radioInicio: 10, radioFin: 7 },
    { tipo: "cilindro", inicioY: 170, finY: 200, radioInicio: 18, radioFin: 18 },
  ])
  const TODAS: Record<string, Segmento[]> = { ...PIEZAS, balaustre: BALAUSTRE }
  // Lo que deja sin cortar el programa de siempre en cada pieza: donde la fresa no cabe (junto a un escalón, en una
  // cintura cerrada) queda material con cualquier programa. El nuevo no puede dejar más que eso.
  const sobranteDeSiempre = new Map<string, number>()
  const revisar = (p: ReturnType<typeof preparar>, segmentos: Segmento[], tipo: string, nombre: string, rpmMax: number) => {
    const largo = segmentos[segmentos.length - 1].finY
    const r = simular(caso(p.entrada, p.gcode))
    expect(r.errores).toEqual([])
    expect(r.cortoDeMas).toBeLessThan(0.05) // no se come la pieza
    expect(r.rapidos).toBe(0) // ni los saltos ni las bajadas en rápido tocan material
    expect(r.sobrante95).toBeLessThan(0.3)
    const clave = `${nombre}|${tipo}|${p.entrada.origenPunto}`
    if (!sobranteDeSiempre.has(clave)) {
      const viejo = preparar(segmentos, { herramienta: { toolDiameterMm: 6, tipo }, origenPunto: p.entrada.origenPunto, ejeLargo: p.entrada.ejeLargo, control: p.entrada.control })
      sobranteDeSiempre.set(clave, simular(caso(viejo.entrada, viejo.gcode)).sobranteMax)
    }
    expect(r.sobranteMax).toBeLessThan(Math.max(0.6, sobranteDeSiempre.get(clave)! + 0.05))
    expect(Math.abs(p.minutosEstimados - r.minutos) / r.minutos).toBeLessThan(0.02) // el tiempo anunciado es el real
    expect(r.gradosMinMax).toBeLessThanOrEqual(rpmMax * 360 * 1.01)
    expect(r.largoMin).toBeGreaterThanOrEqual(-MARGEN - 1e-6)
    expect(r.largoMax).toBeLessThanOrEqual(largo + MARGEN + 1e-6)
    expect(r.cruzadoMax).toBe(0)
    expect(r.zMin).toBeGreaterThanOrEqual(Math.min(...segmentos.flatMap((s) => [s.radioInicio, s.radioFin])) - 0.01)
    expect(r.zFinal).toBeGreaterThan(BLOQUE / 2 + RETIRO)
    const v = verificarPrograma(p.gcode, p.entrada)
    expect(v.revisado).toBe(true)
    expect(v.cortoDeMas).toBeLessThan(0.05)
    expect(v.rapidos).toBe(0)
    // la suma por etapas es el total
    const e = p.minutosPorEtapa
    expect(e.cilindrado + e.desbaste + e.acabado + e.tallados).toBeCloseTo(p.minutosEstimados, 6)
    return r
  }

  let i = 0
  for (const [nombre, segmentos] of Object.entries(TODAS))
    for (const tipo of ["plana", "bola"] as const) {
      const cfg = i++ % 2 ? { ejeLargo: "Y", origenPunto: "contrapunto", control: "linuxcnc" } : { ejeLargo: "X", origenPunto: "mandril", control: "mach3" }
      test(`${nombre} con fresa ${tipo}: por niveles sale la misma pieza y nunca tarda más`, () => {
        const base = { ...cfg, herramienta: { toolDiameterMm: 6, tipo } }
        const antes = preparar(segmentos, base)
        const p = preparar(segmentos, { ...base, desbaste: "niveles" })
        revisar(p, segmentos, tipo, nombre, 60)
        // el desbaste (lo que cambia) no tarda más que antes; el escuadrado gana las bajadas en rápido
        expect(p.minutosPorEtapa.desbaste).toBeLessThanOrEqual(antes.minutosPorEtapa.desbaste * 1.02)
        expect(p.minutosPorEtapa.cilindrado).toBeLessThanOrEqual(antes.minutosPorEtapa.cilindrado + 1e-9)
      }, 120_000)
    }

  test("balaustre: por niveles el desbaste baja a menos de dos tercios y el programa salta lo que ya está a su medida", () => {
    const antes = preparar(BALAUSTRE, { herramienta: { toolDiameterMm: 6, tipo: "plana" } })
    const p = preparar(BALAUSTRE, { herramienta: { toolDiameterMm: 6, tipo: "plana" }, desbaste: "niveles" })
    expect(p.minutosPorEtapa.desbaste).toBeLessThan(antes.minutosPorEtapa.desbaste * 0.67)
    expect(p.gcode).toContain("(saltar el tramo que ya quedo a su medida)")
    expect(p.gcode).toContain("(acercar)")
    // todos los controles: misma pieza
    for (const control of ["mach3", "linuxcnc", "grblhal", "syntec"]) {
      const q = preparar(BALAUSTRE, { herramienta: { toolDiameterMm: 6, tipo: "plana" }, desbaste: "niveles", control })
      const r = simular(caso(q.entrada, paraControl(q.gcode, q.entrada.control).gcode))
      expect(r.errores).toEqual([])
      expect(r.cortoDeMas).toBeLessThan(0.05)
      expect(r.rapidos).toBe(0)
    }
  }, 180_000)

  for (const ritmo of ["normal", "rapido"] as const)
    for (const tipo of ["plana", "bola"] as const)
      test(`ritmo ${ritmo} con fresa ${tipo}: menos pasadas, misma pieza`, () => {
        const base = { herramienta: { toolDiameterMm: 6, tipo }, desbaste: "niveles" }
        const cuidadoso = preparar(BALAUSTRE, base)
        const p = preparar(BALAUSTRE, { ...base, ritmo })
        revisar(p, BALAUSTRE, tipo, "balaustre", 60)
        expect(p.minutosEstimados).toBeLessThan(cuidadoso.minutosEstimados * (ritmo === "rapido" ? 0.55 : 0.75))
      }, 120_000)

  test("giro automático: gira más donde la pieza es delgada, sin pasar la velocidad de corte de lo grueso ni el tope del eje A", () => {
    for (const tipo of ["plana", "bola"] as const) {
      const base = { herramienta: { toolDiameterMm: 6, tipo }, desbaste: "niveles" }
      const fijo = preparar(BALAUSTRE, base)
      const giro = { rpmTope: 90 }
      const p = preparar(BALAUSTRE, { ...base, giro })
      const r = revisar(p, BALAUSTRE, tipo, "balaustre", giro.rpmTope)
      // la superficie de la pieza nunca pasa bajo la fresa más rápido que con las RPM fijas en lo más grueso de cada etapa:
      // la esquina del bloque al escuadrar y el radio máximo de la pieza después
      const esquina = (BLOQUE * Math.SQRT2) / 2, rMax = 19
      const tope = 2 * Math.PI * Math.max(esquina * RPM.rpmCilindrado, rMax * RPM.rpmDesbaste, rMax * RPM.rpmAcabado)
      expect(r.superficieMax).toBeLessThanOrEqual(tope * 1.01)
      // en lo delgado pide más vueltas que las capturadas, hasta el tope
      expect(p.rpmPico.acabado).toBeGreaterThan(RPM.rpmAcabado * 1.5)
      expect(p.rpmPico.desbaste).toBeGreaterThan(RPM.rpmDesbaste * 1.5)
      expect(Math.max(p.rpmPico.cilindrado, p.rpmPico.desbaste, p.rpmPico.acabado)).toBeLessThanOrEqual(giro.rpmTope + 1e-9)
      // y nunca tarda más: en cada etapa gira igual o más rápido
      for (const k of ["cilindrado", "desbaste", "acabado"] as const) expect(p.minutosPorEtapa[k]).toBeLessThan(fijo.minutosPorEtapa[k])
      expect(p.gcode).toContain("Giro automatico")
    }
    // con un eje A lento el tope manda en todo el programa y el tiempo anunciado es el que da la máquina
    const lento = preparar(BALAUSTRE, { desbaste: "niveles", giro: { rpmTope: 12.5 } })
    const r = simular(caso(lento.entrada, lento.gcode))
    expect(r.gradosMinMax).toBeLessThanOrEqual(12.5 * 360 * 1.01)
    expect(Math.abs(lento.minutosEstimados - r.minutos) / r.minutos).toBeLessThan(0.02)
  }, 180_000)

  test("giro automático también con el desbaste de siempre y en todos los controles", () => {
    const giro = { rpmTope: 80 }
    const res = (["mach3", "linuxcnc", "grblhal", "syntec"] as const).map((control) => {
      const p = preparar(PIEZAS.bola, { control, giro })
      return { estimado: p.minutosEstimados, ...simular(caso(p.entrada, paraControl(p.gcode, p.entrada.control).gcode)) }
    })
    for (const r of res) {
      expect(r.errores).toEqual([])
      expect(r.cortoDeMas).toBeLessThan(0.05)
      expect(r.rapidos).toBe(0)
      expect(r.gradosMinMax).toBeLessThanOrEqual(giro.rpmTope * 360 * 1.01)
      expect(Math.abs(r.minutos - res[0].minutos) / res[0].minutos).toBeLessThan(0.02)
      expect(Math.abs(r.estimado - r.minutos) / r.minutos).toBeLessThan(0.02)
    }
  }, 180_000)

  test("la simulación en pantalla no «corta» por donde la fresa saltó", () => {
    const p = preparar(BALAUSTRE, { herramienta: { toolDiameterMm: 6, tipo: "plana" }, desbaste: "niveles" })
    const pista = pistaSimulacion(p.gcode, p.entrada)!
    expect(pista).not.toBeNull()
    const fin = estadoPista(pista, 1)
    // al terminar, en ninguna muestra el material queda por debajo de la pieza
    for (let k = 0; k < fin.radios.length; k++) {
      const y = pista.desde + k * fin.paso
      if (y < 0 || y > 200 || !Number.isFinite(fin.radios[k])) continue
      const alrededor = Math.min(radioEn(Math.max(0, y - fin.paso), BALAUSTRE), radioEn(y, BALAUSTRE), radioEn(Math.min(200, y + fin.paso), BALAUSTRE))
      expect(fin.radios[k]).toBeGreaterThan(alrededor - 0.6) // la vista resume la pasada a unos cientos de puntos: medio milímetro es su precisión
    }
  })

  test("los tallados entran con el mismo cuidado aunque el ritmo sea rápido", () => {
    const tallados = { estrias: { activo: true, cantidad: 6, profundidad: 2, yDesde: 15, yHasta: 45 }, espiral: { activo: false } }
    const a = preparar(PIEZAS.cilindro, { herramienta: { toolDiameterMm: 6, tipo: "bola" }, tallados })
    const b = preparar(PIEZAS.cilindro, { herramienta: { toolDiameterMm: 6, tipo: "bola" }, tallados, ritmo: "rapido", desbaste: "niveles" })
    expect(b.minutosPorEtapa.tallados).toBeCloseTo(a.minutosPorEtapa.tallados, 6)
  })
})
