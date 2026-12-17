// Genera las tablas de corte de la app (repo Cotizador, lib/simulador2/tablas_hetna.g.dart) y los
// casos de paridad de su prueba, a partir del motor de la Calculadora CNC (src/lib/calculadora).
// Un solo motor: la web calcula con estas tablas y la app lleva una copia GENERADA para poder
// cotizar sin internet. Si cambias una tabla aquí, vuelve a correr:
//
//   bun scripts/generar-tablas-app.ts ../../../cotizador
//
// y sube los dos archivos generados al repo de la app.
import { mkdirSync, writeFileSync } from "fs"
import path from "path"

import { calcCO2, MAT_CO2, velMinUnaPasada } from "../src/lib/calculadora/laser-co2"
import { calcFibraCorte, CORTE } from "../src/lib/calculadora/laser-fibra"
import { AJUSTES, calcPlasma, FACTOR_TALLER, TABLA } from "../src/lib/calculadora/plasma"
import { calcRouter, MAT_ROUTER } from "../src/lib/calculadora/router"

const destino = process.argv[2]
if (!destino) throw new Error("Falta la carpeta del repo de la app: bun scripts/generar-tablas-app.ts <carpeta>")

const n = (x: number) => (Number.isInteger(x) ? String(x) : String(x))
const tabla = (t: number[][]) => `[${t.map((f) => `[${f.map(n).join(", ")}]`).join(", ")}]`
const porNumero = (a: string, b: string) => Number(a) - Number(b)

// claves de material de la app → claves de la web
const FIBRA = { acero: "acero_dulce", inox: "inoxidable", aluminio: "aluminio" } as const
const LASER = { mdf: "mdf", triplay: "triplay", madera: "madera_blanda", acrilico: "acrilico", carton: "carton", cuero: "piel", espuma: "eva", policarbonato: "policarbonato" } as const
const ROUTER = { mdf: "mdf", triplay: "triplay", melamina: "melamina", madera: "madera_dura", acrilico: "acrilico", pvc: "pvc_espumado", hdpe: "hdpe", policarbonato: "policarbonato", aluminio: "aluminio", cobre: "laton", acero: "acero_dulce", espuma: "espuma" } as const

const L: string[] = []
L.push("// lib/simulador2/tablas_hetna.g.dart")
L.push("// GENERADO. No lo edites a mano: sale del motor de la Calculadora CNC de hetnacnc.com")
L.push("// (hetnacnc/apps/storefront/src/lib/calculadora) con scripts/generar-tablas-app.ts.")
L.push("// La web, el Laboratorio CAM y la app calculan con las mismas tablas; aquí va la copia")
L.push("// para cotizar sin internet. Las de plasma están verificadas contra las tablas de")
L.push("// producción de Hypertherm Powermax y las de fibra contra tablas de proceso Raycus.")
L.push("// ignore_for_file: constant_identifier_names")
L.push("")
L.push("/// Plasma, acero al carbón: amperaje → [[espesor mm, velocidad de producción mm/min]].")
L.push("const plasmaTabla = <int, List<List<double>>>{")
for (const a of Object.keys(TABLA).sort(porNumero)) L.push(`  ${a}: ${tabla(TABLA[a])},`)
L.push("};")
L.push("")
L.push("/// Plasma: amperaje → [altura de corte mm, altura de perforación mm, voltaje mín, voltaje máx, kerf base mm].")
L.push("const plasmaAjustes = <int, List<double>>{")
for (const a of Object.keys(AJUSTES).sort(porNumero)) { const j = AJUSTES[a]; L.push(`  ${a}: [${[j.corte, j.perforacion, j.voltaje[0], j.voltaje[1], j.kerf].map(n).join(", ")}],`) }
L.push("};")
L.push("")
L.push("/// Plasma, inversor genérico: [[espesor mm, fracción de la velocidad de tabla]]. Calibrado con cortes reales de taller, no es dato de fabricante.")
L.push(`const plasmaFactorTaller = <List<double>>${tabla(FACTOR_TALLER)};`)
L.push("")
L.push("/// Corte por fibra: material → watts de la fuente → [[espesor mm, m/min]]. (Dart no admite decimales como llave de un mapa constante: 1.5 kW va como 1500.)")
L.push("const fibraCorte = <String, Map<int, List<List<double>>>>{")
for (const [app, web] of Object.entries(FIBRA)) {
  L.push(`  '${app}': {`)
  for (const kw of Object.keys(CORTE[web].tablas).sort(porNumero)) L.push(`    ${Math.round(Number(kw) * 1000)}: ${tabla(CORTE[web].tablas[kw])},`)
  L.push("  },")
}
L.push("};")
L.push("")
L.push("/// Láser CO₂, corte: material → [[espesor mm, mm/s con 100 W reales]].")
L.push("const laserCorte = <String, List<List<double>>>{")
for (const [app, web] of Object.entries(LASER)) L.push(`  '${app}': ${tabla(MAT_CO2[web].corte as number[][])},`)
L.push("};")
L.push("")
L.push("/// Router, carga de viruta: material → [[diámetro mm, mín, máx]] mm por filo (carburo, máquina rígida).")
L.push("const routerCarga = <String, List<List<double>>>{")
for (const [app, web] of Object.entries(ROUTER)) L.push(`  '${app}': ${tabla(MAT_ROUTER[web].cl)},`)
L.push("};")
L.push("")
L.push("/// Router: material → [vc mín m/min, vc máx m/min, profundidad por pasada en diámetros, energía específica J/mm³, entrada como fracción del avance, profundidad en diámetros con máquina lenta (0 = no aplica)].")
L.push("const routerDatos = <String, List<double>>{")
for (const [app, web] of Object.entries(ROUTER)) { const m = MAT_ROUTER[web]; L.push(`  '${app}': [${[m.vc[0], m.vc[1], m.doc, m.u, m.entrada, m.docLento ?? 0].map(n).join(", ")}],`) }
L.push("};")
L.push("")

// ---------- casos de paridad: lo que la web calcula, para que la prueba de la app lo exija ----------
type Caso = { tipo: string; material: string; espesor: number; potencia: number; esperado: number; nota: string; extra?: string }
const casos: Caso[] = []
const r4 = (x: number) => Math.round(x * 10000) / 10000
for (const [amp, mat, esp] of [[45, "acero", 3], [45, "acero", 6], [65, "acero", 6], [65, "acero", 12], [65, "inox", 6], [65, "aluminio", 6], [65, "aluminio", 12], [85, "acero", 20], [105, "acero", 12], [125, "acero", 25]] as [number, string, number][]) {
  const web = calcPlasma({ fuente: "aire_calidad", amperaje: amp, material: mat === "acero" ? "acero_dulce" : mat === "inox" ? "inoxidable" : mat, espesor: esp })
  casos.push({ tipo: "plasma", material: mat, espesor: esp, potencia: amp, esperado: r4(Number(web.datos.velocidad_mm_min) / 1000 / 1.1), nota: `de marca, ${web.datos.velocidad_mm_min} mm/min`, extra: "fuente: 'marca'" })
}
// inversor genérico (lo que la app supone si el taller no dice otra cosa)
for (const [amp, mat, esp] of [[40, "acero", 0.9], [50, "acero", 2.7], [45, "acero", 6], [65, "acero", 10], [65, "inox", 3], [45, "aluminio", 3], [85, "acero", 16]] as [number, string, number][]) {
  const web = calcPlasma({ fuente: "aire_economica", amperaje: amp, material: mat === "acero" ? "acero_dulce" : mat === "inox" ? "inoxidable" : mat, espesor: esp })
  casos.push({ tipo: "plasma", material: mat, espesor: esp, potencia: amp, esperado: r4(Number(web.datos.velocidad_mm_min) / 1000 / 1.1), nota: `genérico, ${web.datos.velocidad_mm_min} mm/min` })
}
for (const [kw, mat, esp] of [[1, "acero", 3], [1.5, "acero", 5], [3, "acero", 10], [1.5, "inox", 3], [3, "inox", 6], [3, "inox", 10], [3, "aluminio", 3], [6, "acero", 10]] as [number, keyof typeof FIBRA, number][]) {
  const web = calcFibraCorte({ potencia_kw: kw, material: FIBRA[mat], espesor: esp })
  casos.push({ tipo: "laser_fibra", material: mat, espesor: esp, potencia: kw, esperado: r4(Number(web.datos.velocidad_m_min) / 1.15), nota: `${web.datos.velocidad_m_min} m/min` })
}
for (const [w, mat, esp] of [[40, "mdf", 3], [80, "mdf", 3], [80, "mdf", 6], [80, "mdf", 9], [100, "acrilico", 6], [130, "acrilico", 10], [60, "triplay", 6], [80, "madera", 6]] as [number, keyof typeof LASER, number][]) {
  const web = calcCO2({ tubo: w === 40 ? "k40" : String(w), lente: "2", operacion: "corte", material: LASER[mat], espesor: esp })
  casos.push({ tipo: "laser_co2", material: mat, espesor: esp, potencia: w, esperado: r4((Number(web.datos.velocidad_mm_s) * 60) / 1000 / Number(web.datos.pasadas) / 1.2), nota: `${web.datos.velocidad_mm_s} mm/s en ${web.datos.pasadas} pasada(s)` })
}
for (const [mat, esp, D, Z, tipo, kw, avMax] of [["mdf", 18, 6, 2, "compresion", 3.5, 8000], ["mdf", 18, 6, 2, "upcut", 3.5, 8000], ["melamina", 16, 6, 2, "compresion", 3.5, 6000], ["acrilico", 6, 6, 1, "un_filo", 2.2, 6000], ["aluminio", 3, 6, 1, "un_filo", 2.2, 6000], ["madera", 19, 6, 2, "upcut", 3.5, 8000], ["triplay", 12, 6, 2, "downcut", 3.5, 8000]] as [keyof typeof ROUTER, number, number, number, string, number, number][]) {
  const web = calcRouter({ maquina: "taller", material: ROUTER[mat], espesor: esp, diametro: D, filos: Z, tipo_fresa: tipo, operacion: "perfil", potencia_kw: kw, rpm_max: 24000, rpm_min: 6000, avance_max: avMax })
  casos.push({ tipo: "router", material: mat, espesor: esp, potencia: kw, esperado: r4(Number(web.datos.avance) / 1000 / Number(web.datos.pasadas) / 1.15), nota: `${web.datos.rpm} RPM, ${web.datos.avance} mm/min, ${web.datos.pasadas} pasadas`, extra: `diametro: ${D}, filos: ${Z}, tipoFresa: '${tipo}', avanceMax: ${avMax}` })
}

// router con motores a pasos: pasada honda
for (const [mat, esp, D, Z, tipo, kw, avMax] of [["mdf", 18, 6, 2, "compresion", 3.5, 2300], ["mdf", 12, 6, 2, "compresion", 3.5, 3000], ["mdf", 6, 6, 2, "compresion", 2.2, 3000], ["madera", 19, 6, 2, "upcut", 3.5, 3000], ["mdf", 25, 6, 2, "compresion", 3.5, 4000], ["triplay", 18, 6, 2, "compresion", 3.5, 3000]] as [keyof typeof ROUTER, number, number, number, string, number, number][]) {
  const web = calcRouter({ maquina: "taller", material: ROUTER[mat], espesor: esp, diametro: D, filos: Z, tipo_fresa: tipo, operacion: "perfil", potencia_kw: kw, rpm_max: 24000, rpm_min: 6000, avance_max: avMax })
  casos.push({ tipo: "router", material: mat, espesor: esp, potencia: kw, esperado: r4(Number(web.datos.avance) / 1000 / Number(web.datos.pasadas) / 1.15), nota: `pasos, ${web.datos.rpm} RPM, ${web.datos.avance} mm/min, ${web.datos.pasadas} pasadas`, extra: `diametro: ${D}, filos: ${Z}, tipoFresa: '${tipo}', avanceMax: ${avMax}` })
}

L.push("")
L.push("/// Láser CO₂: velocidad mínima (mm/s) a la que todavía se corta de una pasada. El acrílico aguanta ir lento; la madera se quema.")
L.push("const laserVelUnaPasada = <String, double>{")
for (const [app, web] of Object.entries(LASER)) L.push(`  '${app}': ${n(velMinUnaPasada(MAT_CO2[web]))},`)
L.push("};")
for (const [w, mat, esp] of [[60, "acrilico", 8], [60, "acrilico", 10], [60, "mdf", 10], [40, "mdf", 5]] as [number, keyof typeof LASER, number][]) {
  const web = calcCO2({ tubo: w === 40 ? "k40" : String(w), lente: "2", operacion: "corte", material: LASER[mat], espesor: esp })
  casos.push({ tipo: "laser_co2", material: mat, espesor: esp, potencia: w, esperado: r4((Number(web.datos.velocidad_mm_s) * 60) / 1000 / Number(web.datos.pasadas) / 1.2), nota: `${web.datos.velocidad_mm_s} mm/s en ${web.datos.pasadas} pasada(s)` })
}

const T: string[] = []
T.push("// GENERADO desde hetnacnc (apps/storefront/scripts/generar-tablas-app.ts). No lo edites a mano.")
T.push("// Paridad: para cada caso, la velocidad efectiva de corte de la receta de la app debe ser la")
T.push("// que da la Calculadora CNC de hetnacnc.com. Si esta prueba falla, la app y la web ya no")
T.push("// calculan igual: vuelve a generar las tablas o revisa las fórmulas de recetas.dart.")
T.push("import 'package:flutter_test/flutter_test.dart';")
T.push("import 'package:hetna_cnc/simulador2/recetas.dart';")
T.push("")
T.push("void main() {")
for (const c of casos) {
  const maq = c.tipo === "router" ? `MaquinaReceta(tipo: 'router', potencia: ${c.potencia}, rpmMax: 24000, rpmMin: 6000, avanceMax: ${c.extra!.match(/avanceMax: (\d+)/)![1]})` : `MaquinaReceta(tipo: '${c.tipo}', potencia: ${c.potencia}${c.tipo === "plasma" && c.extra ? `, ${c.extra}` : ""})`
  const llamada = c.tipo === "router"
    ? `recetaRouter(material: '${c.material}', espesor: ${c.espesor}, maq: const ${maq}, ${c.extra!.replace(/, avanceMax: \d+/, "")})`
    : `recetaPara(tipoMaquina: '${c.tipo}', servicio: 'corte2D', material: '${c.material}', espesor: ${c.espesor}, maq: const ${maq})`
  // router: 3 % de tolerancia (la app redondea RPM y avance antes de revisar la potencia)
  const tol = c.tipo === "router" ? c.esperado * 0.03 : c.tipo === "laser_co2" ? c.esperado * 0.01 + 0.0005 : 0.0006
  T.push(`  test('${c.tipo} · ${c.material} ${c.espesor} mm · ${c.potencia}: ${c.nota}', () {`)
  T.push(`    expect(${llamada}.corteMMin, closeTo(${c.esperado}, ${r4(tol)}));`)
  T.push("  });")
}
T.push("}")
T.push("")

mkdirSync(path.join(destino, "lib/simulador2"), { recursive: true })
writeFileSync(path.join(destino, "lib/simulador2/tablas_hetna.g.dart"), L.join("\n"))
writeFileSync(path.join(destino, "test/recetas_paridad_test.dart"), T.join("\n"))
console.log(`Tablas y ${casos.length} casos de paridad escritos en ${destino}`)
