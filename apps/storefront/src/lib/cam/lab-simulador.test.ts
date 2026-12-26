// Pruebas del simulador de material del Laboratorio CAM (public/cam-lab/lab-04-escena.js).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-simulador.test.ts`
//
// El simulador ya no pone una fila de estampas de la fresa: «barre» cada tramo y se queda con lo más bajo que pasó
// el filo. Aquí se compara ese barrido contra la forma lenta y obvia de hacerlo, escrita APARTE en esta prueba:
// miles de estampas muy juntas, con el perfil de cada fresa calculado con sus fórmulas. Si el barrido deja material
// de más o se come de más, las dos cuentas no coinciden.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const RAIZ = process.cwd()
const FUENTES = ["lab-01-motor.js", "lab-04-escena.js"].map((f) => new vm.Script(readFileSync(path.join(RAIZ, "public", "cam-lab", f), "utf-8"), { filename: f }))

/** Carga el motor y la escena sin navegador: de three.js sólo hace falta el vector de dos números. */
function simulador() {
  class Vector2 { x = 0; y = 0; constructor(x = 0, y = 0) { this.x = x; this.y = y } set(x: number, y: number) { this.x = x; this.y = y; return this } }
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, THREE: { Vector2 } })
  for (const s of FUENTES) s.runInContext(ctx)
  return <T>(codigo: string, datos: unknown = null): T => JSON.parse(vm.runInContext(`JSON.stringify((function(e){${codigo}})(${JSON.stringify(datos)}))`, ctx))
}

// ---------- Perfil de cada fresa, con sus fórmulas (no usa nada del laboratorio) ----------
type Fresa = { id: number; type: "flat" | "ball" | "bull" | "vbit"; D: number; r: number; angle: number; tipD: number; taper: number; fluteLen: number }
const FRESAS: Fresa[] = [
  { id: 1, type: "flat", D: 6, r: 0, angle: 90, tipD: 0, taper: 0, fluteLen: 40 },
  { id: 2, type: "ball", D: 6, r: 3, angle: 90, tipD: 0, taper: 0, fluteLen: 40 },
  { id: 3, type: "bull", D: 8, r: 1.5, angle: 90, tipD: 0, taper: 0, fluteLen: 40 },
  { id: 4, type: "vbit", D: 10, r: 0, angle: 60, tipD: 0, taper: 0, fluteLen: 40 },
]
/** Altura del filo sobre la punta, a una distancia d del centro de la fresa. */
function filo(f: Fresa, d: number) {
  const R = f.D / 2
  if (f.type === "flat") return 0
  if (f.type === "ball") return R - Math.sqrt(Math.max(0, R * R - d * d))
  if (f.type === "bull") { const e = R - f.r; return d <= e ? 0 : f.r - Math.sqrt(Math.max(0, f.r * f.r - (d - e) ** 2)) }
  return d / Math.tan((f.angle / 2) * (Math.PI / 180))
}

// ---------- 3 ejes: mapa de alturas ----------
const TOP = { nx: 161, ny: 161, x0: -16, y0: -16, rx: 0.2, ry: 0.2, z0: 10, zb: -20 }
/** Estampas cada 5 milésimas a lo largo del tramo: la referencia lenta. */
function estampasTop(f: Fresa, a: number[], b: number[]) {
  const H = new Float32Array(TOP.nx * TOP.ny).fill(TOP.z0), R = f.D / 2
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.005))
  for (let k = 0; k <= n; k++) {
    const t = k / n, cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t, cz = a[2] + (b[2] - a[2]) * t
    const i0 = Math.max(0, Math.ceil((cx - R - TOP.x0) / TOP.rx)), i1 = Math.min(TOP.nx - 1, Math.floor((cx + R - TOP.x0) / TOP.rx))
    const j0 = Math.max(0, Math.ceil((cy - R - TOP.y0) / TOP.ry)), j1 = Math.min(TOP.ny - 1, Math.floor((cy + R - TOP.y0) / TOP.ry))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(TOP.x0 + i * TOP.rx - cx, TOP.y0 + j * TOP.ry - cy)
      if (d > R) continue
      const z = Math.max(TOP.zb, cz + filo(f, d)), q = j * TOP.nx + i
      if (z < H[q]) H[q] = z
    }
  }
  return H
}
// tramos: plano, bajando, subiendo, en diagonal empinado, casi vertical y sólo bajar
// (las coordenadas no caen en números redondos a propósito: así ninguna celda queda justo en la orilla de la fresa,
// donde un redondeo de la última cifra la metería en una cuenta y la sacaría de la otra)
const TRAMOS_TOP: [string, number[], number[]][] = [
  ["plano en X", [-8.013, 0.0371, 2], [8.027, 0.0371, 2]],
  ["plano en diagonal", [-7.011, -5.023, 3], [6.017, 8.009, 3]],
  ["bajando suave", [-8.013, 1.031, 6], [8.021, -2.017, 3]],
  ["subiendo a 45°", [-5.007, -5.019, -2], [3.011, 2.023, 8.6]],
  ["bajando empinado", [2.013, -6.029, 9], [4.007, -4.011, -1]],
  ["sólo bajar", [1.013, 0.977, 9], [1.013, 0.977, 0.5]],
  ["tramo corto", [0.017, 0.029, 4], [0.327, 0.149, 3.9]],
]

for (const f of FRESAS)
  test(`3 ejes · fresa ${f.type} Ø${f.D}: el barrido de cada tramo coincide con miles de estampas juntas`, () => {
    const correr = simulador()
    for (const [nombre, a, b] of TRAMOS_TOP) {
      const H = correr<number[]>(
        `const sg=Object.assign({},e.g,{H:new Float32Array(e.g.nx*e.g.ny).fill(e.g.z0),sucio:{i0:1e9,i1:-1,j0:1e9,j1:-1}});
         barrerTop(sg,simPerfil(e.f),e.a[0],e.a[1],e.a[2],e.b[0],e.b[1],e.b[2]);return Array.from(sg.H);`,
        { g: TOP, f, a, b }
      )
      const ref = estampasTop(f, a, b)
      let deMas = 0, deMenos = 0, cortadas = 0
      for (let q = 0; q < ref.length; q++) {
        if (ref[q] < TOP.z0 - 1e-6) cortadas++
        deMas = Math.max(deMas, ref[q] - H[q]) // el barrido bajó más que las estampas
        deMenos = Math.max(deMenos, H[q] - ref[q]) // el barrido dejó material que las estampas quitaron
      }
      assert.ok(cortadas > 50, `${nombre}: la referencia sí corta`)
      // 0.02 mm: lo que se pierde por juntar estampas cada 5 milésimas en una pared inclinada
      assert.ok(deMas < 0.02, `${nombre}: el barrido se comió ${deMas.toFixed(4)} mm de más`)
      assert.ok(deMenos < 0.02, `${nombre}: el barrido dejó ${deMenos.toFixed(4)} mm de más`)
    }
  })

test("3 ejes: tramos seguidos por partes dan lo mismo que el tramo entero (la simulación avanza por pedazos)", () => {
  const correr = simulador()
  const f = FRESAS[1], a = [-8.013, -3.007, 7], b = [7.011, 6.023, 1]
  const r = correr<{ entero: number[]; partes: number[] }>(
    `const haz=()=>Object.assign({},e.g,{H:new Float32Array(e.g.nx*e.g.ny).fill(e.g.z0),sucio:{i0:1e9,i1:-1,j0:1e9,j1:-1}});
     const p=simPerfil(e.f),en=haz(),pa=haz(),L=(t,k)=>e.a[k]+(e.b[k]-e.a[k])*t;
     barrerTop(en,p,e.a[0],e.a[1],e.a[2],e.b[0],e.b[1],e.b[2]);
     const cortes=[0,0.07,0.31,0.33,0.8,1];for(let k=1;k<cortes.length;k++)barrerTop(pa,p,L(cortes[k-1],0),L(cortes[k-1],1),L(cortes[k-1],2),L(cortes[k],0),L(cortes[k],1),L(cortes[k],2));
     return{entero:Array.from(en.H),partes:Array.from(pa.H)};`,
    { g: TOP, f, a, b }
  )
  let dif = 0
  for (let q = 0; q < r.entero.length; q++) dif = Math.max(dif, Math.abs(r.entero[q] - r.partes[q]))
  assert.ok(dif < 0.005, `por partes difiere ${dif.toFixed(4)} mm`)
})

// ---------- 4.º eje: mapa de radios ----------
const ROT = { nx: 121, nt: 720, x0: -12, rx: 0.2, r: 20 }
const DT = (2 * Math.PI) / ROT.nt
/**
 * Lo que queda en cada rayo (una posición y un ángulo) después de un tramo, contado despacio: la fresa se pone en
 * miles de posiciones seguidas, apuntando al eje de giro. En cada una, el pedazo del rayo que queda dentro de la fresa
 * va desde donde entra el filo hasta donde el rayo se sale por el costado. Si alguna posición alcanzó la superficie del
 * material, lo que queda es lo más hondo que entró el filo en cualquiera de ellas.
 */
function estampasRot(f: Fresa, a: number[], b: number[], paso: number) {
  const n = ROT.nx * ROT.nt, R = f.D / 2
  const hondo = new Float32Array(n).fill(ROT.r), tocada = new Uint8Array(n)
  const largo = Math.hypot(b[0] - a[0], (b[2] - a[2]) * Math.max(a[1], b[1]), b[1] - a[1]), pasos = Math.max(1, Math.ceil(largo / paso))
  for (let k = 0; k <= pasos; k++) {
    const t = k / pasos, x = a[0] + (b[0] - a[0]) * t, rt = a[1] + (b[1] - a[1]) * t, th = a[2] + (b[2] - a[2]) * t
    const i0 = Math.max(0, Math.ceil((x - R - ROT.x0) / ROT.rx)), i1 = Math.min(ROT.nx - 1, Math.floor((x + R - ROT.x0) / ROT.rx))
    for (let j = 0; j < ROT.nt; j++) {
      let D = j * DT - th
      D = Math.atan2(Math.sin(D), Math.cos(D))
      const c = Math.cos(D), s = Math.abs(Math.sin(D))
      if (c < 0.05) continue
      for (let i = i0; i <= i1; i++) {
        const q = i * ROT.nt + j, dx = ROT.x0 + i * ROT.rx - x
        // hasta qué radio el rayo sigue dentro del cilindro de la fresa
        const costado = s > 1e-9 ? Math.sqrt(Math.max(0, R * R - dx * dx)) / s : Infinity
        let rn = Math.min(ROT.r, costado)
        const alcanza = costado >= ROT.r
        let corta = false
        for (let it = 0; it < 300; it++) {
          const nv = (rt + filo(f, Math.min(R, Math.hypot(dx, rn * s)))) / c
          if (nv >= rn) break
          corta = true
          const d = rn - nv
          rn = nv
          if (d < 1e-7) break
        }
        if (!corta) continue
        if (alcanza) tocada[q] = 1
        if (rn < hondo[q]) hondo[q] = Math.max(0, rn)
      }
    }
  }
  const Rg = new Float32Array(n).fill(ROT.r)
  for (let q = 0; q < n; q++) if (tocada[q]) Rg[q] = hondo[q]
  return Rg
}
const SG_ROT = `const sg={type:'rot',nx:e.g.nx,nt:e.g.nt,x0:e.g.x0,rx:e.g.rx,dT:2*Math.PI/e.g.nt,Rg:new Float32Array(e.g.nx*e.g.nt).fill(e.g.r),sucio:{i0:1e9,i1:-1,j0:1e9,j1:-1}};
  {const n=(sg.nt>>1)+2;sg.sn=new Float32Array(n);sg.cs=new Float32Array(n);for(let k=0;k<n;k++){sg.sn[k]=Math.sin(k*sg.dT);sg.cs[k]=Math.cos(k*sg.dT);}}`
/**
 * En el 4.º eje hay celdas que quedan justo en la orilla de la fresa (su distancia de lado es casi el radio): un pelo
 * más adentro se cortan y un pelo más afuera no, y las dos cuentas pueden decidir distinto. Se aceptan unas cuantas
 * (de 87 000); todas las demás deben coincidir.
 */
function comparaRot(nombre: string, Rg: number[], ref: Float32Array, tol: number, orilla = 6) {
  let fuera = 0, peor = 0, cortadas = 0
  for (let q = 0; q < ref.length; q++) {
    if (ref[q] < ROT.r - 1e-6) cortadas++
    const d = Math.abs(ref[q] - Rg[q])
    if (d > tol) { fuera++; peor = Math.max(peor, d) }
  }
  assert.ok(cortadas > 50, `${nombre}: la referencia sí corta`)
  assert.ok(fuera <= orilla, `${nombre}: ${fuera} celdas difieren más de ${tol} mm (la peor, ${peor.toFixed(3)} mm)`)
}

// tramos del 4.º eje: [x, radio de la punta, ángulo en radianes]
for (const f of FRESAS.slice(0, 3)) {
  test(`4.º eje · fresa ${f.type} Ø${f.D}: la pieza gira bajo la fresa (un tercio de vuelta, bajando un poco)`, () => {
    const correr = simulador()
    const a = [1.013, 17, 0.4003], b = [1.053, 16.6, 0.4003 + (2 * Math.PI) / 3]
    const Rg = correr<number[]>(`${SG_ROT}const p=simPerfil(e.f);estampaRot(sg,p,e.a[0],e.a[1],e.a[2]);barrerRotA(sg,p,e.a[0],e.a[1],e.a[2],e.b[0],e.b[1],e.b[2]);estampaRot(sg,p,e.b[0],e.b[1],e.b[2]);return Array.from(sg.Rg);`, { g: ROT, f, a, b })
    // referencia: una estampa cada 0.02 mm de arco. La tolerancia cubre lo que cambia el radio entre una columna y la siguiente.
    comparaRot("giro", Rg, estampasRot(f, a, b, 0.02), 0.03)
  })
  test(`4.º eje · fresa ${f.type} Ø${f.D}: gira mientras cambia mucho de radio (pieza con lóbulos, como una salomónica)`, () => {
    const correr = simulador()
    // Pasada de acabado: poca profundidad (el material ya viene desbastado) y mucha pendiente. Con cortes muy hondos en
    // material entero el simulador va tramo por tramo y puede dejar de más en la orilla hasta la siguiente pasada.
    for (const [nombre, a, b] of [["bajando 0.7 mm en 8°", [1.013, 19.7, 0.4003], [1.033, 19.0, 0.4003 + (8 * Math.PI) / 180]], ["subiendo 0.8 mm en 10° y avanzando", [-2.017, 19.0, 1.3007], [-0.517, 19.8, 1.3007 + (10 * Math.PI) / 180]]] as [string, number[], number[]][]) {
      const Rg = correr<number[]>(`${SG_ROT}barrerRot(sg,simPerfil(e.f),e.a[0],e.a[1],e.a[2],e.b[0],e.b[1],e.b[2]);return Array.from(sg.Rg);`, { g: ROT, f, a, b })
      comparaRot(nombre, Rg, estampasRot(f, a, b, 0.01), 0.04, 12)
    }
  })
  test(`4.º eje · fresa ${f.type} Ø${f.D}: la fresa recorre el largo sin girar (subiendo y bajando)`, () => {
    const correr = simulador()
    for (const [nombre, a, b] of [["a nivel", [-7.013, 16, 1.1003], [7.021, 16, 1.1003]], ["bajando", [-6.017, 18.5, 5.3007], [6.011, 14, 5.3007]], ["subiendo empinado", [5.023, 13, 2.2003], [1.009, 18, 2.2003]]] as [string, number[], number[]][]) {
      const Rg = correr<number[]>(`${SG_ROT}barrerRot(sg,simPerfil(e.f),e.a[0],e.a[1],e.a[2],e.b[0],e.b[1],e.b[2]);return Array.from(sg.Rg);`, { g: ROT, f, a, b })
      comparaRot(nombre, Rg, estampasRot(f, a, b, 0.005), 0.03)
    }
  })
}

test("4.º eje: un tramo que gira y avanza a la vez se corta completo (elige solo el barrido)", () => {
  const correr = simulador()
  const f = FRESAS[1]
  // de A a B: 30 mm a lo largo y un cuarto de vuelta, a radio 16
  const A = { p: [-10.013, 16 * Math.sin(0.2), 16 * Math.cos(0.2)], a: [0, Math.sin(0.2), Math.cos(0.2)] }
  const th = 0.2 + Math.PI / 2
  const B = { p: [10.021, 16 * Math.sin(th), 16 * Math.cos(th)], a: [0, Math.sin(th), Math.cos(th)], tid: 2, t: "F", len: 0 }
  const Rg = correr<number[]>(`${SG_ROT}S.sg=sg;S.tools=[e.f];S.toolId=e.f.id;cortarTramo(e.A,e.B,0,0.4,7);cortarTramo(e.A,e.B,0.4,1,7);return Array.from(sg.Rg);`, { g: ROT, f, A, B })
  comparaRot("giro con avance", Rg, estampasRot(f, [-10.013, 16, 0.2], [10.021, 16, th], 0.02), 0.05, 16)
})
