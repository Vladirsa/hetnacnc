// Pruebas de precisión en 4 ejes del Laboratorio CAM: giro continuo y caras indexadas.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-4ejes.test.ts`
//
// Antes la altura segura salía de una rejilla (X, ángulo) interpolada: en cantos y escalones la fresa se metía de 0.3 a
// 0.7 mm. Aquí se mide con cuentas directas de geometría (cajas y cilindros), sin usar nada del motor para decidir si
// la fresa entra, y siguiendo cada tramo como lo mueve la máquina: X, giro y altura en línea recta.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
type V3 = [number, number, number]
type Mov = { p: V3; a: V3; t: string }
function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  return ctx
}
/** Polín cuadrado de 24 mm, o eje con una garganta (Ø30 – Ø18 – Ø30). */
const PIEZA = `(cual)=>{const cil=(x0,x1,r)=>{const t=[],n=96;for(let k=0;k<n;k++){const a=k/n*2*Math.PI,b=(k+1)/n*2*Math.PI,p=(x,q)=>[x,r*Math.cos(q),r*Math.sin(q)];t.push(...p(x0,a),...p(x1,a),...p(x1,b),...p(x0,a),...p(x1,b),...p(x0,b),x0,0,0,...p(x0,b),...p(x0,a),x1,0,0,...p(x1,a),...p(x1,b));}return t;};
  return cual==='polin'?Array.from(boxTris([-30,-12,-12],[30,12,12])):[...cil(-30,-10,15),...cil(-10,10,9),...cil(10,30,15)];}`

async function maquina(cual: "polin" | "garganta", kind: "rot4" | "idx4", st: object = {}) {
  const r = await vm.runInContext(`(async(cual,kind,st)=>{
    const M=buildMesh(new Float32Array((${PIEZA})(cual)));Object.assign(S,{M,frame:'rot',stock:{type:'cyl',x0:-34,x1:34,r:19,rPart:17},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r4)),toolId:2});
    Object.assign(tool(),{type:'flat',D:6,fluteLen:25});const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
    Object.assign(S.strat,{kind,rough:false,stepover:1.5},st);const r=await armarTrabajo();
    return JSON.stringify({moves:r.moves.map(m=>({p:m.p,a:m.a,t:m.t})),corto:r.cmp.gougeMax,dentro:r.cmp.within});})`, motor())(cual, kind, st)
  return JSON.parse(r) as { moves: Mov[]; corto: number; dentro: number }
}
/** ¿Cuánto se mete una fresa PLANA de radio 3 en la pieza? Se muestrea el disco de la punta (centro P, eje A) contra la forma exacta. */
function mordida(moves: Mov[], cual: "polin" | "garganta", continuo: boolean) {
  // qué tan adentro de la pieza está un punto (mm; negativo = afuera)
  const dentro = (x: number, y: number, z: number) => {
    if (Math.abs(x) > 30) return -1
    if (cual === "polin") return Math.min(12 - Math.abs(y), 12 - Math.abs(z), 30 - Math.abs(x))
    const r = Math.hypot(y, z)
    return Math.abs(x) <= 10 ? Math.min(9 - r, 30 - Math.abs(x)) : Math.max(Math.min(15 - r, Math.abs(x) - 10), 9 - r)
  }
  let peor = 0
  const disco = (P: V3, A: V3) => {
    // dos direcciones en el plano de la punta: X y la perpendicular a X y al eje de la fresa
    const U: V3 = [0, A[2], -A[1]]
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
      const u = i / 2, w = j / 2
      if (u * u + w * w > 8.98) continue // dentro del radio de 3, sin la mera orilla
      const e = dentro(P[0] + u, P[1] + w * U[1], P[2] + w * U[2])
      if (e > peor) peor = e
    }
  }
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1], b = moves[i]
    if (b.t === "R") continue
    const ra = a.p[1] * a.a[1] + a.p[2] * a.a[2], rb = b.p[1] * b.a[1] + b.p[2] * b.a[2], ta = Math.atan2(a.a[1], a.a[2])
    let dt = (Math.atan2(b.a[1], b.a[2]) - ta) % (2 * Math.PI); if (dt > Math.PI) dt -= 2 * Math.PI; else if (dt < -Math.PI) dt += 2 * Math.PI
    const n = Math.max(1, Math.ceil(Math.hypot(b.p[0] - a.p[0], dt * 17, rb - ra, b.p[1] - a.p[1], b.p[2] - a.p[2]) / 0.25))
    for (let q = 0; q <= n; q++) {
      const u = q / n
      if (continuo) { const th = ta + dt * u, rr = ra + (rb - ra) * u, s = Math.sin(th), c = Math.cos(th); disco([a.p[0] + (b.p[0] - a.p[0]) * u, rr * s, rr * c], [0, s, c]) }
      else disco([a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u, a.p[2] + (b.p[2] - a.p[2]) * u], b.a)
    }
  }
  return peor
}

for (const [nombre, cual, st] of [
  ["polín cuadrado, espiral", "polin", {}], ["polín cuadrado con desbaste", "polin", { rough: true }], ["polín cuadrado, anillos", "polin", { pattern: "rings" }],
  ["garganta, espiral", "garganta", {}], ["garganta, líneas a lo largo", "garganta", { pattern: "lines" }],
] as [string, "polin" | "garganta", object][])
  test(`giro continuo · ${nombre}: la fresa no se mete más de 0.05 mm`, async () => {
    const r = await maquina(cual, "rot4", st), m = mordida(r.moves, cual, true)
    assert.ok(m < 0.05, `se mete ${m.toFixed(3)} mm`)
    assert.equal(r.corto, 0, "y Verificación no da un aviso falso de «cortó de más»")
  })
for (const cual of ["polin", "garganta"] as const)
  test(`4 caras · ${cual}: la fresa no se mete más de 0.05 mm`, async () => {
    const r = await maquina(cual, "idx4"), m = mordida(r.moves, cual, false)
    assert.ok(m < 0.05, `se mete ${m.toFixed(3)} mm`)
    assert.equal(r.corto, 0, "y Verificación no da un aviso falso de «cortó de más»")
  })
test("contacto con la pieza girada, contra la fórmula: cara plana de un polín y canto", () => {
  const r = (th: number, tl: object) => vm.runInContext(`((th,tl)=>caidaRadial(buildMesh(new Float32Array(boxTris([-30,-12,-12],[30,12,12]))),tl)(0,th))`, motor())(th, tl) as number
  const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 2e-3, `${a} ≠ ${b}`)
  const g = Math.PI / 180
  cerca(r(0, { type: "flat", D: 6, fluteLen: 25 }), 12) // de frente a la cara
  cerca(r(20 * g, { type: "flat", D: 6, fluteLen: 25 }), 12 / Math.cos(20 * g) + 3 * Math.tan(20 * g)) // cara inclinada 20°: toca con la orilla
  cerca(r(20 * g, { type: "ball", D: 6, fluteLen: 25 }), (12 + 3) / Math.cos(20 * g) - 3) // la bola toca a 3 mm de la cara
  cerca(r(45 * g, { type: "flat", D: 6, fluteLen: 25 }), 12 * Math.SQRT2) // sobre la esquina
  // la misma cara vista como «cara indexada», con la fresa corrida 5 mm de lado
  const z = vm.runInContext(`caidaExacta(mallaGirada(buildMesh(new Float32Array(boxTris([-30,-12,-12],[30,12,12]))),Math.PI/2),{type:'flat',D:6,fluteLen:25})(0,5)`, motor()) as number
  cerca(z, 12)
})
