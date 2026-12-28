// Pruebas del motor multieje del Laboratorio CAM (4 y 5 ejes): cinemática y posprocesador.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-multieje.test.ts`
//
// El motor vive en public/cam-lab/lab-01-motor.js y el posprocesador en cam-servidor/; aquí se cargan igual
// que en el servidor (src/app/api/cam/post/route.ts) y se revisan con una cinemática escrita APARTE en esta
// prueba: si el motor y esta cuenta independiente no coinciden, la fresa no estaría donde dice el programa.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const RAIZ = process.cwd()
const FUENTES = [path.join(RAIZ, "public", "cam-lab", "lab-01-motor.js"), path.join(RAIZ, "cam-servidor", "lab-03-posprocesadores.js")].map((f) => new vm.Script(readFileSync(f, "utf-8"), { filename: path.basename(f) }))

function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  return <T>(codigo: string, datos: unknown = null): T => JSON.parse(vm.runInContext(`JSON.stringify((function(e){${codigo}})(${JSON.stringify(datos)}))`, ctx))
}

// ---------- Cinemática independiente (no usa nada del motor) ----------
type V3 = [number, number, number]
type Cin = "xyza" | "ab_mixed" | "ac_table" | "bc_table" | "bc_head"
const G = Math.PI / 180
const giro = (eje: "x" | "y" | "z", grados: number, v: V3): V3 => {
  const c = Math.cos(grados * G), s = Math.sin(grados * G), [x, y, z] = v
  return eje === "x" ? [x, c * y - s * z, s * y + c * z] : eje === "y" ? [c * x + s * z, y, -s * x + c * z] : [c * x - s * y, s * x + c * y, z]
}
/** Punto de la pieza visto desde la máquina, con la mesa girada (los giros de mesa mueven la pieza). */
const mesa = (cin: Cin, ang: number[], p: V3): V3 =>
  cin === "xyza" || cin === "ab_mixed" ? giro("x", ang[0], p) : cin === "ac_table" ? giro("x", ang[0], giro("z", ang[1], p)) : cin === "bc_table" ? giro("y", ang[0], giro("z", ang[1], p)) : p
const mesaInversa = (cin: Cin, ang: number[], q: V3): V3 =>
  cin === "xyza" || cin === "ab_mixed" ? giro("x", -ang[0], q) : cin === "ac_table" ? giro("z", -ang[1], giro("x", -ang[0], q)) : cin === "bc_table" ? giro("z", -ang[1], giro("y", -ang[0], q)) : q
/** Hacia dónde apunta el husillo (de la punta al cabezal), en la máquina. */
const husillo = (cin: Cin, ang: number[]): V3 =>
  cin === "ab_mixed" ? giro("y", ang[1], [0, 0, 1]) : cin === "bc_head" ? giro("z", ang[1], giro("y", ang[0], [0, 0, 1])) : [0, 0, 1]
const deCabezal = (cin: Cin) => cin === "ab_mixed" || cin === "bc_head"
/** De lo que dice un bloque de G-code (sin TCP) a dónde queda la punta sobre la pieza. */
function puntaEnPieza(cin: Cin, cmd: V3, ang: number[], cero: V3, largoPivote: number): V3 {
  let q: V3 = [cmd[0] + cero[0], cmd[1] + cero[1], cmd[2] + cero[2]]
  if (deCabezal(cin)) { const h = husillo(cin, ang); q = [q[0] - h[0] * largoPivote, q[1] - h[1] * largoPivote, q[2] - (h[2] - 1) * largoPivote] }
  return mesaInversa(cin, ang, q)
}
/** Giro máximo de los ejes rotativos que respeta el posprocesador, en grados por minuto. */
const GIRO_MAX = 10800
/**
 * Minutos que debe durar el trabajo: cada tramo entre puntos programados, a su avance (penetración o corte),
 * pero nunca menos de lo que el eje que más gira necesita a su giro máximo.
 */
const minutosReales = (t: { puntos: V3[]; angulos: number[][]; tipos: string[]; avance: number; penetracion: number }) =>
  t.puntos.reduce((s, p, i) => {
    if (i === 0 || t.tipos[i] === "R") return s
    const corte = dist(t.puntos[i - 1], p) / (t.tipos[i] === "P" ? t.penetracion : t.avance)
    const giro = Math.max(0, ...t.angulos[i].map((v, q) => Math.abs(v - t.angulos[i - 1][q]))) / GIRO_MAX
    return s + Math.max(corte, giro)
  }, 0)
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const medio = (a: number[], b: number[]) => a.map((v, i) => (v + b[i]) / 2)
function distASegmento(p: V3, a: V3, b: V3) {
  const ab: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2
  const u = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2))
  return dist(p, [a[0] + ab[0] * u, a[1] + ab[1] * u, a[2] + ab[2] * u])
}

// ---------- Trabajo de prueba: una pasada con la herramienta cambiando de inclinación ----------
const EJES: Record<Cin, string[]> = { xyza: ["A"], ab_mixed: ["A", "B"], ac_table: ["A", "C"], bc_table: ["B", "C"], bc_head: ["B", "C"] }
const PRESET: Record<Cin, string> = { xyza: "r4", ab_mixed: "ab", ac_table: "ac", bc_table: "bc", bc_head: "hh" }
const CINES = Object.keys(EJES) as Cin[]

type Trabajo = { texto: string; cero: V3; largoPivote: number; avance: number; penetracion: number; puntos: V3[]; angulos: number[][]; tipos: string[] }
function trabajo(cin: Cin, ctrl: string, opciones: { tcp?: boolean; inv?: boolean; pivote?: number; rotY?: boolean; letra?: string; espera?: number; radio?: number | false } = {}): Trabajo {
  const correr = motor()
  return correr<Trabajo>(
    `
    const m = JSON.parse(JSON.stringify(MACHINES[e.preset])); m.tcp = !!e.tcp; if (e.pivote !== null) m.pivot = e.pivote; m.rotY = e.rotY; m.rotLetter = e.letra; if (e.radio === false) m.radOn = false; else if (e.radio) m.radMach = e.radio;
    S.machine = m; S.post.ctrl = e.ctrl; S.post.inv = !!e.inv; S.post.dec = 4; S.partName = "prueba"; if (e.espera !== null) S.post.dwell = e.espera;
    S.stock = { type: "box", min: [-60, -40, -20], max: [60, 40, 15] }; S.zero = { top: "tc", rot: "c" };
    const tl = tool(), tcp = useTCP(), N = 60, moves = [], puntos = [], angulos = [], tipos = [];
    let prev = null, antes = null;
    for (let i = 0; i <= N; i++) {
      const u = i / N, w = u * Math.PI;
      const p = [-30 + 60 * u, -12 + 24 * u + 4 * Math.sin(3 * w), 4 + 6 * Math.sin(w)];
      const a = m.kin === "xyza" ? V.norm([0, Math.sin((-35 + 80 * u) * DEG), Math.cos((-35 + 80 * u) * DEG)])
                                 : V.norm([0.15 + 0.45 * Math.sin(w), 0.1 + 0.4 * Math.cos(1.7 * w), 1]);
      const k = kinSolve(m, a, prev); if (!k) throw new Error("sin solución en " + i);
      prev = k.ang;
      const t = i === 0 ? "R" : i === 1 ? "P" : "F";
      const mv = { p, a, ang: k.ang, R: k.R, ha: k.ha, t, kfail: false, len: antes ? V.dist(antes, p) : 0, tid: tl.id };
      mv.pm = linearOut(mv, m, tl, tcp); moves.push(mv); antes = p; puntos.push(p); angulos.push(k.ang); tipos.push(t);
    }
    S.moves = moves; const fd = feedsCalc(tl);
    return { texto: postProcess().text, cero: zeroOff(), largoPivote: m.pivot + tl.stickout + tl.holderLen, avance: fd.feed, penetracion: fd.plunge, puntos, angulos, tipos };
  `,
    { preset: PRESET[cin], ctrl, tcp: opciones.tcp ?? false, inv: opciones.inv ?? false, pivote: opciones.pivote ?? null, rotY: opciones.rotY ?? false, letra: opciones.letra ?? "A", espera: opciones.espera ?? null, radio: opciones.radio ?? null }
  )
}

type Bloque = { g: 0 | 1; pos: V3; ang: number[]; f: number | null; g93: boolean; linea: string }
/** Lee los bloques de movimiento de un programa ISO (palabras modales). */
function leer(texto: string, ejes: string[]): Bloque[] {
  const v: Record<string, number> = { X: NaN, Y: NaN, Z: NaN }
  for (const e of ejes) v[e] = NaN
  let g: 0 | 1 | null = null, g93 = false, f: number | null = null
  const r: Bloque[] = []
  for (const cruda of texto.split("\n")) {
    const linea = cruda.replace(/\(.*?\)/g, "").replace(/;.*$/, "").trim()
    if (!linea || linea === "%" || /^O\d/.test(linea)) continue
    if (/\bG93\b/.test(linea)) { g93 = true; f = null }
    if (/\bG94\b/.test(linea)) g93 = false
    const gm = linea.match(/\bG0?([01])\b/)
    if (gm) g = Number(gm[1]) as 0 | 1
    let movio = false
    for (const m of linea.matchAll(/([XYZABC])(-?\d+\.?\d*)/g)) if (m[1] in v) { v[m[1]] = Number(m[2]); movio = true }
    const fm = linea.match(/\bF(\d+\.?\d*)/)
    if (fm) f = Number(fm[1])
    if (!movio || g === null) continue
    if ([v.X, v.Y, v.Z, ...ejes.map((e) => v[e])].some(Number.isNaN)) continue // aún no se conocen todos los ejes
    r.push({ g, pos: [v.X, v.Y, v.Z], ang: ejes.map((e) => v[e]), f: g === 1 ? f : null, g93, linea })
  }
  return r
}

// ============================ Pruebas ============================

test("cinemática inversa: el eje pedido coincide con una cinemática escrita aparte, y respeta los límites", () => {
  const correr = motor()
  for (const cin of CINES) {
    const r = correr<{ a: V3; ang: number[]; lim: [number, number][] }[]>(
      `
      const m = JSON.parse(JSON.stringify(MACHINES[e.preset])), rnd = mulberry(7), out = []; let prev = null;
      for (let i = 0; i < 600; i++) {
        const a = m.kin === "xyza" ? V.norm([0, rnd() * 2 - 1, rnd() * 2 - 1]) : V.norm([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 1.6 - 0.6]);
        const k = kinSolve(m, a, prev); if (!k) continue; prev = k.ang; out.push({ a, ang: k.ang, lim: m.rot });
      }
      return out;`,
      { preset: PRESET[cin] }
    )
    assert.ok(r.length > 100, `${cin}: casi nada alcanzable (${r.length})`)
    for (const { a, ang, lim } of r) {
      // la herramienta, vista desde la máquina con la mesa girada, debe apuntar igual que el husillo
      const enMaquina = mesa(cin, ang, a), h = husillo(cin, ang)
      assert.ok(dist(enMaquina, h) < 1e-9, `${cin}: eje ${a} con ángulos ${ang} da ${enMaquina}, el husillo apunta a ${h}`)
      ang.forEach((v, q) => assert.ok(v >= lim[q][0] - 1e-6 && v <= lim[q][1] + 1e-6, `${cin}: ángulo ${v} fuera de límite`))
    }
  }
})

test("cinemática: herramienta vertical conserva el giro anterior (no da un salto en la singularidad)", () => {
  const correr = motor()
  for (const cin of ["ac_table", "bc_table", "bc_head"] as Cin[]) {
    const ang = correr<number[]>(`const m = JSON.parse(JSON.stringify(MACHINES[e.preset])); return kinSolve(m, [0, 0, 1], [0, 137]).ang;`, { preset: PRESET[cin] })
    assert.ok(Math.abs(ang[0]) < 1e-9 && Math.abs(ang[1] - 137) < 1e-9, `${cin}: ${ang}`)
  }
})

for (const cin of CINES) {
  test(`G-code sin TCP (${cin}, Mach3): la punta queda donde se programó y no se sale de la recta entre bloques`, () => {
    const t = trabajo(cin, "mach3", { pivote: deCabezal(cin) ? 150 : undefined })
    const ejes = EJES[cin], bloques = leer(t.texto, ejes)
    assert.ok(bloques.length >= t.puntos.length, "faltan bloques")
    const puntas = bloques.map((b) => puntaEnPieza(cin, b.pos, b.ang, t.cero, t.largoPivote))
    // 1) cada punto programado aparece, en orden, en el G-code (tolerancia: redondeo a 4 decimales con brazo de palanca)
    let j = 0
    for (const p of t.puntos) {
      while (j < puntas.length && dist(puntas[j], p) > 0.005) j++
      assert.ok(j < puntas.length, `${cin}: el punto ${p} no aparece en el programa`)
    }
    // 2) entre dos bloques de corte seguidos la máquina mueve cada eje en línea recta: la punta, a medio camino,
    //    no debe separarse de la recta más de la tolerancia del posprocesador (0.01 mm) más el redondeo
    let peor = 0
    for (let i = 1; i < bloques.length; i++) {
      if (bloques[i].g !== 1) continue
      const a = bloques[i - 1], b = bloques[i]
      const mitad = puntaEnPieza(cin, medio(a.pos, b.pos) as V3, medio(a.ang, b.ang), t.cero, t.largoPivote)
      peor = Math.max(peor, distASegmento(mitad, puntas[i - 1], puntas[i]))
    }
    assert.ok(peor <= 0.015, `${cin}: la punta se sale ${peor.toFixed(4)} mm de la recta`)
  })
}

test("G94 con eje rotativo (Mach3): cada bloque dura lo que el corte real", () => {
  for (const cin of CINES) {
    const t = trabajo(cin, "mach3", { pivote: deCabezal(cin) ? 150 : undefined, radio: false })
    const bloques = leer(t.texto, EJES[cin])
    assert.ok(!/G93/.test(t.texto), "Mach3 no debe llevar G93")
    const real = minutosReales(t)
    let programado = 0
    for (let i = 1; i < bloques.length; i++) {
      const a = bloques[i - 1], b = bloques[i]
      if (b.g !== 1 || b.f === null) continue
      const giro = Math.hypot(...b.ang.map((v, q) => v - a.ang[q]))
      const largoControl = giro > 1e-4 ? Math.hypot(dist(a.pos, b.pos), giro) : dist(a.pos, b.pos) // así mide Mach3 el bloque
      programado += largoControl / b.f
    }
    assert.ok(Math.abs(programado - real) / real < 0.02, `${cin}: el programa dura ${programado.toFixed(4)} min y el corte real ${real.toFixed(4)} min`)
  }
})

test("Mach3 con «Use Radius for Feedrate» encendido: cada bloque dura lo mismo que con el ajuste apagado", () => {
  const apagado = trabajo("xyza", "mach3", { radio: false }), a = leer(apagado.texto, ["A"])
  assert.match(apagado.texto, /^\(MACH3: USE RADIUS FOR FEEDRATE APAGADO\)$/m)
  for (const R of [0.001, 19, 40]) {
    const encendido = trabajo("xyza", "mach3", { radio: R }), b = leer(encendido.texto, ["A"])
    assert.match(encendido.texto, new RegExp(`^\\(MACH3: USE RADIUS FOR FEEDRATE ENCENDIDO - ROTATION RADIUS DEL EJE A = ${R} - Z0 EN EL CENTRO DEL GIRO\\)$`, "m"))
    assert.equal(b.length, a.length)
    let revisados = 0, distintos = 0
    for (let i = 1; i < a.length; i++) {
      assert.deepEqual([b[i].pos, b[i].ang], [a[i].pos, a[i].ang], "el recorrido no cambia, sólo la F")
      const giro = a[i].ang[0] - a[i - 1].ang[0], l = dist(a[i - 1].pos, a[i].pos)
      if (a[i].g !== 1 || Math.abs(giro) < 1e-4) continue
      // minutos según cada forma de medir de Mach3: grados tal cual, o mm de arco a su Rotation Radius más la Z
      const radio = Math.max(0.001, R + (a[i - 1].pos[2] + a[i].pos[2]) / 2)
      const tA = Math.hypot(l, giro) / a[i].f!, tE = Math.hypot(l, (radio * giro * Math.PI) / 180) / b[i].f!
      if (Math.min(a[i].f!, b[i].f!) < 60) continue // la F va entera: muy chica, el redondeo pesa
      assert.ok(Math.abs(tE / tA - 1) < 0.02, `R ${R}, bloque ${i}: ${tE} contra ${tA} min`); revisados++
      if (a[i].f !== b[i].f) distintos++
    }
    assert.ok(revisados > 30 && distintos > 30)
  }
})
test("Mach3 con radio, cero en el centro: en un cilindro la F es la velocidad de corte pedida, a cualquier diámetro", () => {
  // con Rotation Radius casi cero Mach3 usa la Z como radio: la F del programa ya es mm/min en la superficie
  for (const r of [9, 15, 28]) {
    const t = motor()<{ texto: string; f: number }>(`S.machine=JSON.parse(JSON.stringify(MACHINES.r4));S.post.ctrl="mach3";S.post.inv=false;S.partName="x";S.frame="rot";S.stock={type:"cyl",r:30,x0:-20,x1:20};S.zero.rot="c";S.machine.rotVel=360000;S.feeds.fz=0.03;
      const tl=tool(),mv=[];let pv=null;for(let i=0;i<=72;i++){const g=i*5*DEG,p=[0,e*Math.sin(g),e*Math.cos(g)],a=[0,Math.sin(g),Math.cos(g)],k=kinSolve(S.machine,a,pv);pv=k.ang;const q={p,a,ang:k.ang,R:k.R,ha:k.ha,t:i?"F":"R",kfail:false,len:i?e*5*DEG:0,tid:tl.id};q.pm=linearOut(q,S.machine,tl,false);mv.push(q);}
      S.moves=mv;return{texto:postProcess().text,f:feedsCalc(tl).feed};`, r)
    const fs = [...t.texto.matchAll(/^(?:G1 )?.*A[\d.]+.* F(\d+)$/gm)].map((m) => Number(m[1]))
    assert.ok(fs.length >= 1 && fs.every((f) => Math.abs(f / t.f - 1) < 0.02), `radio ${r}: F ${[...new Set(fs)].join(", ")} y se pidió ${t.f}`)
  }
})
test("el radio de Mach3 no toca a otros controles ni a 3 ejes, y vacío usa 0.001", () => {
  assert.equal(trabajo("xyza", "linuxcnc", { inv: true, radio: 30 }).texto, trabajo("xyza", "linuxcnc", { inv: true, radio: false }).texto)
  assert.doesNotMatch(trabajo("xyza", "linuxcnc", { inv: true }).texto, /USE RADIUS/)
  const r = motor()<Record<string, number>>(`const p=(kin,ctrl,x,stock)=>{S.machine=Object.assign(JSON.parse(JSON.stringify(MACHINES[kin])),x);S.post.ctrl=ctrl;S.stock=stock;return radioMach3();};const c={type:"cyl",r:19,x0:0,x1:9};
    return {material:p("r4","mach3",{},c),numero:p("r4","mach3",{radMach:12.5},c),apagado:p("r4","mach3",{radOn:false,radMach:12.5},c),tres:p("r3","mach3",{},c),grbl:p("r4","grbl",{},c),dañado:p("r4","mach3",{radMach:"x"},c),sinMaterial:p("r4","mach3",{},null)};`)
  assert.deepEqual(r, { material: 0.001, numero: 12.5, apagado: 0, tres: 0, grbl: 0, dañado: 0.001, sinMaterial: 0.001 })
})

test("G93 (LinuxCNC sin TCP): tiempo inverso correcto y regresa a G94 antes de terminar", () => {
  const cin: Cin = "ac_table"
  const t = trabajo(cin, "linuxcnc", { tcp: false, inv: true })
  const bloques = leer(t.texto, EJES[cin])
  assert.ok(/G93/.test(t.texto), "debe usar G93")
  const lineas = t.texto.trim().split("\n")
  assert.ok(lineas.lastIndexOf("G94") > lineas.findIndex((l) => l.includes("G93")), "no regresa a G94")
  const real = minutosReales(t)
  let programado = 0, con93 = 0
  for (let i = 1; i < bloques.length; i++) {
    const b = bloques[i]
    if (b.g !== 1 || !b.g93) continue
    assert.ok(b.f !== null && b.f > 0, `bloque G93 sin F: ${b.linea}`) // en G93 cada bloque lleva su F
    assert.ok(/F\d/.test(b.linea), `bloque G93 sin F propia: ${b.linea}`)
    programado += 1 / (b.f as number); con93++
  }
  assert.ok(con93 > 20, "casi ningún bloque en G93")
  assert.ok(Math.abs(programado - real) / real < 0.01, `G93: ${programado.toFixed(4)} min contra ${real.toFixed(4)} min reales`)
})

test("con TCP el programa lleva coordenadas de pieza y los códigos de cada control", () => {
  const casos: [string, Cin, RegExp[], RegExp[]][] = [
    ["fanuc", "bc_table", [/^G43\.4 H\d+$/m, /^G49$/m, /^M30$/m], [/TRAORI/]],
    ["haas", "bc_table", [/^G234 H\d+$/m, /^G49$/m], [/G43\.4/]],
    ["siemens", "bc_head", [/^TRAORI$/m, /^TRAFOOF$/m], [/G43/]],
    ["linuxcnc", "ac_table", [/^G43 H\d+$/m, /^M2$/m], [/M30/]],
  ]
  for (const [ctrl, cin, debe, noDebe] of casos) {
    const t = trabajo(cin, ctrl, { tcp: true, inv: true })
    for (const r of debe) assert.match(t.texto, r, `${ctrl}: falta ${r}`)
    for (const r of noDebe) assert.doesNotMatch(t.texto, r, `${ctrl}: sobra ${r}`)
    assert.doesNotMatch(t.texto, /G93/, `${ctrl}: con TCP no se usa tiempo inverso`)
    const bloques = leer(t.texto, EJES[cin])
    let j = 0
    for (const p of t.puntos) {
      const q: V3 = [p[0] - t.cero[0], p[1] - t.cero[1], p[2] - t.cero[2]]
      while (j < bloques.length && dist(bloques[j].pos, q) > 2e-4) j++
      assert.ok(j < bloques.length, `${ctrl}: el punto ${q} no sale tal cual en el programa`)
    }
  }
})

test("Heidenhain con TCP: M128 al entrar y M129 al salir", () => {
  const t = trabajo("bc_table", "heidenhain", { tcp: true })
  assert.match(t.texto, /BEGIN PGM PRUEBA MM/)
  assert.match(t.texto, /\bM128\b/)
  assert.match(t.texto, /\bM129\b/)
  assert.match(t.texto, /END PGM PRUEBA MM/)
})

test("DSP de mano: sin comentarios, sin G43 y sin cambio de herramienta", () => {
  const t = trabajo("xyza", "dsp")
  assert.doesNotMatch(t.texto, /[(;]/)
  assert.doesNotMatch(t.texto, /G43|M6|G54|M8/)
  assert.match(t.texto, /^G21 G90 G17$/m)
})

// Un trabajo que en un tramo casi no avanza pero gira mucho (reorientar la fresa en un punto)
function trabajoConGiroEnSitio(ctrl: string, inv: boolean, rotVel?: number) {
  const correr = motor()
  return correr<{ texto: string; giro: number }>(
    `
    const m = JSON.parse(JSON.stringify(MACHINES.r4)); m.tcp = false; if (e.rotVel) m.rotVel = e.rotVel;
    S.machine = m; S.post.ctrl = e.ctrl; S.post.inv = e.inv; S.post.dec = 4; S.partName = "giro";
    S.stock = { type: "box", min: [-60, -40, -20], max: [60, 40, 15] }; S.zero = { top: "tc", rot: "c" };
    const tl = tool(), moves = []; let prev = null, antes = null;
    const pts = [[0, 0, 30, 0, "R"], [0, 0, 5, 0, "P"], [10, 0, 5, 0, "F"], [10.002, 0, 5, 60, "F"], [20, 0, 5, 60, "F"]];
    for (const [x, y, z, grados, t] of pts) {
      const p = [x, y, z], a = [0, Math.sin(grados * DEG), Math.cos(grados * DEG)], k = kinSolve(m, a, prev); prev = k.ang;
      const mv = { p, a, ang: k.ang, R: k.R, ha: k.ha, t, kfail: false, len: antes ? V.dist(antes, p) : 0, tid: tl.id };
      mv.pm = linearOut(mv, m, tl, false); moves.push(mv); antes = p;
    }
    S.moves = moves;
    return { texto: postProcess().text, giro: 60 };`,
    { ctrl, inv, rotVel: rotVel ?? null }
  )
}
/** Minutos que tardan los bloques en que el eje A gira, según lo que dice el programa. */
function minutosDeGiro(texto: string) {
  const bloques = leer(texto, ["A"])
  let minutos = 0
  for (let i = 1; i < bloques.length; i++) {
    const a = bloques[i - 1], b = bloques[i], dA = Math.abs(b.ang[0] - a.ang[0])
    if (b.g !== 1 || dA < 1e-6 || b.f === null) continue
    minutos += b.g93 ? 1 / b.f : Math.hypot(dist(a.pos, b.pos), dA) / b.f
  }
  return minutos
}

test("un giro casi en el sitio no sale a toda velocidad: se respeta el giro máximo del eje (10 800 °/min)", () => {
  for (const [ctrl, inv] of [["mach3", false], ["linuxcnc", true]] as [string, boolean][]) {
    const t = trabajoConGiroEnSitio(ctrl, inv)
    const bloques = leer(t.texto, ["A"])
    assert.doesNotMatch(t.texto, /F99999/, `${ctrl}: avance desbocado`)
    assert.match(t.texto, /BLOQUES CON EL AVANCE BAJADO/, `${ctrl}: debe avisar en el programa`)
    // tiempo total de los bloques en que A va de 0 a 60 grados
    let minutos = 0
    for (let i = 1; i < bloques.length; i++) {
      const a = bloques[i - 1], b = bloques[i], dA = Math.abs(b.ang[0] - a.ang[0])
      if (b.g !== 1 || dA < 1e-6 || b.f === null) continue
      minutos += b.g93 ? 1 / b.f : Math.hypot(dist(a.pos, b.pos), dA) / b.f
    }
    assert.ok(minutos >= (t.giro / GIRO_MAX) * 0.97, `${ctrl}: 60 grados en ${(minutos * 60).toFixed(3)} s (mínimo ${((t.giro / GIRO_MAX) * 60).toFixed(3)} s)`)
  }
})

test("eje giratorio más rápido capturado por el usuario: el programa lo aprovecha (y lo dice)", () => {
  for (const [ctrl, inv] of [["mach3", false], ["linuxcnc", true]] as [string, boolean][]) {
    const fabrica = minutosDeGiro(trabajoConGiroEnSitio(ctrl, inv).texto)
    const t = trabajoConGiroEnSitio(ctrl, inv, 36000) // un eje que da 100 vueltas por minuto
    const rapido = minutosDeGiro(t.texto)
    assert.match(t.texto, /NO PASAR DE 36000 GRADOS\/MIN/, `${ctrl}: el programa dice con qué tope se armó`)
    assert.ok(rapido >= (60 / 36000) * 0.97, `${ctrl}: no pasa del tope capturado (${(rapido * 60).toFixed(3)} s)`)
    assert.ok(rapido < fabrica * 0.4, `${ctrl}: el giro tarda ${(rapido * 60).toFixed(3)} s contra ${(fabrica * 60).toFixed(3)} s de fábrica`)
  }
})

test("tope de giro: un dato absurdo no desboca ni congela el programa, y sin dato vale el de fábrica", () => {
  const r = motor()<{ sin: number; cero: number; negativo: number; texto: number; enorme: number; chico: number }>(
    `return { sin: giroPedido({}), cero: giroPedido({ rotVel: 0 }), negativo: giroPedido({ rotVel: -5 }), texto: giroPedido({ rotVel: "abc" }), enorme: giroPedido({ rotVel: 1e12 }), chico: giroPedido({ rotVel: 1 }) };`
  )
  assert.equal(r.sin, GIRO_MAX)
  assert.equal(r.cero, GIRO_MAX)
  assert.equal(r.negativo, GIRO_MAX)
  assert.equal(r.texto, GIRO_MAX)
  assert.equal(r.enorme, 720000)
  assert.equal(r.chico, 360)
})

test("tiempos del laboratorio: el giro se cuenta con el mismo tope que usa el programa", () => {
  // Antes la cuenta de tiempos suponía 5 400 °/min y el posprocesador 10 800: el tiempo «de papel» no era el del programa,
  // y a quien capturaba un eje rápido el «tiempo real» se le quedaba topado en 5 400.
  const medir = (va: number | null) => enLab<{ papel: number; real: number; pide: number; tope: number; pedido: number }>(`
    const m = JSON.parse(JSON.stringify(MACHINES.r4)); m.tcp = false; S.machine = m; S.frame = "rot"; S.fixtures = [];
    S.stock = { type: "cyl", r: 30, x0: -50, x1: 50 }; S.zero = { top: "tc", rot: "c" };
    S.din = { ...DIN_DEF(), ${va === null ? "" : `va: ${va}, aa: ${va},`} axy: 5000, az: 5000 };
    const tl = tool(), moves = [];
    // una vuelta completa casi en el sitio, en 36 pasos de 10 grados y a 2 mm del eje: manda el giro, no el avance
    for (let k = 0; k <= 36; k++) { const g = k * 10 * DEG; moves.push({ p: [0, 2 * Math.sin(g), 2 * Math.cos(g)], a: [0, Math.sin(g), Math.cos(g)], t: k ? "F" : "R", st: 0, rough: false, tid: tl.id }); }
    S.feeds.fz = 10; // avance altísimo: que mande el giro, no el corte
    const js = annotateMoves(moves);
    return { papel: js.totalPapel, real: js.total, pide: js.rotPide, tope: js.rotTope, pedido: js.rotPedido };`)
  const fabrica = medir(null)
  assert.equal(fabrica.pedido, GIRO_MAX, "sin capturar nada, el programa pide 10 800 °/min")
  assert.ok(Math.abs(fabrica.papel - 360 / GIRO_MAX) < 360 / GIRO_MAX * 0.02, `una vuelta «de papel» = 360 / 10 800 min (salió ${fabrica.papel})`)
  assert.ok(fabrica.real >= 360 / 4500, "el tiempo real respeta el eje de fábrica (4 500 °/min)")
  assert.ok(fabrica.pide >= 30, "y se avisa que el programa pide más de lo que da ese eje")
  const veloz = medir(36000)
  assert.equal(veloz.pedido, 36000, "con un eje de 100 vueltas por minuto capturado, el programa lo aprovecha")
  assert.ok(Math.abs(veloz.papel - 360 / 36000) < 360 / 36000 * 0.02, `la vuelta «de papel» baja a 360 / 36 000 min (salió ${veloz.papel})`)
  assert.ok(veloz.real < fabrica.real * 0.5, `el tiempo real ya no se queda topado (${veloz.real} contra ${fabrica.real})`)
  assert.equal(veloz.pide, 0, "y ya no hay tramos que pidan más de lo que da el eje")
  const lento = medir(3000)
  assert.equal(lento.pedido, GIRO_MAX, "con un eje lento el programa pide lo de siempre (el control lo frena solo)")
  assert.ok(lento.real >= 360 / 3000, "pero el tiempo real se calcula con el eje lento")
})

// ---------- 4.º eje paralelo a Y ----------
/** Cinemática aparte: la pieza va a lo largo de Y de la máquina y gira sobre Y. De un bloque a la punta sobre la pieza. */
function puntaConRotativoEnY(cmd: V3, grados: number, cero: V3): V3 {
  // el cero, que se midió sobre la pieza (a lo largo de X), visto en la máquina (girado +90° sobre Z)
  const q: V3 = [cmd[0] - cero[1], cmd[1] + cero[0], cmd[2] + cero[2]]
  const sinGiro = girar("y", -grados, q)
  return girar("z", -90, sinGiro) // de la máquina a la pieza
}
const girar = giro

for (const letra of ["A", "B"]) {
  test(`4.º eje paralelo a Y con giro en ${letra} (Mach3): la punta queda donde se programó y no se sale de la recta`, () => {
    const t = trabajo("xyza", "mach3", { rotY: true, letra })
    assert.match(t.texto, new RegExp(`ROTATIVO PARALELO A Y - GIRO EN LETRA ${letra}`))
    if (letra === "A") assert.doesNotMatch(t.texto.replace(/\(.*?\)/g, ""), /B-?\d/, "no debe salir la letra B")
    const bloques = leer(t.texto, [letra])
    const puntas = bloques.map((b) => puntaConRotativoEnY(b.pos, b.ang[0], t.cero))
    let j = 0
    for (const p of t.puntos) {
      while (j < puntas.length && dist(puntas[j], p) > 0.005) j++
      assert.ok(j < puntas.length, `el punto ${p} no aparece en el programa`)
    }
    let peor = 0
    for (let i = 1; i < bloques.length; i++) {
      if (bloques[i].g !== 1) continue
      const a = bloques[i - 1], b = bloques[i]
      const mitad = puntaConRotativoEnY(medio(a.pos, b.pos) as V3, (a.ang[0] + b.ang[0]) / 2, t.cero)
      peor = Math.max(peor, distASegmento(mitad, puntas[i - 1], puntas[i]))
    }
    assert.ok(peor <= 0.015, `la punta se sale ${peor.toFixed(4)} mm de la recta`)
    // la pieza corre a lo largo de Y: el recorrido en Y es el largo de la pasada (60 mm) y X queda corto
    const ys = bloques.filter((b) => b.g === 1).map((b) => b.pos[1])
    assert.ok(Math.max(...ys) - Math.min(...ys) > 55, "el avance largo debe ir en Y")
  })
}

test("sin la opción, el 4.º eje sigue saliendo a lo largo de X (nada cambia)", () => {
  const a = trabajo("xyza", "mach3"), b = trabajo("xyza", "mach3", { rotY: false, letra: "B" })
  assert.equal(a.texto, b.texto)
  assert.doesNotMatch(a.texto, /ROTATIVO PARALELO A Y/)
})

// ---------- Rápidos contra la pieza ----------
const ESTRATEGIAS = new vm.Script(readFileSync(path.join(RAIZ, "public", "cam-lab", "lab-02-estrategias.js"), "utf-8"), { filename: "lab-02-estrategias.js" })

/** Un bloque de 40 × 40 × 10 mm (de Z −10 a 0) como pieza, y un rápido de lado a lado a la altura que se pida. */
function rapidoSobreBloque(preset: string, alturaZ: number, tcp: boolean, gira: boolean) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      const m = JSON.parse(JSON.stringify(MACHINES[e.preset])); m.tcp = e.tcp; S.machine = m; S.post.ctrl = "linuxcnc";
      S.stock = { type: "box", min: [-30, -30, -10], max: [30, 30, 0] }; S.zero = { top: "tc", rot: "c" };
      const pts = []; const paso = 0.5;
      for (let x = -20; x <= 20; x += paso) for (let y = -20; y <= 20; y += paso) { pts.push(x, y, 0, x, y, -10); }
      for (let t = -20; t <= 20; t += paso) for (let z = -10; z <= 0; z += paso) { pts.push(t, -20, z, t, 20, z, -20, t, z, 20, t, z); }
      const nube = new Float32Array(pts); S.cloudF = buildPointGrid(nube, 1.5); S.cloudC = buildPointGrid(nube, 6);
      const tl = tool(), moves = []; let prev = null;
      const eje = (g) => m.kin === "xyz" ? [0, 0, 1] : [Math.sin(g * DEG), 0, Math.cos(g * DEG)];
      const lista = [[[-45, 0, 40], 0, "R"], [[-45, 0, e.z], 0, "R"], [[45, 0, e.z], e.gira ? 25 : 0, "R"], [[45, 0, 40], e.gira ? 25 : 0, "R"]];
      for (const [p, g, t] of lista) { moves.push({ p, a: eje(g), t, st: 0, rough: false, tid: tl.id }); }
      annotateMoves(moves);
      const r = rapidCheck(moves, S.strat);
      return { hits: r.hits, first: r.first, why: r.why };
    })(${JSON.stringify({ preset, z: alturaZ, tcp, gira })}))`,
      ctx
    )
  ) as { hits: number; first: number; why: Record<string, number> }
}

test("un rápido que cruza por dentro de la pieza se detecta; por arriba, libre", () => {
  for (const [preset, tcp, gira] of [["r3", false, false], ["bc", true, true], ["bc", false, false], ["hh", false, false], ["hh", true, true]] as [string, boolean, boolean][]) {
    const dentro = rapidoSobreBloque(preset, -5, tcp, gira)
    assert.equal(dentro.hits, 1, `${preset} tcp=${tcp}: debe chocar al cruzar a Z −5 (${JSON.stringify(dentro)})`)
    assert.equal(dentro.first, 2)
    const arriba = rapidoSobreBloque(preset, 25, tcp, gira)
    assert.equal(arriba.hits, 0, `${preset} tcp=${tcp}: a Z +25 va libre (${JSON.stringify(arriba)})`)
  }
})

test("sin TCP, un rápido que gira no va en línea recta: se revisa por donde de verdad pasa la punta", () => {
  // Mesa BC sin TCP girando 25° durante el rápido: cada eje se mueve por su lado y la punta hace un arco
  // que pasa casi 5 mm POR ENCIMA del bloque. Con TCP el mismo rápido va recto y lo atraviesa.
  assert.equal(rapidoSobreBloque("bc", -5, false, true).hits, 0)
  assert.equal(rapidoSobreBloque("bc", -5, true, true).hits, 1)
})

// ---------- Prueba de sentido de giro ----------
type PruebaGiro = { error?: string; text?: string; name?: string; steps?: { axis: string; angle: number; expect: string; q?: number }[] }
const pruebaGiro = (preset: string, ctrl: string, cambios: Record<string, unknown> = {}) =>
  motor()<PruebaGiro>(`const m = JSON.parse(JSON.stringify(MACHINES[e.preset])); Object.assign(m, e.cambios); return rotTestProgram(m, e.ctrl);`, { preset, ctrl, cambios })

test("prueba de giro: lo que se le dice al dueño coincide con el sentido que usa el motor", () => {
  // Para cada máquina se gira cada eje +30° con las matrices del motor y se mira hacia dónde se va lo de arriba,
  // el frente o el husillo; el texto que ve el dueño debe decir justo eso.
  const correr = motor()
  const mov = (cin: Cin, ang: number[]) => correr<{ arriba: V3; frenteX: V3; husillo: V3 }>(`const k = kinMats(e.cin, e.ang); return { arriba: m3v(k.R, [0, 0, 1]), frenteX: m3v(k.R, [1, 0, 0]), husillo: k.ha };`, { cin, ang })
  const texto = (preset: string, q: number) => pruebaGiro(preset, "mach3").steps![q].expect
  assert.ok(mov("xyza", [30]).arriba[1] < -0.4); assert.match(texto("r4", 0), /ARRIBA.*Y negativo/)
  assert.ok(mov("ab_mixed", [30, 0]).arriba[1] < -0.4); assert.match(texto("ab", 0), /ARRIBA.*Y negativo/)
  assert.ok(mov("ab_mixed", [0, 30]).husillo[0] > 0.4); assert.match(texto("ab", 1), /inclinarse hacia X positivo/)
  assert.ok(mov("ac_table", [30, 0]).arriba[1] < -0.4); assert.match(texto("ac", 0), /ARRIBA.*Y negativo/)
  assert.ok(mov("ac_table", [0, 30]).frenteX[1] > 0.4); assert.match(texto("ac", 1), /en contra de las manecillas/)
  assert.ok(mov("bc_table", [30, 0]).arriba[0] > 0.4); assert.match(texto("bc", 0), /ARRIBA.*X positivo/)
  assert.ok(mov("bc_table", [0, 30]).frenteX[1] > 0.4); assert.match(texto("bc", 1), /en contra de las manecillas/)
  assert.ok(mov("bc_head", [30, 0]).husillo[0] > 0.4); assert.match(texto("hh", 0), /inclinarse hacia X positivo/)
  assert.ok(mov("bc_head", [30, 30]).husillo[1] > 0.2); assert.match(texto("hh", 1), /en contra de las manecillas/)
  // rotativo paralelo a Y: el programa sale girado +90° sobre Z, así que lo de arriba se va a X positivo
  assert.ok(giro("y", 30, [0, 0, 1])[0] > 0.4); assert.match(pruebaGiro("r4", "mach3", { rotY: true }).steps![0].expect, /ARRIBA.*X positivo/)
})

test("prueba de giro: programa seguro (sin husillo, sin Z) y respeta «Invertir», la letra y el control", () => {
  const p = pruebaGiro("r4", "mach3")
  assert.match(p.text!, /SIN FRESA, SIN PIEZA Y CON EL HUSILLO APAGADO/)
  assert.doesNotMatch(p.text!.replace(/\(.*?\)/g, ""), /\bM0?3\b|\bS\d|[XYZ]-?\d/, "no debe encender el husillo ni mover X, Y o Z")
  assert.match(p.text!, /^G1 A30\.000 F600$/m)
  assert.match(p.text!, /^M30$/m)
  assert.doesNotMatch(p.text!, /\bG0?0\b/, "ningún rápido: no se sabe dónde quedó el eje")
  assert.match(pruebaGiro("r4", "mach3", { inv: [true, false] }).text!, /^G1 A-30\.000 F600$/m)
  assert.match(pruebaGiro("r4", "mach3", { rotY: true, rotLetter: "B" }).text!, /^G1 B30\.000 F600$/m)
  // dos ejes, cada uno con su letra
  const cinco = pruebaGiro("bc", "linuxcnc")
  assert.match(cinco.text!, /^G1 B30\.000 F600$/m); assert.match(cinco.text!, /^G1 C30\.000 F600$/m); assert.match(cinco.text!, /^M2$/m)
  // límite corto: mesa AC con A de −30 a 120 va a +30; si sólo llegara a 20, va a 20
  assert.match(pruebaGiro("ac", "linuxcnc", { rot: [[-30, 20], [-1e9, 1e9]] }).text!, /^G1 A20\.000 F600$/m)
  // DSP de mano: sin comentarios ni pausas
  const dsp = pruebaGiro("r4", "dsp")
  assert.doesNotMatch(dsp.text!, /[(;]|M0/)
  assert.match(dsp.text!, /^G1 A30\.000 F600$/m)
  // sin ejes rotativos o con Heidenhain: se explica, no se inventa un programa
  assert.ok(pruebaGiro("r3", "mach3").error)
  assert.ok(pruebaGiro("bc", "heidenhain").error)
})

// ---------- Tallado limpio: velocidad constante y husillo a velocidad antes de entrar ----------
test("Mach3: velocidad constante (G64) y pausa del husillo justo después de encenderlo", () => {
  const t = trabajo("xyza", "mach3").texto, l = t.split("\n")
  assert.ok(l.includes("G64"), "falta G64")
  const i = l.findIndex((x) => /^S\d+ M3$/.test(x))
  assert.ok(i > 0 && /^G4 P3 \(PAUSA/.test(l[i + 1]), `tras el M3 debe ir la pausa: ${l[i + 1]}`)
  assert.ok(l.indexOf("G64") < i, "G64 va antes de arrancar")
  // la pausa va antes del primer movimiento
  assert.ok(i + 1 < l.findIndex((x) => /^G0 /.test(x)))
})
test("la pausa se puede cambiar o quitar, y cada control recibe sólo lo que entiende", () => {
  assert.match(trabajo("xyza", "mach3", { espera: 5.5 }).texto, /^G4 P5\.5 /m)
  assert.doesNotMatch(trabajo("xyza", "mach3", { espera: 0 }).texto, /^G4 /m)
  const linux = trabajo("ac_table", "linuxcnc", { tcp: true }).texto
  assert.match(linux, /^G64 P0\.02$/m); assert.match(linux, /^G4 P3 /m)
  // industriales y mandos de mano: ni G64 ni pausa (esperan solos la velocidad, o no se conoce su sintaxis)
  for (const [cin, ctrl, tcp] of [["bc_table", "fanuc", true], ["bc_table", "haas", true], ["bc_head", "siemens", true], ["xyza", "dsp", false], ["xyza", "ncstudio", false]] as [Cin, string, boolean][]) {
    const x = trabajo(cin, ctrl, { tcp }).texto
    assert.doesNotMatch(x, /^G4\b/m, `${ctrl}: no debe llevar pausa`)
    assert.doesNotMatch(x, /^G64/m, `${ctrl}: no debe llevar G64`)
  }
})

// ---------- Rápidos contra el material en bruto ----------
/** Arma un programa con buildMoves a partir de pasadas dadas (bloque de Z −20 a 0) y lo revisa. */
function programaSobreBloque(pasadas: { pts: V3[] }[], forzarRapidoA?: V3) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      S.machine = JSON.parse(JSON.stringify(MACHINES.r3)); S.frame = "top"; S.fixtures = [];
      S.stock = { type: "box", min: [-50, -50, -20], max: [50, 50, 0] }; S.zero = { top: "tc", rot: "c" };
      const st = { ...S.strat, safe: 8, skip: false, stepover: 1, rso: 3 };
      const res = { passes: e.pasadas.map((p) => ({ pts: p.pts.map((q) => ({ p: q, a: [0, 0, 1], st: 0 })) })) };
      const moves = buildMoves(res, st);
      if (e.forzar) moves.splice(2, 0, { p: e.forzar, a: [0, 0, 1], t: "R", st: 0, rough: false, tid: moves[0].tid });
      annotateMoves(moves);
      const r = rapidStockCheck(moves);
      return { r, moves: moves.map((m) => ({ t: m.t, p: m.p })) };
    })(${JSON.stringify({ pasadas, forzar: forzarRapidoA ?? null })}))`,
      ctx
    )
  ) as { r: { checked: boolean; hits: number; first: number; depth: number }; moves: { t: string; p: V3 }[] }
}
const linea = (y: number, z: number): V3[] => Array.from({ length: 41 }, (_, i) => [-20 + i, y, z] as V3)

test("acabado sin desbaste: el rápido de acercamiento ya no baja dentro del material sin cortar", () => {
  // una pasada a 8 mm de profundidad en un bloque intacto: antes el rápido bajaba hasta 4 mm arriba del primer
  // punto (o sea, 4 mm DENTRO de la madera). Ahora se detiene arriba del material y baja cortando.
  const { r, moves } = programaSobreBloque([{ pts: linea(0, -8) }])
  assert.equal(r.checked, true)
  assert.equal(r.hits, 0, `ningún rápido debe entrar al material: ${JSON.stringify(r)}`)
  const rapidos = moves.filter((m) => m.t === "R")
  assert.ok(Math.min(...rapidos.map((m) => m.p[2])) >= 0.99, "todos los rápidos quedan por encima de la cara del material")
  const baja = moves.find((m) => m.t === "P")!
  assert.deepEqual(baja.p, [-20, 0, -8]) // la bajada al primer punto es cortando, no en rápido
})

test("donde el material ya se quitó, el rápido sí aprovecha y baja más (no se pierde tiempo)", () => {
  // dos pasadas iguales una tras otra: la segunda encuentra el canal ya hecho
  const { r, moves } = programaSobreBloque([{ pts: linea(0, -8) }, { pts: linea(0, -8).reverse() }])
  assert.equal(r.hits, 0)
  const zs = moves.filter((m) => m.t === "R").map((m) => m.p[2])
  assert.ok(Math.min(...zs) < -3, `en el canal ya cortado el rápido debe bajar cerca del fondo (mínimo ${Math.min(...zs)})`)
})

test("la revisión detecta un rápido metido a la fuerza en material sin cortar", () => {
  const { r } = programaSobreBloque([{ pts: linea(0, -8) }], [30, 30, -5])
  assert.equal(r.hits >= 1, true)
  assert.ok(r.depth > 4.5 && r.depth < 5.6, `profundidad ${r.depth}`)
})

// ---------- Rápidos contra el material en bruto: cilindro (4.º eje) ----------
function programaSobreCilindro(vueltas: number, forzarRapidoA?: V3) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      S.machine = JSON.parse(JSON.stringify(MACHINES.r4)); S.frame = "rot"; S.fixtures = [];
      S.stock = { type: "cyl", r: 30, sq: 0, x0: -40, x1: 40 }; S.zero = { top: "tc", rot: "c" };
      const st = { ...S.strat, safe: 8, skip: false, stepover: 1, rso: 3 };
      // un anillo a radio 22 (8 mm de profundidad) dando la vuelta completa en X = 0
      const anillo = () => { const pts = []; for (let g = 0; g <= 360; g += 3) { const t = g * DEG; pts.push({ p: [0, 22 * Math.sin(t), 22 * Math.cos(t)], a: [0, Math.sin(t), Math.cos(t)], st: 0 }); } return { pts }; };
      const moves = buildMoves({ passes: Array.from({ length: e.vueltas }, anillo) }, st);
      if (e.forzar) moves.splice(2, 0, { p: e.forzar, a: V.norm([0, e.forzar[1], e.forzar[2]]), t: "R", st: 0, rough: false, tid: moves[0].tid });
      annotateMoves(moves);
      const r = rapidStockCheck(moves);
      return { r, radios: moves.filter((m) => m.t === "R").map((m) => Math.hypot(m.p[1], m.p[2])) };
    })(${JSON.stringify({ vueltas, forzar: forzarRapidoA ?? null })}))`,
      ctx
    )
  ) as { r: { checked: boolean; hits: number; depth: number }; radios: number[] }
}

test("4.º eje, acabado sin desbaste: el rápido ya no se mete en el cilindro sin cortar", () => {
  const { r, radios } = programaSobreCilindro(1)
  assert.equal(r.checked, true)
  assert.equal(r.hits, 0, JSON.stringify(r))
  assert.ok(Math.min(...radios) >= 30.9, `el rápido más cercano al eje queda fuera del material (radio ${Math.min(...radios).toFixed(2)}, el cilindro mide 30)`)
})
test("4.º eje: en la ranura ya cortada el rápido sí baja, y la revisión detecta un rápido metido a la fuerza", () => {
  const dos = programaSobreCilindro(2)
  assert.equal(dos.r.hits, 0)
  assert.ok(Math.min(...dos.radios) < 27, `en la ranura ya hecha debe bajar (radio mínimo ${Math.min(...dos.radios).toFixed(2)})`)
  const malo = programaSobreCilindro(1, [20, 0, 25]) // punta a radio 25 en una zona intacta: 5 mm adentro
  assert.ok(malo.r.hits >= 1)
  assert.ok(malo.r.depth > 4.5 && malo.r.depth < 5.6, `profundidad ${malo.r.depth}`)
})

// ---------- Choque del cuerpo del husillo ----------
/** Una pared vertical a 30 mm del eje de la fresa, de la altura dada; ¿qué parte de la herramienta la toca? */
function contraPared(alturaPared: number, husilloD: number | null) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      const m = JSON.parse(JSON.stringify(MACHINES.r3)); if (e.d !== null) m.spD = e.d; S.machine = m;
      const pts = []; for (let y = -60; y <= 60; y += 1) for (let z = 0; z <= e.h; z += 1) pts.push(30, y, z);
      const nube = new Float32Array(pts); S.cloudF = buildPointGrid(nube, 1.5); S.cloudC = buildPointGrid(nube, 6);
      const tl = tool();
      return { toca: checker(tl, S.strat)([0, 0, 0], [0, 0, 1], false), inicioHusillo: Math.max(tl.stickout, tl.fluteLen) + tl.holderLen, porta: tl.holderD };
    })(${JSON.stringify({ h: alturaPared, d: husilloD })}))`,
      ctx
    )
  ) as { toca: string | 0; inicioHusillo: number; porta: number }
}

test("el cuerpo del husillo (Ø80 por omisión) se revisa contra una pared alta; si la pared no llega, libre", () => {
  const alta = contraPared(200, null)
  assert.ok(alta.porta / 2 < 26, "el porta de la fresa de prueba no alcanza la pared: lo que pega es el husillo")
  assert.equal(alta.toca, "spindle")
  assert.equal(contraPared(Math.floor(alta.inicioHusillo) - 6, null).toca, 0) // la pared termina abajo del husillo
  assert.equal(contraPared(200, 0).toca, 0) // con diámetro 0 no se revisa
  assert.equal(contraPared(200, 50).toca, 0) // un husillo de Ø50 (radio 25) no llega a la pared a 30 mm
})

// ---------- Fresa inclinada sin desbaste: entrar y salir por su propio eje ----------
function inclinadaSobreBloque(desbaste: boolean) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      S.machine = JSON.parse(JSON.stringify(MACHINES.bc)); S.frame = "top"; S.fixtures = [];
      S.stock = { type: "box", min: [-50, -50, -20], max: [50, 50, 0] }; S.zero = { top: "tc", rot: "c" };
      const st = { ...S.strat, safe: 8, skip: false, stepover: 1, rso: 3, rough: e.desbaste };
      const a = V.norm([Math.sin(30 * DEG), 0, Math.cos(30 * DEG)]); // fresa inclinada 30° hacia +X
      const pts = []; for (let i = 0; i <= 30; i++) pts.push({ p: [-15 + i, 0, -8], a, st: 0 });
      const moves = buildMoves({ passes: [{ pts }] }, st);
      return moves.map((m) => ({ t: m.t, p: m.p }));
    })(${JSON.stringify({ desbaste })}))`,
      ctx
    )
  ) as { t: string; p: V3[] | V3 }[]
}
const dentroDelBloque = (p: V3) => Math.abs(p[0]) < 50 && Math.abs(p[1]) < 50 && p[2] < -0.01 && p[2] > -20

test("5 ejes sin desbaste: ningún rápido lleva la punta por dentro del material en bruto", () => {
  const mv = inclinadaSobreBloque(false) as { t: string; p: V3 }[]
  let rapidos = 0
  for (let i = 1; i < mv.length; i++) {
    if (mv[i].t !== "R") continue
    rapidos++
    for (let q = 0; q <= 20; q++) {
      const u = q / 20, a = mv[i - 1].p, b = mv[i].p
      const p: V3 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
      // se permite el tramo de salida por el canal que abrió la propia fresa (sobre su eje desde el último punto)
      const porSuCanal = Math.abs(p[1]) < 1e-6 && Math.abs((p[0] - 15) - (p[2] + 8) * Math.tan(30 * G)) < 1e-6
      assert.ok(!dentroDelBloque(p) || porSuCanal, `rápido ${i} pasa por dentro del material en ${p.map((v) => v.toFixed(2))}`)
    }
  }
  assert.ok(rapidos >= 3)
  // la entrada al primer punto es cortando y viene de fuera del material, a lo largo del eje de la fresa
  const k = mv.findIndex((m) => m.t === "P"), desde = mv[k - 1].p, hasta = mv[k].p
  assert.deepEqual(hasta, [-15, 0, -8])
  assert.ok(!dentroDelBloque(desde), "la bajada cortando empieza fuera del material")
  const dir: V3 = [desde[0] - hasta[0], desde[1] - hasta[1], desde[2] - hasta[2]], largo = Math.hypot(...dir)
  assert.ok(Math.abs(dir[0] / largo - Math.sin(30 * G)) < 1e-6 && Math.abs(dir[2] / largo - Math.cos(30 * G)) < 1e-6, "entra por el eje de la fresa")
})
test("5 ejes con desbaste: el acercamiento queda como estaba (el desbaste ya quitó el material)", () => {
  const mv = inclinadaSobreBloque(true) as { t: string; p: V3 }[]
  const k = mv.findIndex((m) => m.t === "P")
  assert.equal(mv[k - 1].t, "R")
  assert.ok(dist(mv[k - 1].p, mv[k].p) <= 4.01, "el rápido llega hasta unos milímetros del primer punto")
})

test("4.º/5.º eje sobre cilindro, inclinada y sin desbaste: la bajada cortando empieza fuera del material y por el eje de la fresa", () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  const mv = JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(){
      S.machine = JSON.parse(JSON.stringify(MACHINES.ab)); S.frame = "rot"; S.fixtures = [];
      S.stock = { type: "cyl", r: 30, sq: 0, x0: -40, x1: 40 }; S.zero = { top: "tc", rot: "c" };
      const st = { ...S.strat, safe: 8, skip: false, stepover: 1, rso: 3, rough: false };
      const pts = []; for (let g = 0; g <= 180; g += 3) { const t = g * DEG, rad = [0, Math.sin(t), Math.cos(t)]; pts.push({ p: [0, 22 * rad[1], 22 * rad[2]], a: V.norm([0.5, rad[1], rad[2]]), st: 0 }); }
      return buildMoves({ passes: [{ pts }] }, st).map((m) => ({ t: m.t, p: m.p, a: m.a }));
    })())`,
      ctx
    )
  ) as { t: string; p: V3; a: V3 }[]
  const k = mv.findIndex((m) => m.t === "P"), desde = mv[k - 1].p, hasta = mv[k].p, eje = mv[k].a
  assert.ok(Math.hypot(desde[1], desde[2]) >= 30, `empieza a bajar a radio ${Math.hypot(desde[1], desde[2]).toFixed(1)} (el cilindro mide 30)`)
  const dir: V3 = [desde[0] - hasta[0], desde[1] - hasta[1], desde[2] - hasta[2]], largo = Math.hypot(...dir)
  assert.ok(dist([dir[0] / largo, dir[1] / largo, dir[2] / largo], eje) < 1e-6, "entra por el eje de la fresa")
  // y ningún rápido ANTES de esa bajada lleva la punta dentro del cilindro
  for (let i = 1; i < k; i++) for (let q = 0; q <= 20; q++) {
    const u = q / 20, a = mv[i - 1].p, b = mv[i].p
    assert.ok(Math.hypot(a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u) >= 29.99, `rápido ${i} entra al cilindro`)
  }
})

// ---------- Lo cortado contra la pieza ----------
/** Pieza: bloque de 40 × 40 con su cara de arriba en Z −5, dentro de material de Z −20 a 0. Fresa plana barriendo a la Z dada. */
function compararConPieza(zCorte: number, hasta = 30, zProfundo: number | null = null) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      S.machine = JSON.parse(JSON.stringify(MACHINES.r3)); S.frame = "top"; S.fixtures = [];
      S.stock = { type: "box", min: [-30, -30, -20], max: [30, 30, 0] }; S.zero = { top: "tc", rot: "c" };
      S.M = buildMesh(boxTris([-20, -20, -20], [20, 20, -5]));
      const tl = tool(); tl.type = "flat"; tl.D = 6;
      const moves = [{ p: [-30, -30, 10], a: [0, 0, 1], t: "R", tid: tl.id }];
      let ida = true;
      for (let y = -30; y <= e.hasta; y += 2) {
        const z = e.zProfundo !== null && Math.abs(y) < 1 ? e.zProfundo : e.z; // una pasada, en medio, puede ir más honda
        const a = [ida ? -30 : 30, y, z], b = [ida ? 30 : -30, y, z];
        moves.push({ p: a, a: [0, 0, 1], t: "F", tid: tl.id }, { p: b, a: [0, 0, 1], t: "F", tid: tl.id }); ida = !ida;
      }
      const r = cutCompare(moves), m = r.map; // el mapa no viaja en el JSON: aquí se resume para probarlo
      let igual = 0, sobra = 0, deMas = 0, yDeMas = [1e9, -1e9], altoDeMas = 0, sobraMax = 0;
      for (let j = 0; j < m.gy; j++) for (let i = 0; i < m.gx; i++) {
        const d = m.dev[j * m.gx + i]; if (Number.isNaN(d)) continue;
        if (d === 0) igual++; else if (d > 0) { sobra++; sobraMax = Math.max(sobraMax, d); }
        else { deMas++; const y = m.y0 + j * m.step + m.off; yDeMas = [Math.min(yDeMas[0], y), Math.max(yDeMas[1], y)]; altoDeMas = m.alt[j * m.gx + i]; }
      }
      return Object.assign({}, r, { mapa: { igual, sobra, deMas, yDeMas, altoDeMas, sobraMax, enJson: JSON.stringify(r).includes("dev") } });
    })(${JSON.stringify({ z: zCorte, hasta, zProfundo })}))`,
      ctx
    )
  ) as { checked: boolean; within: number; gougeMax: number; gougePct: number; excessMax: number; excessP95: number; gougeAt: [number, number] | null; mapa: { igual: number; sobra: number; deMas: number; yDeMas: [number, number]; altoDeMas: number; sobraMax: number; enJson: boolean } }
}

test("comparar con la pieza: un programa que deja la cara justo a su altura sale limpio", () => {
  const r = compararConPieza(-5)
  assert.equal(r.checked, true)
  assert.equal(r.gougeMax, 0)
  assert.ok(r.excessMax < 0.05, `sobrante ${r.excessMax}`)
  assert.ok(r.within > 99.9)
})
test("comparar con la pieza: una pasada 2 mm más honda se detecta como «cortó de más», y dice dónde", () => {
  const r = compararConPieza(-5, 30, -7)
  assert.ok(Math.abs(r.gougeMax - 2) < 0.05, `cortó de más ${r.gougeMax}`)
  assert.ok(r.gougePct > 5 && r.gougePct < 30)
  assert.ok(Math.abs(r.gougeAt![1]) < 4, `el peor punto está en la pasada de en medio (Y ${r.gougeAt![1]})`)
})
test("mapa de colores: cada casilla dice si quedó igual, sobra o se cortó de más, y dónde", () => {
  const limpio = compararConPieza(-5).mapa
  assert.ok(limpio.igual > 100 && limpio.sobra === 0 && limpio.deMas === 0, JSON.stringify(limpio))
  assert.equal(limpio.enJson, false, "el mapa no se manda junto con el resumen")
  const hondo = compararConPieza(-5, 30, -7).mapa // la pasada de en medio va 2 mm más honda
  assert.ok(hondo.deMas > 0 && hondo.igual > hondo.deMas)
  assert.ok(hondo.yDeMas[0] > -5 && hondo.yDeMas[1] < 5, `lo rojo queda en la franja de en medio (Y ${hondo.yDeMas})`)
  assert.ok(Math.abs(hondo.altoDeMas + 7) < 0.05, `y se dibuja a la altura cortada (Z ${hondo.altoDeMas})`)
  const mitad = compararConPieza(-5, 0).mapa // sólo barrió la mitad
  assert.ok(mitad.sobra > 50 && mitad.igual > 50 && mitad.deMas === 0)
  assert.ok(Math.abs(mitad.sobraMax - 5) < 0.05)
})
test("comparar con la pieza: si el programa se queda corto o no termina, se ve como sobrante", () => {
  const alto = compararConPieza(-3) // 2 mm arriba de la pieza en todos lados
  assert.equal(alto.gougeMax, 0)
  assert.ok(Math.abs(alto.excessP95 - 2) < 0.05 && Math.abs(alto.excessMax - 2) < 0.05)
  const mitad = compararConPieza(-5, 0) // sólo barrió la mitad: la otra mitad sigue con sus 5 mm de material
  assert.equal(mitad.gougeMax, 0)
  assert.ok(Math.abs(mitad.excessMax - 5) < 0.05)
  assert.ok(mitad.within > 40 && mitad.within < 62, `dentro de tolerancia ${mitad.within}`)
})

// ---------- Lo cortado contra la pieza: 4.º eje (cilindro) ----------
/** Pieza: cilindro de radio 20 dentro de material de radio 30. Fresa plana dando anillos al radio dado. */
function compararCilindro(radio: number, radioEnMedio: number | null = null, hastaX = 34) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(
    vm.runInContext(
      `JSON.stringify((function(e){
      S.machine = JSON.parse(JSON.stringify(MACHINES.r4)); S.frame = "rot"; S.fixtures = [];
      S.stock = { type: "cyl", r: 30, sq: 0, x0: -40, x1: 40 }; S.zero = { top: "tc", rot: "c" };
      S.M = buildMesh(cylTris(-30, 30, 20, 96));
      const tl = tool(); tl.type = "flat"; tl.D = 6;
      const moves = [{ p: [-34, 0, 45], a: [0, 0, 1], t: "R", tid: tl.id }];
      for (let x = -34; x <= e.hastaX; x += 2) {
        const r = e.enMedio !== null && Math.abs(x) < 1 ? e.enMedio : e.radio;
        for (let g = 0; g <= 360; g += 3) { const t = g * DEG; moves.push({ p: [x, r * Math.sin(t), r * Math.cos(t)], a: [0, Math.sin(t), Math.cos(t)], t: "F", tid: tl.id }); }
      }
      return cutCompare(moves);
    })(${JSON.stringify({ radio, enMedio: radioEnMedio, hastaX })}))`,
      ctx
    )
  ) as { checked: boolean; cyl: boolean; within: number; gougeMax: number; excessMax: number; excessP95: number; gougeAt: [number, number] | null }
}

test("4.º eje, comparar con la pieza: limpio, cortó de más y sobrante", () => {
  const limpio = compararCilindro(20)
  assert.equal(limpio.checked, true); assert.equal(limpio.cyl, true)
  assert.equal(limpio.gougeMax, 0)
  assert.ok(limpio.excessP95 < 0.25, `sobrante ${limpio.excessP95}`) // el cilindro de prueba es un polígono de 96 lados
  const hondo = compararCilindro(20, 18) // el anillo de en medio va 2 mm más adentro
  assert.ok(hondo.gougeMax > 1.7 && hondo.gougeMax < 2.05, `cortó de más ${hondo.gougeMax}`)
  assert.ok(Math.abs(hondo.gougeAt![0]) < 4, `el peor punto está en el anillo de en medio (X ${hondo.gougeAt![0]})`)
  const corto = compararCilindro(20, null, 0) // sólo se hizo la mitad del largo: el resto sigue a radio 30
  assert.equal(corto.gougeMax, 0)
  assert.ok(Math.abs(corto.excessMax - 10) < 0.3, `sobrante ${corto.excessMax}`)
})

// ---------- Acabado en espiral (3 ejes) ----------
test("espiral de 3 ejes: una sola pasada continua cubre lo que el patrón circular hace en decenas de círculos", () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  const r = JSON.parse(vm.runInContext(`JSON.stringify((function(){
    const rc = [-50, 50, -30, 30], so = 1, res = 0.5;
    const esp = spiralXY(rc, so, res), cir = circXY(rc, so, res);
    let salto = 0, fuera = 0;
    for (const pl of esp) for (let i = 0; i < pl.length; i++) {
      const [x, y] = pl[i];
      if (x < rc[0] - 1e-6 || x > rc[1] + 1e-6 || y < rc[2] - 1e-6 || y > rc[3] + 1e-6) fuera++;
      if (i) salto = Math.max(salto, Math.hypot(x - pl[i - 1][0], y - pl[i - 1][1]));
    }
    // radio hasta donde llega la primera pasada sin cortarse
    const p0 = esp[0], fin = p0[p0.length - 1];
    // cobertura: ningún punto del área queda a más de un paso lateral de la trayectoria
    const pts = esp.flat(); let hueco = 0;
    for (let y = rc[2]; y <= rc[3]; y += 3) for (let x = rc[0]; x <= rc[1]; x += 3) {
      let d = 1e9; for (const q of pts) { const e = Math.hypot(q[0] - x, q[1] - y); if (e < d) d = e; } hueco = Math.max(hueco, d);
    }
    return { nEsp: esp.length, nCir: cir.length, salto, fuera, rContinuo: Math.hypot(fin[0], fin[1]), inicio: Math.hypot(p0[0][0], p0[0][1]), hueco };
  })())`, ctx)) as { nEsp: number; nCir: number; salto: number; fuera: number; rContinuo: number; inicio: number; hueco: number }
  assert.equal(r.fuera, 0, "ningún punto fuera del área")
  assert.ok(r.inicio < 0.01, "arranca en el centro")
  assert.ok(Math.abs(r.rContinuo - 30) < 1, `la primera pasada llega sin cortarse hasta el borde más cercano (radio ${r.rContinuo})`)
  assert.ok(r.salto <= 0.55, `puntos seguidos a no más del paso pedido (${r.salto})`)
  assert.ok(r.hueco <= 1.01, `sin huecos mayores al paso lateral (${r.hueco})`)
  assert.ok(r.nCir >= 30, `el circular levanta la fresa en cada círculo (${r.nCir} pasadas)`)
})

// ---------- Ir a la línea del programa ----------
test("mapa de líneas: se desempaca y «ir a la línea» cae en el movimiento que escribe esa línea", () => {
  const fuente = readFileSync(path.join(RAIZ, "public", "cam-lab", "lab-05-interfaz.js"), "utf-8")
  const trozo = (nombre: string) => { const i = fuente.indexOf(`function ${nombre}(`); assert.ok(i >= 0, nombre); return fuente.slice(i, fuente.indexOf("\n}", i) + 2) }
  const ctx = vm.createContext({})
  vm.runInContext(`${trozo("unpackLineMap")}\n${trozo("timeOfLine")}`, ctx)
  // 12 líneas de encabezado, 5 movimientos de una línea, uno que ocupa 3 (cambio de modo) y 4 más de una
  const r = JSON.parse(vm.runInContext(`JSON.stringify((function(){
    const lo = unpackLineMap([13, 1, 1, 4, 3, 1, 1, 4], 10);
    S = { gcode: { lineOf: lo, total: 30 }, moves: Array.from({ length: 10 }, (_, i) => ({ cum: i * 2 })) };
    return { lo: Array.from(lo), t13: timeOfLine(13), t1: timeOfLine(1), t18: timeOfLine(18), t19: timeOfLine(19), t20: timeOfLine(20), t99: timeOfLine(99), corto: unpackLineMap([13, 1], 10), nada: unpackLineMap(undefined, 10) };
  })())`, ctx)) as { lo: number[]; t13: number; t1: number; t18: number; t19: number; t20: number; t99: number; corto: unknown; nada: unknown }
  assert.deepEqual(r.lo, [12, 13, 14, 15, 16, 19, 20, 21, 22, 23])
  assert.equal(r.t1, 0, "una línea del encabezado lleva al primer movimiento")
  assert.equal(r.t13, 0, "la línea 13 es el primer movimiento")
  assert.equal(r.t18, 10, "una línea intermedia de un movimiento de varias líneas lleva a ese movimiento")
  assert.equal(r.t19, 10)
  assert.equal(r.t20, 10)
  assert.equal(r.t99, 18, "una línea más allá del final lleva al último movimiento")
  assert.equal(r.corto, null, "un mapa que no cuadra con los movimientos se descarta")
  assert.equal(r.nada, null)
})

// ---------- Material cortado con la fresa inclinada (indexado, 3+2 y 5 ejes) ----------
function enLab<T>(cuerpo: string): T {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  return JSON.parse(vm.runInContext(`JSON.stringify((function(){${cuerpo}})())`, ctx)) as T
}

test("fresa inclinada: con la fresa derecha quita lo mismo que el modelo rápido (bloque y cilindro)", () => {
  // Los dos modelos sólo difieren en la orilla de la fresa (una casilla), donde la pared es vertical:
  // se compara el volumen quitado y el punto más hondo.
  const r = enLab<{ caja: number[]; cil: number[] }>(`
    const medir = (stock, a, b, tl, tope) => {
      const A = stockTracker(stock), B = stockTracker(stock);
      A.cutSeg(a, b, tl); cutTiltedSeg(B, a, [0, 0, 1], b, [0, 0, 1], tl);
      const ha = A.grid().H, hb = B.grid().H; let va = 0, vb = 0, ma = 1e9, mb = 1e9;
      for (let i = 0; i < ha.length; i++) { va += tope(i) - ha[i]; vb += tope(i) - hb[i]; ma = Math.min(ma, ha[i]); mb = Math.min(mb, hb[i]); }
      return [va, vb, ma, mb];
    };
    const bola = { id: "b", type: "ball", D: 6, fluteLen: 30 };
    return {
      caja: medir({ type: "box", min: [-20, -20, -20], max: [20, 20, 0] }, [-10, 0, -4], [10, 3, -6], bola, () => 0),
      cil: medir({ type: "cyl", r: 30, x0: -20, x1: 20 }, [-10, 0, 24], [10, 0, 22], bola, () => 30),
    };`)
  for (const [nombre, [va, vb, ma, mb]] of Object.entries(r)) {
    // el modelo rápido redondea la fresa a casillas y se lleva de más la orilla; el exacto nunca quita más que él
    assert.ok(va > 100 && vb <= va * 1.02 && vb > va * 0.7, `${nombre}: volumen ${va} contra ${vb}`)
    assert.ok(Math.abs(ma - mb) < 0.05, `${nombre}: fondo ${ma} contra ${mb}`)
  }
})

test("fresa inclinada: una bola a 30° deja el fondo donde toca su esfera, y la huella se corre hacia el zanco", () => {
  const r = enLab<{ min: number; xMin: number; intacto: number }>(`
    const B = stockTracker({ type: "box", min: [-20, -20, -20], max: [20, 20, 0] }), G = B.grid();
    const a = [Math.sin(30 * DEG), 0, Math.cos(30 * DEG)], p = [0, 0, -5];
    cutTilted(B, p, a, { id: "b", type: "ball", D: 6, fluteLen: 30 });
    let min = 1e9, xMin = 0;
    for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) { const h = G.H[j * G.nx + i]; if (h < min) { min = h; xMin = G.x0 + (i + 0.5) * G.cell; } }
    return { min, xMin, intacto: G.H[0] };`)
  // centro de la esfera = punta + 3·eje; su punto más bajo queda 3 mm debajo del centro
  const zFondo = -5 + 3 * Math.cos((30 * Math.PI) / 180) - 3
  assert.ok(Math.abs(r.min - zFondo) < 0.06, `fondo ${r.min}, esperado ${zFondo}`)
  assert.ok(Math.abs(r.xMin - 1.5) < 0.5, `el punto más bajo queda bajo el centro de la esfera (x ${r.xMin})`)
  assert.equal(r.intacto, 0, "lejos de la fresa el material no cambia")
})

test("fresa inclinada: si pasa por debajo sin tocar la superficie (socavado) el mapa no inventa un corte", () => {
  const r = enLab<{ tocadas: number }>(`
    const B = stockTracker({ type: "box", min: [-20, -20, -20], max: [20, 20, 0] }), G = B.grid();
    // fresa acostada entrando por un costado, 10 mm debajo de la cara de arriba
    cutTiltedSeg(B, [25, 0, -10], [1, 0, 0], [5, 0, -10], [1, 0, 0], { id: "p", type: "flat", D: 6, fluteLen: 30 });
    let tocadas = 0; for (let i = 0; i < G.H.length; i++) if (G.H[i] < -0.01) tocadas++;
    return { tocadas };`)
  assert.equal(r.tocadas, 0)
})

test("perfil de fresa precalculado: los mismos números que toolH, en todos los tipos de fresa", () => {
  const r = enLab<{ peor: number; casos: number; infinito: boolean; cambia: boolean }>(`
    const fresas = [
      { id: "a", type: "ball", D: 6, fluteLen: 30 }, { id: "b", type: "flat", D: 6.35, fluteLen: 22 },
      { id: "c", type: "bull", D: 8, r: 1.5, fluteLen: 25 }, { id: "d", type: "vbit", D: 12.7, angle: 60, fluteLen: 11 },
      { id: "e", type: "drill", D: 5, angle: 118, fluteLen: 40 }, { id: "f", type: "taperball", D: 6, tipD: 1.5, taper: 5.2, fluteLen: 30 },
      { id: "g", type: "ball", D: 3.175, fluteLen: 1 }, // filo más corto que el radio: manda el tope del filo
    ];
    let peor = 0, casos = 0;
    for (const tl of fresas) { const h = perfilFresa(tl), R = tl.D / 2;
      for (let q = 0; q <= 400; q++) { const d = R * q / 400, a = toolH(tl, d), b = h(d); peor = Math.max(peor, Math.abs(a - b)); casos++; } }
    const tl = fresas[0], h0 = perfilFresa(tl), antes = h0(2);
    const infinito = h0(3.1) === Infinity && toolH(tl, 3.1) === Infinity;
    tl.D = 10; // le cambian el diámetro: el perfil guardado ya no sirve
    const cambia = perfilFresa(tl) !== h0 && perfilFresa(tl)(2) === toolH(tl, 2) && perfilFresa(tl)(2) !== antes;
    return { peor, casos, infinito, cambia };`)
  assert.equal(r.peor, 0, `difieren en ${r.peor}`)
  assert.ok(r.casos > 2000)
  assert.ok(r.infinito, "fuera del radio de la fresa no hay filo")
  assert.ok(r.cambia, "si cambia una medida de la fresa se rehace el perfil")
})

test("cilindro: el material cortado coincide con la geometría real de la fresa, casilla por casilla", () => {
  // Cuenta aparte, sin tablas: cada casilla es un rayo desde el eje; la fresa lo corta hasta donde el rayo entra por su punta,
  // radio·cos(f) = punta + perfil(distancia al centro). (Hasta dic 2026 se comparaba contra «punta + perfil» sin el coseno y
  // con la fresa redondeada a una casilla: daba «cortó de más» falsos en caras planas.) No se comparan las casillas de la mera
  // orilla de la fresa (a menos de 0.03 mm del filo), donde un redondeo decide si entran o no.
  const r = enLab<{ dif: number; donde: string; cortadas: number; comparadas: number; propia: number; pisoNuevo: number; profNueva: number }>(`
    const stock = { type: "cyl", r: 30, x0: -40, x1: 40 };
    const T = stockTracker(stock), G = T.grid(), nx = G.nx, nt = G.nt, cell = G.cell, dT = G.dT;
    const H = new Float32Array(nx * nt).fill(30), dudosa = new Uint8Array(nx * nt);
    const cut = (p, tl) => { const R = tl.D / 2, rt = Math.hypot(p[1], p[2]), th = Math.atan2(p[1], p[2]);
      for (let j = 0; j < nt; j++) { let f = j * dT - th; f = Math.atan2(Math.sin(f), Math.cos(f)); const cf = Math.cos(f), sf = Math.sin(f); if (cf < 0.2) continue;
        for (let i = 0; i < nx; i++) { const x = stock.x0 + (i + 0.5) * cell - p[0]; if (Math.abs(x) > R) continue;
          // por bisección: g < 0 = el punto del rayo todavía queda abajo de la fresa
          const g = ro => ro * cf - rt - toolH(tl, Math.min(R, Math.hypot(x, ro * sf)));
          let lo = rt / cf, hi = Math.abs(sf) < 1e-9 ? lo + 60 : Math.sqrt(Math.max(0, R * R - x * x)) / Math.abs(sf); const c = j * nx + i;
          const orilla = Math.abs(Math.abs(x) - R) < 0.03 || Math.abs(cf - 0.2) < 0.01;
          if (hi < lo || g(hi) < 0) { if (orilla || Math.abs(hi - lo) < 0.05 || Math.abs(g(hi)) < 0.05) dudosa[c] = 1; continue; } // el rayo no entra a la fresa
          for (let q = 0; q < 60; q++) { const m = (lo + hi) / 2; if (g(m) < 0) lo = m; else hi = m; }
          if (orilla || Math.abs(Math.hypot(x, hi * sf) - R) < 0.03) { dudosa[c] = 1; continue; }
          if (hi < H[c]) H[c] = hi; } } };
    const paso = Math.max(cell * 0.7, 0.2);
    // entre dos puntos, como lo mueve la máquina: X, giro y altura en línea recta (la punta va en arco, no por la cuerda)
    const cutSeg = (a, b, tl) => { const n = Math.max(1, Math.ceil(V.dist(a, b) / paso)), ra = Math.hypot(a[1], a[2]), rb = Math.hypot(b[1], b[2]), ta = Math.atan2(a[1], a[2]), dt = Math.atan2(Math.sin(Math.atan2(b[1], b[2]) - ta), Math.cos(Math.atan2(b[1], b[2]) - ta));
      for (let q = 1; q <= n; q++) { const u = q / n, r = ra + (rb - ra) * u, th = ta + dt * u; cut([a[0] + (b[0] - a[0]) * u, r * Math.sin(th), r * Math.cos(th)], tl); } };
    const fresas = [{ id: "a", type: "ball", D: 6, fluteLen: 30 }, { id: "b", type: "flat", D: 6, fluteLen: 22 }, { id: "c", type: "bull", D: 8, r: 1.5, fluteLen: 25 },
      { id: "d", type: "vbit", D: 12.7, angle: 60, fluteLen: 11 }, { id: "f", type: "taperball", D: 6, tipD: 1.5, taper: 5.2, fluteLen: 30 }];
    let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const punto = () => { const th = rnd() * 2 * Math.PI, r = 8 + rnd() * 23, x = -44 + rnd() * 88; return [x, r * Math.sin(th), r * Math.cos(th)]; };
    // en material nuevo: la punta puede bajar justo hasta la superficie, y metida 5 mm, se mete 5 mm
    let pisoNuevo = 0, profNueva = 0;
    // (sólo plana, bola y toroidal: con una fresa en punta la casilla más cercana queda a 0.2 mm del centro y la punta fina cabe entre dos casillas)
    for (const tl of fresas.slice(0, 3)) { pisoNuevo = Math.max(pisoNuevo, Math.abs(T.floor([0, 0, 40], tl) - 30)); profNueva = Math.max(profNueva, Math.abs(T.depth([0, 25 * Math.sin(1), 25 * Math.cos(1)], tl) - 5)); }
    let propia = 0;
    for (let k = 0; k < 120; k++) { const tl = fresas[k % fresas.length], a = punto(), b = [a[0] + (rnd() - 0.5) * 6, a[1] + (rnd() - 0.5) * 3, a[2] + (rnd() - 0.5) * 3];
      cutSeg(a, b, tl); T.cutSeg(a, b, tl);
      propia = Math.max(propia, T.depth(b, tl), T.floor(b, tl) - Math.hypot(b[1], b[2])); } // donde acaba de cortar ya no hay material, y ahí mismo cabe
    let dif = 0, cortadas = 0, comparadas = 0, donde = ""; for (let i = 0; i < H.length; i++) { if (H[i] < 29.99) cortadas++; if (dudosa[i]) continue; comparadas++; const d = Math.abs(H[i] - G.H[i]); if (d > dif) { dif = d; donde = [i % nx, (i / nx) | 0, H[i], G.H[i]].join(" "); } }
    return { dif, donde, cortadas, comparadas, propia, pisoNuevo, profNueva };`)
  assert.ok(r.cortadas > 2000 && r.comparadas > 20000, `la prueba sí cortó material (${r.cortadas} casillas cortadas, ${r.comparadas} comparadas)`)
  assert.ok(r.dif < 0.04, `el material quedó distinto en ${r.dif} mm (casilla, ángulo, esperado, obtenido: ${r.donde})`)
  assert.ok(r.pisoNuevo < 0.02 && r.profNueva < 0.02, `material nuevo: piso ${r.pisoNuevo}, profundidad ${r.profNueva}`)
  assert.ok(r.propia < 0.06, `la fresa no aparece metida en su propio corte (${r.propia} mm)`)
})

test("cilindro: una fresa junto al eje de giro no borra el material de los otros ángulos", () => {
  const r = enLab<{ enfrente: number; costado: number; opuesto: number; inclinados: number }>(`
    S.stock = { type: "cyl", r: 20, x0: -10, x1: 10 };
    const tl = tool(); tl.type = "ball"; tl.D = 6;
    const B = stockTracker(S.stock), G = B.grid();
    // la fresa baja derecho por arriba (0°) hasta quedar a 2 mm del eje: más cerca que su propio radio
    const moves = [{ p: [0, 0, 30], a: [0, 0, 1], t: "R", tid: tl.id }, { p: [0, 0, 22], a: [0, 0, 1], t: "F", tid: tl.id }, { p: [0, 0, 2], a: [0, 0, 1], t: "F", tid: tl.id }];
    const inclinados = cutReplay(B, moves, 1, moves.length);
    const en = (grados) => G.H[(Math.round(grados * DEG / G.dT) % G.nt) * G.nx + Math.floor((0 - G.x0) / G.cell)];
    return { enfrente: en(0), costado: en(90), opuesto: en(180), inclinados };`)
  assert.ok(r.enfrente < 2.1, `donde entra la fresa sí corta hasta la punta (${r.enfrente})`)
  assert.equal(r.costado, 20, "a 90° el material de afuera sigue ahí")
  assert.equal(r.opuesto, 20, "del lado opuesto también")
  assert.ok(r.inclinados >= 1, "cerca del eje se usa el modelo con la forma verdadera de la fresa")
})

test("comparar con la pieza: también revisa programas con la fresa inclinada (3+2)", () => {
  const r = enLab<{ checked: boolean; tilted: number; gougeMax: number; excessP95: number; hondo: number }>(`
    S.machine = JSON.parse(JSON.stringify(MACHINES.r3)); S.frame = "top"; S.fixtures = [];
    S.stock = { type: "box", min: [-30, -30, -20], max: [30, 30, 0] }; S.zero = { top: "tc", rot: "c" };
    S.M = buildMesh(boxTris([-20, -20, -20], [20, 20, -5]));
    const tl = tool(); tl.type = "ball"; tl.D = 6;
    const a = [Math.sin(20 * DEG), 0, Math.cos(20 * DEG)];
    // bola inclinada 20° tocando el plano Z −5: la punta va donde el fondo de la esfera queda en −5
    const punta = (x, y, z) => [x - 3 * a[0], y, z + 3 - 3 * a[2]];
    const pasada = (z) => { const m = [{ p: [-40, -32, 20], a, t: "R", tid: tl.id }]; let ida = true;
      for (let y = -32; y <= 32; y += 0.5) { m.push({ p: punta(ida ? -34 : 34, y, z), a, t: "F", tid: tl.id }, { p: punta(ida ? 34 : -34, y, z), a, t: "F", tid: tl.id }); ida = !ida; }
      return m; };
    const bien = cutCompare(pasada(-5)), mal = cutCompare(pasada(-6.5));
    return { checked: bien.checked, tilted: bien.tilted, gougeMax: bien.gougeMax, excessP95: bien.excessP95, hondo: mal.gougeMax };`)
  assert.equal(r.checked, true)
  assert.ok(r.tilted > 100)
  assert.equal(r.gougeMax, 0, "a la altura correcta no corta de más")
  assert.ok(r.excessP95 < 0.15, `ni deja sobrante de más (${r.excessP95})`)
  assert.ok(Math.abs(r.hondo - 1.5) < 0.1, `1.5 mm más hondo se reporta como 1.5 mm cortados de más (${r.hondo})`)
})

// ---------- Repaso de restos con una fresa más chica (3 ejes) ----------
test("repaso de restos: la fresa chica entra sólo a la ranura donde la grande no cupo y la deja limpia", async () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  // pieza: una base con dos bloques encima separados por una ranura de 3 mm de ancho y 6 de hondo; acabado con bola de 6, repaso con plana de 2
  const r = JSON.parse(await vm.runInContext(`(async function(){
  globalThis.progressYield = async()=>{};
  S.machine = JSON.parse(JSON.stringify(MACHINES.r3)); S.frame = "top"; S.fixtures = [];
  S.stock = { type: "box", min: [-22, -12, -10], max: [22, 12, 0] }; S.zero = { top: "tc", rot: "c" };
  const tris = [[[-20,-10,-10],[20,10,-8]],[[-20,-10,-8],[-1.5,10,-2]],[[1.5,-10,-8],[20,10,-2]]].flatMap(b => Array.from(boxTris(b[0], b[1])));
  S.M = buildMesh(tris);
  { const sp = surfacePoints(S.M); S.cloudSpacing = sp.spacing; S.cloudF = buildPointGrid(sp.pts, Math.max(sp.spacing * 3, 1.2)); S.cloudC = buildPointGrid(sp.pts, Math.max(6, S.M.diag / 18)); S.cloudN = sp.pts.length / 3 | 0; }
  const tl = tool(); tl.type = "ball"; tl.D = 6;
  const dt = JSON.parse(JSON.stringify(tl)); dt.id = 9901; dt.num = 9; dt.type = "flat"; dt.D = 2; S.tools.push(dt);
  const st = { ...S.strat, kind: "top3", pat3: "par", ang: 0, stepover: 0.6, step: 0.5, allow: 0, rough: false, cutdir: "zig", area: { on: false } };
  const rf = await genTop3(tl, st, { keepLeft: true });
  const dso = 0.25;
  const rd = await genTop3(dt, { ...st, stepover: dso, step: 0.25 }, { rest: { left: rf.left, thr: 0.1, dd: 1 } });
  rd.passes.forEach(p => { p.tid = dt.id; p.lk = rd.linkOK; });
  let xmin=1e9,xmax=-1e9,zmin=1e9,n=0; for (const p of rd.passes) for (const q of p.pts) { xmin=Math.min(xmin,q.p[0]); xmax=Math.max(xmax,q.p[0]); if (Math.abs(q.p[1]) < 10.99) zmin=Math.min(zmin,q.p[2]); n++; } // el fondo se mide dentro de la pieza: por fuera, rozando la orilla, sí puede bajar más
  const m1 = buildMoves({ ...rf }, st), m2 = buildMoves({ ...rf, passes: rf.passes.concat(rd.passes) }, st);
  const c1 = cutCompare(m1), c2 = cutCompare(m2);
  return JSON.stringify({ fin: rf.passes.length, det: rd.passes.length, rest: { cells: rd.rest.cells, pct: rd.rest.pct, maxLeft: rd.rest.maxLeft, levels: rd.rest.levels }, xmin, xmax, zmin, n,
    antes: { g: c1.gougeMax, max: c1.excessMax, p95: c1.excessP95, within: c1.within }, despues: { g: c2.gougeMax, max: c2.excessMax, p95: c2.excessP95, within: c2.within }, rs: rapidStockCheck(m2), cambios: m2.filter((x,i)=>i&&x.tid!==m2[i-1].tid).length });
})()`, ctx)) as {
    fin: number; det: number; rest: { cells: number; pct: number; maxLeft: number; levels: number }; xmin: number; xmax: number; zmin: number
    antes: { g: number; max: number; within: number }; despues: { g: number; max: number; within: number }; rs: { hits: number }; cambios: number
  }
  assert.ok(r.rest.cells > 0 && r.rest.pct < 15, `el resto es sólo la ranura (${r.rest.pct} % del área)`)
  assert.ok(Math.abs(r.rest.maxLeft - 5.8) < 0.3, `la bola de 6 deja casi toda la ranura (${r.rest.maxLeft} mm)`)
  assert.equal(r.rest.levels, 6, "baja de 1 en 1 mm (medio diámetro de la fresa de 2)")
  assert.ok(r.xmin > -3 && r.xmax < 3, `el repaso no sale de la zona de la ranura (X ${r.xmin} a ${r.xmax})`)
  assert.ok(Math.abs(r.zmin + 8) < 0.01, "llega al fondo de la ranura")
  assert.ok(r.antes.max > 5 && r.antes.g === 0)
  assert.ok(r.despues.max < 0.15, `después del repaso no queda material (${r.despues.max} mm)`)
  assert.equal(r.despues.g, 0, "y no corta de más")
  assert.equal(r.despues.within, 100)
  assert.equal(r.rs.hits, 0, "ningún rápido entra al material")
  assert.equal(r.cambios, 1, "un solo cambio de fresa")
})

// ---------- Acabado por niveles de Z (3 ejes) ----------
test("Z constante: rodea las paredes nivel por nivel, termina los planos y no corta de más", async () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  type M = { pasadas: number; niveles: number[]; cerradas: number; enPared: number; g: number; p95: number; max: number; within: number; rs: number }
  const r = JSON.parse(await vm.runInContext(`(async function(){
  globalThis.progressYield = async()=>{};
  S.machine = JSON.parse(JSON.stringify(MACHINES.r3)); S.frame = "top"; S.fixtures = [];
  S.stock = { type: "box", min: [-25, -20, -12], max: [25, 20, 0] }; S.zero = { top: "tc", rot: "c" };
  // un bloque de paredes paradas (30 x 20, 8 de alto) sobre una base
  S.M = buildMesh([[[-25,-20,-12],[25,20,-10]],[[-15,-10,-10],[15,10,-2]]].flatMap(b => Array.from(boxTris(b[0], b[1]))));
  { const sp = surfacePoints(S.M); S.cloudSpacing = sp.spacing; S.cloudF = buildPointGrid(sp.pts, Math.max(sp.spacing * 3, 1.2)); S.cloudC = buildPointGrid(sp.pts, Math.max(6, S.M.diag / 18)); S.cloudN = sp.pts.length / 3 | 0; }
  const tl = tool(); tl.type = "flat"; tl.D = 6;
  const base = { ...S.strat, kind: "top3", ang: 0, stepover: 1, step: 0.5, allow: 0, rough: false, cutdir: "zig", area: { on: false } };
  const medir = async (pat3) => { const st = { ...base, pat3 }; const r = await genTop3(tl, st); const m = buildMoves(r, st); const c = cutCompare(m);
    // pasadas a una sola altura que rodean el bloque (cerradas)
    const niveles = new Set(); let cerradas = 0, enPared = 0;
    for (const p of r.passes) { const z0 = p.pts[0].p[2]; const plana = p.pts.every(q => Math.abs(q.p[2] - z0) < 1e-6); const a = p.pts[0].p, b = p.pts[p.pts.length - 1].p;
      const rodea = plana && z0 > -9.9 && z0 < -2.1 && p.pts.length > 4;
      if (rodea) { niveles.add(Math.round(z0 * 100) / 100); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01) cerradas++; }
      // puntos de acabado a media altura de la pared (ni arriba ni en la base)
      for (const q of p.pts) if (q.p[2] > -9.5 && q.p[2] < -2.5) enPared++; }
    return { pasadas: r.passes.length, niveles: [...niveles].sort((x, y) => y - x), cerradas, enPared, g: c.gougeMax, p95: c.excessP95, max: c.excessMax, within: c.within, rs: rapidStockCheck(m).hits }; };
  return JSON.stringify({ zc: await medir("zc"), par: await medir("par") });})()`, ctx)) as { zc: M; par: M }
  assert.deepEqual(r.zc.niveles, [-2.5, -3.5, -4.5, -5.5, -6.5, -7.5, -8.5, -9.5], "un nivel cada «paso lateral» (1 mm) a lo alto de la pared")
  assert.equal(r.zc.cerradas, 8, "cada nivel da la vuelta completa al bloque")
  assert.equal(r.par.niveles.length, 0, "las pasadas rectas no rodean la pared")
  assert.equal(r.zc.g, 0, "no corta de más")
  assert.equal(r.zc.rs, 0, "ningún rápido entra al material")
  assert.ok(r.zc.within >= r.par.within - 0.01, `termina los planos igual que las pasadas rectas (${r.zc.within} % contra ${r.par.within} %)`)
  assert.ok(r.zc.max <= 0.5 + 1e-6)
})

test("curvas de nivel: un cono da un círculo cerrado del radio correcto", () => {
  const r = enLab<{ n: number; cerrada: boolean; rMin: number; rMax: number; vacio: number }>(`
    const nx = 81, ny = 81, res = 0.5, T = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) T[j * nx + i] = 10 - Math.hypot((i - 40) * res, (j - 40) * res); // cono: altura 10 en el centro
    const c = contourXY(T, nx, ny, res, -20, -20, 4), pl = c[0]; // a la altura 4 el radio es 6
    let rMin = 1e9, rMax = 0; for (const [x, y] of pl) { const d = Math.hypot(x, y); rMin = Math.min(rMin, d); rMax = Math.max(rMax, d); }
    return { n: c.length, cerrada: Math.hypot(pl[0][0] - pl[pl.length - 1][0], pl[0][1] - pl[pl.length - 1][1]) < 1e-9, rMin, rMax, vacio: contourXY(T, nx, ny, res, -20, -20, 11).length };`)
  assert.equal(r.n, 1)
  assert.equal(r.cerrada, true)
  assert.ok(Math.abs(r.rMin - 6) < 0.06 && Math.abs(r.rMax - 6) < 0.06, `radio entre ${r.rMin} y ${r.rMax}`)
  assert.equal(r.vacio, 0, "arriba de la pieza no hay curva")
})

// ---------- Portaherramienta contra el material sin cortar ----------
test("porta contra material: una ranura honda con la fresa poco salida choca; con más voladizo o abriendo antes, no", () => {
  const r = enLab<Record<string, { checked: boolean; hits: number; depth: number; why: Record<string, number> }>>(`
    S.machine = JSON.parse(JSON.stringify(MACHINES.r3)); S.frame = "top";
    S.stock = { type: "box", min: [-40, -40, -30], max: [40, 40, 0] };
    const tl = tool(); tl.type = "flat"; tl.D = 6; tl.fluteLen = 10; tl.shankD = 6; tl.holderD = 30; tl.holderLen = 40;
    const ranura = (z) => [{ p: [-30, 0, 10], a: [0, 0, 1], t: "R", tid: tl.id }, { p: [-30, 0, z], a: [0, 0, 1], t: "P", tid: tl.id }, { p: [30, 0, z], a: [0, 0, 1], t: "F", tid: tl.id }];
    // abrir primero un canal de 56 mm de ancho hasta 12 mm de hondo (ahí el porta todavía libra) y luego la ranura de 20 por el centro
    const abierto = (z) => { const m = [{ p: [-30, -25, 10], a: [0, 0, 1], t: "R", tid: tl.id }]; for (let zz = -4; zz >= z; zz -= 4) for (let y = -25; y <= 25; y += 4) m.push({ p: [-45, y, zz], a: [0, 0, 1], t: "F", tid: tl.id }, { p: [45, y, zz], a: [0, 0, 1], t: "F", tid: tl.id }, { p: [45, y, 5], a: [0, 0, 1], t: "F", tid: tl.id }, { p: [-45, y + 4, 5], a: [0, 0, 1], t: "F", tid: tl.id }); return m.concat(ranura(-20).slice(1)); };
    const medir = (stick, moves) => { tl.stickout = stick; const h = holderStockCheck(moves); return { checked: h.checked, hits: h.hits, depth: h.depth, why: h.why }; };
    return { corto: medir(12, ranura(-20)), largo: medir(25, ranura(-20)), somero: medir(12, ranura(-10)), abierto: medir(12, abierto(-12)) };`)
  assert.equal(r.corto.checked, true)
  assert.ok(r.corto.hits >= 1 && r.corto.why.holder >= 1, "ranura de 20 mm con la fresa salida 12: el porta choca")
  assert.ok(Math.abs(r.corto.depth - 8) < 0.2, `se mete 8 mm (${r.corto.depth})`)
  assert.equal(r.largo.hits, 0, "con 25 mm de voladizo el porta pasa por arriba del material")
  assert.equal(r.somero.hits, 0, "una ranura de 10 mm no llega al porta")
  assert.equal(r.abierto.hits, 0, "si antes se abrió un canal ancho, el porta ya tiene lugar")
})

test("porta contra material: también en 4.º eje (fresa hacia el eje de giro)", () => {
  const r = enLab<Record<string, { checked: boolean; hits: number; depth: number }>>(`
    S.machine = JSON.parse(JSON.stringify(MACHINES.r4)); S.frame = "rot";
    S.stock = { type: "cyl", r: 30, x0: -40, x1: 40 };
    const tl = tool(); tl.type = "flat"; tl.D = 6; tl.fluteLen = 10; tl.shankD = 6; tl.holderD = 30; tl.holderLen = 40;
    const ranura = (radio) => [{ p: [-30, 0, 40], a: [0, 0, 1], t: "R", tid: tl.id }, { p: [-30, 0, radio], a: [0, 0, 1], t: "P", tid: tl.id }, { p: [30, 0, radio], a: [0, 0, 1], t: "F", tid: tl.id }];
    const medir = (stick, moves) => { tl.stickout = stick; const h = holderStockCheck(moves); return { checked: h.checked, hits: h.hits, depth: h.depth }; };
    return { corto: medir(12, ranura(14)), largo: medir(25, ranura(14)) };`)
  assert.equal(r.corto.checked, true)
  assert.ok(r.corto.hits >= 1, "ranura de 16 mm de hondo con 12 de voladizo: choca")
  assert.ok(r.corto.depth > 2.5 && r.corto.depth < 4.2, `se mete cerca de 4 mm, menos lo que curva el cilindro (${r.corto.depth})`)
  assert.equal(r.largo.hits, 0)
})

// ---------- ¿Cabe el material en la máquina? ----------
test("espacio de la máquina: avisa si el material no pasa bajo el puente o pega con la mesa al girar", () => {
  type C = { checked: boolean; problems: { k: string; need: number; have: number }[] }
  const r = enLab<Record<string, C>>(`
    const caja = { type: "box", min: [0, 0, -60], max: [100, 100, 0] }, barra = { type: "cyl", r: 40, x0: 0, x1: 300 }, cuadrada = { type: "cyl", r: 50, sq: 30, x0: 0, x1: 300 };
    const m3 = (o) => ({ kin: "xyz", ...o }), m4 = (o) => ({ kin: "xyza", ...o });
    return {
      sinMedidas: clearanceCheck(m3({}), caja, "top"),
      cabe: clearanceCheck(m3({ gantryZ: 120 }), caja, "top"),
      noPasa: clearanceCheck(m3({ gantryZ: 61 }), caja, "top"),
      rotSinAltura: clearanceCheck(m4({ gantryZ: 200 }), barra, "rot"),
      rotCabe: clearanceCheck(m4({ gantryZ: 200, axisH: 90 }), barra, "rot"),
      pegaMesa: clearanceCheck(m4({ axisH: 41 }), barra, "rot"),
      pegaPuente: clearanceCheck(m4({ gantryZ: 130, axisH: 90 }), barra, "rot"),
      cuadradaLibre: clearanceCheck(m4({ axisH: 45 }), cuadrada, "rot"),
      cuadradaPega: clearanceCheck(m4({ axisH: 43 }), cuadrada, "rot"),
      mesaBasculante: clearanceCheck({ kin: "ac_table", gantryZ: 10, axisH: 10 }, barra, "rot"),
    };`)
  assert.equal(r.sinMedidas.checked, false, "sin medidas capturadas no se revisa ni se avisa")
  assert.deepEqual(r.cabe, { checked: true, problems: [] })
  assert.deepEqual(r.noPasa.problems.map((p) => p.k), ["gantry"], "60 de alto con 61 de claro: falta la holgura de 2 mm")
  assert.equal(r.rotSinAltura.checked, false, "en rotativo hace falta la altura del centro")
  assert.equal(r.rotCabe.problems.length, 0)
  assert.deepEqual(r.pegaMesa.problems.map((p) => p.k), ["table"], "radio 40 con el centro a 41")
  assert.deepEqual(r.pegaPuente.problems.map((p) => [p.k, p.need]), [["gantry", 130]], "90 + 40 = 130 no pasa bajo 130")
  assert.equal(r.cuadradaLibre.problems.length, 0, "barra cuadrada de 60: barre 42.4 mm de radio, con 45 libra")
  assert.equal(r.cuadradaPega.problems[0].k, "table", "pero con 43 ya no (cuenta la diagonal, no el lado)")
  assert.equal(r.mesaBasculante.checked, false)
})

// ---------- Repaso de restos en 4.º eje ----------
test("repaso de restos en 4.º eje: la fresa chica limpia el canal que la grande no alcanzó, y sólo ahí", async () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  const r = JSON.parse(await vm.runInContext(`(async function(){
  globalThis.progressYield = async()=>{};
  S.machine = JSON.parse(JSON.stringify(MACHINES.r4)); S.frame = "rot"; S.fixtures = [];
  // barra cuadrada de 20 con un canal de 3 mm de ancho y 4 de hondo todo alrededor
  S.M = buildMesh([[[-20,-6,-6],[20,6,6]],[[-20,-10,-10],[-1.5,10,10]],[[1.5,-10,-10],[20,10,10]]].flatMap(b => Array.from(boxTris(b[0], b[1]))));
  S.stock = { type: "cyl", r: 15, x0: -20, x1: 20, rPart: Math.hypot(10, 10) }; S.zero = { top: "tc", rot: "c" };
  { const sp = surfacePoints(S.M); S.cloudSpacing = sp.spacing; S.cloudF = buildPointGrid(sp.pts, Math.max(sp.spacing * 3, 1.2)); S.cloudC = buildPointGrid(sp.pts, Math.max(6, S.M.diag / 18)); S.cloudN = sp.pts.length / 3 | 0; }
  const tl = tool(); tl.type = "ball"; tl.D = 6;
  const dt = JSON.parse(JSON.stringify(tl)); dt.id = 9901; dt.num = 9; dt.type = "flat"; dt.D = 2; S.tools.push(dt);
  const st = { ...S.strat, kind: "rot4", pattern: "spiral", stepover: 0.8, step: 0.5, allow: 0, rough: false, cutdir: "zig", area: { on: false } };
  const rf = await genRot4(tl, st, { keepLeft: true });
  const rd = await genRot4(dt, { ...st, stepover: 0.3, step: 0.3 }, { rest: { left: rf.left, thr: 0.1, dd: 1 } });
  rd.passes.forEach(p => { p.tid = dt.id; });
  let xmin = 1e9, xmax = -1e9, rmin = 1e9, n = 0; for (const p of rd.passes) for (const q of p.pts) { xmin = Math.min(xmin, q.p[0]); xmax = Math.max(xmax, q.p[0]); rmin = Math.min(rmin, Math.hypot(q.p[1], q.p[2])); n++; }
  const m1 = buildMoves({ ...rf }, st), m2 = buildMoves({ ...rf, passes: rf.passes.concat(rd.passes) }, st);
  const c1 = cutCompare(m1), c2 = cutCompare(m2);
  return JSON.stringify({ fin: rf.passes.length, det: rd.passes.length, rest: { cells: rd.rest.cells, pct: rd.rest.pct, maxLeft: rd.rest.maxLeft, levels: rd.rest.levels }, xmin, xmax, rmin, n,
    antes: { g: c1.gougeMax, max: c1.excessMax, within: c1.within }, despues: { g: c2.gougeMax, max: c2.excessMax, within: c2.within }, rs: rapidStockCheck(m2).hits, cambios: m2.filter((x, i) => i && x.tid !== m2[i - 1].tid).length });})()`, ctx)) as {
    det: number; rest: { cells: number; pct: number; maxLeft: number; levels: number }; xmin: number; xmax: number; rmin: number
    antes: { g: number; max: number }; despues: { g: number; max: number; within: number }; rs: number; cambios: number
  }
  assert.ok(r.rest.cells > 0 && r.rest.pct < 15, `el resto es sólo el canal (${r.rest.pct} %)`)
  assert.ok(r.rest.maxLeft > 3.5 && r.rest.maxLeft < 5.2, `la bola de 6 deja casi todo el canal (${r.rest.maxLeft} mm)`)
  assert.ok(r.xmin > -3 && r.xmax < 3, `el repaso no sale de la zona del canal (X ${r.xmin} a ${r.xmax})`)
  assert.ok(Math.abs(r.rmin - 6) < 0.05, `llega al fondo del canal, radio 6 (${r.rmin})`)
  assert.ok(r.antes.max > 4 && r.antes.g === 0)
  // lo que queda es real: la fresa plana de 2 mm, pegada a la pared del canal, no asienta completa junto a las esquinas del
  // cuadrado (antes el simulador ensanchaba la fresa media casilla y lo daba por limpio)
  assert.ok(r.despues.max < 0.3, `después casi no queda material (${r.despues.max} mm)`)
  assert.equal(r.despues.g, 0, "y no corta de más")
  assert.ok(r.despues.within > 99.9, `casi todo queda a la medida (${r.despues.within} %)`)
  assert.equal(r.rs, 0, "ningún rápido entra al material")
  assert.equal(r.cambios, 1)
})

test("avances propios de la fresa: mandan sobre el material, y la máquina los recorta parejo", () => {
  const correr = motor()
  type R = { rpm: number; feed: number; plunge: number; own: boolean; clampedRPM: boolean; clampedFeed: boolean }
  const base = `const t={...DEFAULT_TOOLS[0],id:99,D:12,r:6,flutes:2,...e.t};S.tools=[t];S.toolId=99;S.machine=JSON.parse(JSON.stringify(MACHINES.r4));Object.assign(S.machine,e.m||{});`
  // sin avances propios: sale del material (rpm = Vc·1000 / π·D)
  const porMaterial = correr<R>(base + `return feedsCalc()`, { t: {} })
  assert.equal(porMaterial.own, false)
  // con avances propios: salen tal cual, cambie lo que cambie el material
  const propios = correr<R>(base + `S.feeds.mat='aluminio';S.feeds.vc=150;return feedsCalc()`, { t: { rpm: 16500, feed: 3000, plunge: 900 }, m: { maxRPM: 24000, maxFeed: 6000 } })
  assert.deepEqual([propios.rpm, propios.feed, propios.plunge, propios.own], [16500, 3000, 900, true])
  // el husillo no da tanto: rpm al tope y el avance baja en la misma proporción (misma viruta por filo)
  const husilloCorto = correr<R>(base + `return feedsCalc()`, { t: { rpm: 20000, feed: 2500, plunge: 900 }, m: { maxRPM: 10000, maxFeed: 6000 } })
  assert.deepEqual([husilloCorto.rpm, husilloCorto.feed, husilloCorto.clampedRPM], [10000, 1250, true])
  assert.ok(husilloCorto.plunge <= husilloCorto.feed)
  // la máquina no da ese avance: se recorta y la bajada nunca queda por encima
  const lenta = correr<R>(base + `return feedsCalc()`, { t: { rpm: 16500, feed: 3000, plunge: 2800 }, m: { maxRPM: 24000, maxFeed: 1500 } })
  assert.deepEqual([lenta.feed, lenta.clampedFeed], [1500, true])
  assert.ok(lenta.plunge <= 1500)
  // datos raros (texto, negativos) no cuentan como avances propios
  for (const t of [{ rpm: "abc", feed: 3000 }, { rpm: -5, feed: 3000 }, { rpm: 16500, feed: 0 }]) assert.equal(correr<R>(base + `return feedsCalc()`, { t }).own, false)
})

/** Pieza de prueba para los patrones del 4.º eje: un cilindro de radio 10 con una garganta de radio 7 en medio. */
const PIEZA_CON_GARGANTA = `
  globalThis.progressYield = async()=>{};
  S.machine = JSON.parse(JSON.stringify(MACHINES.r4)); S.frame = "rot"; S.fixtures = [];
  S.M = buildMesh([cylTris(-20,-4,10), cylTris(-4,4,7), cylTris(4,20,10)].flatMap(t => Array.from(t)));
  S.stock = { type: "cyl", r: 12, x0: -20, x1: 20, rPart: 10 }; S.zero = { top: "tc", rot: "c" };
  { const sp = surfacePoints(S.M); S.cloudSpacing = sp.spacing; S.cloudF = buildPointGrid(sp.pts, Math.max(sp.spacing * 3, 1.2)); S.cloudC = buildPointGrid(sp.pts, Math.max(6, S.M.diag / 18)); S.cloudN = sp.pts.length / 3 | 0; }
  const tl = tool(); tl.type = "ball"; tl.D = 4; tl.r = 2;
  const base = { ...S.strat, kind: "rot4", stepover: 1, step: 0.5, allow: 0, rough: false, cutdir: "zig", area: { on: false } };
  const vuelta = p => Math.atan2(p.p[1], p.p[2]);
`

test("4.º eje en espiral: da una vuelta completa al entrar y otra al salir", async () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  const r = JSON.parse(await vm.runInContext(`(async function(){${PIEZA_CON_GARGANTA}
  const g = await genRot4(tl, { ...base, pattern: "spiral" });
  const pts = g.passes[0].pts;
  // sectores de 30° que la fresa visita justo en cada orilla de la pieza
  const sect = x => new Set(pts.filter(p => Math.abs(p.p[0] - x) < 1e-6).map(p => Math.round((vuelta(p) + Math.PI) / (Math.PI / 6)) % 12)).size;
  return JSON.stringify({ pasadas: g.passes.length, inicio: sect(-20), fin: sect(20), x0: pts[0].p[0], x1: pts[pts.length - 1].p[0] });
  })()`, ctx)) as { pasadas: number; inicio: number; fin: number; x0: number; x1: number }
  assert.equal(r.pasadas, 1)
  assert.equal(r.inicio, 12, "la orilla de entrada se recorre en toda la vuelta")
  assert.equal(r.fin, 12, "la orilla de salida se recorre en toda la vuelta")
  assert.deepEqual([r.x0, r.x1], [-20, 20])
})

test("4.º eje por anillos: vueltas completas a X fija, en una sola pasada y siguiendo la garganta", async () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  const r = JSON.parse(await vm.runInContext(`(async function(){${PIEZA_CON_GARGANTA}
  const g = await genRot4(tl, { ...base, pattern: "rings" });
  const pts = g.passes[0].pts, rad = p => Math.hypot(p.p[1], p.p[2]);
  // puntos por posición a lo largo del eje (redondeada a la centésima)
  const porX = new Map(); for (const p of pts) { const k = Math.round(p.p[0] * 100) / 100; porX.set(k, (porX.get(k) || 0) + 1); }
  const anillos = [...porX.entries()].filter(e => e[1] > 20).map(e => e[0]).sort((a, b) => a - b);
  const enAnillo = pts.filter(p => anillos.includes(Math.round(p.p[0] * 100) / 100)).length;
  const fondo = pts.filter(p => Math.abs(p.p[0]) < 1).map(rad), lomo = pts.filter(p => Math.abs(p.p[0] + 12) < 1).map(rad);
  let saltoMax = 0; for (let i = 1; i < pts.length; i++) saltoMax = Math.max(saltoMax, Math.abs(pts[i].p[0] - pts[i - 1].p[0]));
  const fijos = anillos.filter(x => Math.abs(x - Math.round(x)) < 0.001), cierre = anillos.filter(x => !fijos.includes(x));
  return JSON.stringify({ pasadas: g.passes.length, anillos: fijos.length, cierre, cierres: g.cierres, primero: anillos[0], ultimo: anillos[anillos.length - 1],
    paso: +(anillos[1] - anillos[0]).toFixed(2), fraccionEnAnillo: enAnillo / pts.length,
    fondo: [Math.min(...fondo), Math.max(...fondo)], lomo: [Math.min(...lomo), Math.max(...lomo)], saltoMax });
  })()`, ctx)) as { pasadas: number; anillos: number; cierre: number[]; cierres: number; primero: number; ultimo: number; paso: number; fraccionEnAnillo: number; fondo: number[]; lomo: number[]; saltoMax: number }
  assert.equal(r.pasadas, 1, "sale en una sola pasada, sin levantar la fresa entre anillos")
  assert.equal(r.anillos, 41, "un anillo por milímetro de -20 a 20")
  // y uno más al pie de cada pared: la garganta va de -4 a 4 y la bola es de radio 2, así que ahí el centro queda en ±2
  assert.equal(r.cierres, 2)
  assert.ok(r.cierre.length === 2 && Math.abs(r.cierre[0] + 2) < 0.05 && Math.abs(r.cierre[1] - 2) < 0.05, `anillos de cierre al pie de las paredes (${r.cierre})`)
  assert.deepEqual([r.primero, r.ultimo, r.paso], [-20, 20, 1])
  assert.ok(r.fraccionEnAnillo > 0.75, `casi todo el corte va a X fija (${r.fraccionEnAnillo.toFixed(2)})`)
  assert.ok(Math.abs(r.fondo[0] - 7) < 0.15 && Math.abs(r.fondo[1] - 7) < 0.15, `en la garganta la punta va a radio 7 (${r.fondo})`)
  assert.ok(Math.abs(r.lomo[0] - 10) < 0.15 && Math.abs(r.lomo[1] - 10) < 0.15, `en el lomo va a radio 10 (${r.lomo})`)
  assert.ok(r.saltoMax < 0.6, `el paso entre anillos es gradual (${r.saltoMax})`)
})

test("4.º eje por sector: sólo corta el tramo de vuelta pedido, en zigzag y sin levantarse", async () => {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  ESTRATEGIAS.runInContext(ctx)
  const r = JSON.parse(await vm.runInContext(`(async function(){${PIEZA_CON_GARGANTA}
  const grados = p => vuelta(p) * 180 / Math.PI, rad = p => Math.hypot(p.p[1], p.p[2]);
  const medir = g => { const pts = g.passes.flatMap(p => p.pts), a = pts.map(grados); return { pasadas: g.passes.length, min: Math.min(...a), max: Math.max(...a), x0: Math.min(...pts.map(p => p.p[0])), x1: Math.max(...pts.map(p => p.p[0])), n: pts.length,
    fondo: pts.filter(p => Math.abs(p.p[0]) < 1).map(rad), lomo: pts.filter(p => Math.abs(p.p[0] + 12) < 1).map(rad) }; };
  const todo = medir(await genRot4(tl, { ...base, pattern: "spiral" }));
  const s = medir(await genRot4(tl, { ...base, pattern: "spiral", sector: { on: true, a0: -45, a1: 45 } }));
  const alReves = medir(await genRot4(tl, { ...base, pattern: "rings", sector: { on: true, a0: 45, a1: -45 } }));
  const lineas = medir(await genRot4(tl, { ...base, pattern: "lines", sector: { on: true, a0: -45, a1: 45 } }));
  const conDesbaste = await genRot4(tl, { ...base, pattern: "spiral", rough: true, rsd: 1, rso: 2, rallow: 0.3, rrot: "spiral", sector: { on: true, a0: -45, a1: 45 } });
  const desb = conDesbaste.passes.filter(p => p.rough).flatMap(p => p.pts).map(grados);
  let angosto = ""; try { await genRot4(tl, { ...base, sector: { on: true, a0: 0, a1: 2 } }); } catch (e) { angosto = e.message; }
  const vueltaEntera = medir(await genRot4(tl, { ...base, pattern: "spiral", sector: { on: true, a0: -180, a1: 180 } }));
  return JSON.stringify({ todo, s: { ...s, fondo: [Math.min(...s.fondo), Math.max(...s.fondo)], lomo: [Math.min(...s.lomo), Math.max(...s.lomo)] }, alReves, lineas, desb: [Math.min(...desb), Math.max(...desb), desb.length], angosto, vueltaEntera: [vueltaEntera.min, vueltaEntera.max] });
  })()`, ctx)) as { todo: { n: number }; s: { pasadas: number; min: number; max: number; x0: number; x1: number; n: number; fondo: number[]; lomo: number[] }; alReves: { min: number; max: number; pasadas: number }; lineas: { min: number; max: number; pasadas: number }; desb: number[]; angosto: string; vueltaEntera: number[] }
  assert.equal(r.s.pasadas, 1, "una sola pasada en zigzag")
  assert.ok(r.s.min >= -45.01 && r.s.max <= 45.01, `no sale del sector (${r.s.min.toFixed(1)} a ${r.s.max.toFixed(1)})`)
  assert.ok(r.s.min < -44.5 && r.s.max > 44.5, "llega a las dos orillas del sector")
  assert.deepEqual([r.s.x0, r.s.x1], [-20, 20], "recorre todo el largo")
  assert.ok(r.s.n < r.todo.n * 0.45, `un cuarto de vuelta lleva mucho menos corte que la vuelta entera (${r.s.n} contra ${r.todo.n})`)
  assert.ok(Math.abs(r.s.fondo[0] - 7) < 0.15 && Math.abs(r.s.lomo[1] - 10) < 0.15, "sigue la garganta y el lomo igual que la vuelta entera")
  assert.ok(r.alReves.min >= -45.01 && r.alReves.max <= 45.01 && r.alReves.pasadas === 1, "«Desde» y «Hasta» invertidos dan el mismo sector, y con Anillos también")
  assert.ok(r.lineas.min >= -45.01 && r.lineas.max <= 45.01 && r.lineas.pasadas > 1, "las líneas a lo largo del eje sólo salen dentro del sector")
  assert.ok(r.desb[2] > 0 && r.desb[0] >= -45.01 && r.desb[1] <= 45.01, "el desbaste respeta el mismo sector")
  assert.match(r.angosto, /muy angosto/)
  assert.ok(r.vueltaEntera[0] < -170 && r.vueltaEntera[1] > 170, "un sector de 360° equivale a no limitar")
})
