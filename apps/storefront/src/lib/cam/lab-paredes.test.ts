// Pruebas de precisión en 3 ejes del Laboratorio CAM: la fresa no se mete a la pieza en paredes, costillas ni bolsillos.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-paredes.test.ts`
//
// Antes la altura segura salía de una cuadrícula de 0.8 mm interpolada en diagonal y cada pared recta se mordía hasta 1 mm.
// Las cuentas de esta prueba son geometría directa de cajas; no usan nada del motor para decidir si la fresa entra.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
type V3 = [number, number, number]
type Caja = [V3, V3]
function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  return ctx
}
const PLANA = { type: "flat", D: 6, fluteLen: 25 }

async function maquina(cajas: Caja[], fresa: object, st: object = {}, voltea = false) {
  const r = await vm.runInContext(`(async(cajas,fresa,st,voltea)=>{
    let tri=cajas.flatMap(b=>Array.from(boxTris(b[0],b[1])));
    if(voltea){const q=[];for(let t=0;t<tri.length;t+=9){const a=tri.slice(t,t+3),b=tri.slice(t+3,t+6),c=tri.slice(t+6,t+9);q.push(...(t/9%3===0?[...a,...c,...b]:[...a,...b,...c]));}tri=q;} // una de cada tres caras al revés
    const M=buildMesh(new Float32Array(tri));Object.assign(S,{M,frame:'top',stock:{type:'box',min:[M.bmin[0]-8,M.bmin[1]-8,M.bmin[2]],max:[M.bmax[0]+8,M.bmax[1]+8,0]},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r3)),toolId:2});
    Object.assign(tool(),fresa);const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
    Object.assign(S.strat,{kind:'top3',rough:false,stepover:2},st);const r=await armarTrabajo();
    return JSON.stringify({moves:r.moves.map(m=>({p:m.p,t:m.t})),corto:r.cmp.gougeMax,sobra:r.cmp.excessMax,dentro:r.cmp.within,sin:r.res.unreachedPct});})`, motor())(cajas, fresa, st, voltea)
  return JSON.parse(r) as { moves: { p: V3; t: string }[]; corto: number; sobra: number; dentro: number; sin: number }
}
/** Lo más que una fresa PLANA de radio R se mete en alguna caja, en mm (lateral o vertical, lo que sea menor), en todo el recorrido. */
function mordida(moves: { p: V3; t: string }[], cajas: Caja[], R: number) {
  let peor = 0
  for (let i = 1; i < moves.length; i++) {
    if (moves[i].t === "R") continue
    const a = moves[i - 1].p, b = moves[i].p, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.1))
    for (let q = 0; q <= n; q++) {
      const [x, y, z] = a.map((v, c) => v + ((b[c] - v) * q) / n)
      for (const [lo, hi] of cajas) {
        const d = Math.hypot(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - y, 0, y - hi[1]))
        const e = Math.min(R - d, hi[2] - z)
        if (e > peor) peor = e
      }
    }
  }
  return peor
}
const CAJA: Caja[] = [[[-30, -20, -8], [30, 20, -1]]]
const BOLSILLO: Caja[] = [[[-40, -30, -10], [40, -15, -1]], [[-40, 15, -10], [40, 30, -1]], [[-40, -15, -10], [-25, 15, -1]], [[25, -15, -10], [40, 15, -1]], [[-25, -15, -10], [25, 15, -6]]]
const COSTILLA: Caja[] = [[[-30, -20, -10], [30, 20, -7]], [[-0.15, -20, -7], [0.15, 20, -1]]]

for (const [nombre, cajas, st] of [
  ["caja", CAJA, {}], ["caja con desbaste", CAJA, { rough: true }], ["caja con pasadas a 30°", CAJA, { ang: 30 }],
  ["bolsillo", BOLSILLO, {}], ["bolsillo por niveles", BOLSILLO, { pat3: "zc" }], ["bolsillo en espiral", BOLSILLO, { pat3: "spi" }], ["costilla de 0.3 mm", COSTILLA, {}],
] as [string, Caja[], object][])
  test(`${nombre}: la fresa no se mete a la pared más de 0.03 mm`, async () => {
    const r = await maquina(cajas, PLANA, st), m = mordida(r.moves, cajas, 3)
    assert.ok(m < 0.03, `se mete ${m.toFixed(3)} mm`)
    assert.equal(r.corto, 0, "y Verificación no da un aviso falso de «cortó de más»")
  })
test("la pared queda a la medida: la fresa llega pegada a ella", async () => {
  const r = await maquina(CAJA, PLANA)
  const cerca = Math.min(...r.moves.filter((m) => m.t !== "R" && m.p[2] < -7.9 && Math.abs(m.p[1]) < 19).map((m) => Math.abs(m.p[0]) - 33))
  assert.ok(cerca > -0.01 && cerca < 0.03, `la orilla de la fresa queda a ${cerca.toFixed(3)} mm de la pared`)
  assert.ok(r.dentro > 99.9)
  assert.equal(r.sin, 0)
})
test("un STL con caras volteadas da la misma precisión", async () => {
  const r = await maquina(BOLSILLO, PLANA, {}, true), m = mordida(r.moves, BOLSILLO, 3)
  assert.ok(m < 0.03, `se mete ${m.toFixed(3)} mm`)
})
test("contacto exacto en una rampa y en un canto, contra la fórmula de cada fresa", () => {
  const z = (fresa: object, x: number, y: number) => vm.runInContext(`((f,x,y)=>caidaExacta(buildMesh(new Float32Array([0,-50,0, 100,-50,100*Math.tan(30*DEG), 100,50,100*Math.tan(30*DEG), 0,-50,0, 100,50,100*Math.tan(30*DEG), 0,50,0])),f)(x,y))`, motor())(fresa, x, y) as number
  const t = Math.tan(Math.PI / 6), c = Math.cos(Math.PI / 6), cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 2e-3, `${a} ≠ ${b}`)
  cerca(z({ type: "flat", D: 6, fluteLen: 25 }, 50, 0), 50 * t + 3 * t) // toca con la orilla
  cerca(z({ type: "ball", D: 6, fluteLen: 25 }, 50, 0), 50 * t + 3 / c - 3) // toca donde la esfera tiene 30°
  cerca(z({ type: "bull", D: 6, r: 1, fluteLen: 25 }, 50, 0), 50 * t + 2 * t + 1 / c - 1)
  cerca(z({ type: "ball", D: 6, fluteLen: 25 }, 101, 0), 100 * t - (3 - Math.sqrt(8))) // canto de arriba, a 1 mm del centro
  assert.equal(z({ type: "flat", D: 6, fluteLen: 25 }, 200, 0), -Infinity) // fuera de la pieza
})
