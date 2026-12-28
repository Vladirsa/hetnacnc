// Pruebas del cierre al pie de los hombros en 4.º eje continuo del Laboratorio CAM.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-cierre.test.ts`
//
// Una espiral (o unos anillos) avanza a lo largo del eje a pasos fijos: al pie de un hombro la última vuelta que va por
// el piso cae donde le toque y deja una cuña pegada a la pared, de hasta un paso de ancho y de toda la altura del hombro.
// El motor ahora da una vuelta completa justo donde la fresa toca piso y pared a la vez. Aquí se mide con cuentas
// directas de geometría (un eje con una garganta), sin usar nada del motor para decidir qué quedó cortado.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
type V3 = [number, number, number]
type Mov = { p: V3; a: V3; t: string; tid?: number }
type Fresa = { tipo: "flat" | "ball"; R: number }
function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  return ctx
}
/** Eje con una garganta (Ø30 – Ø18 – Ø30, paredes a escuadra en x = ±10), o un polín cuadrado de 24 mm, sin hombros. */
const PIEZA = `(cual)=>{const cil=(x0,x1,r)=>{const t=[],n=96;for(let k=0;k<n;k++){const a=k/n*2*Math.PI,b=(k+1)/n*2*Math.PI,p=(x,q)=>[x,r*Math.cos(q),r*Math.sin(q)];t.push(...p(x0,a),...p(x1,a),...p(x1,b),...p(x0,a),...p(x1,b),...p(x0,b),x0,0,0,...p(x0,b),...p(x0,a),x1,0,0,...p(x1,a),...p(x1,b));}return t;};
  return cual==='polin'?Array.from(boxTris([-30,-12,-12],[30,12,12])):[...cil(-30,-10,15),...cil(-10,10,9),...cil(10,30,15)];}`

async function maquina(cual: "polin" | "garganta", tipo: "flat" | "ball", st: object = {}) {
  const r = await vm.runInContext(`(async(cual,tipo,st)=>{
    const M=buildMesh(new Float32Array((${PIEZA})(cual)));Object.assign(S,{M,frame:'rot',stock:{type:'cyl',x0:-34,x1:34,r:19,rPart:17},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r4)),toolId:2});
    Object.assign(tool(),{type:tipo,D:6,fluteLen:25});const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
    Object.assign(S.strat,{kind:'rot4',rough:false,stepover:1.5},st);const r=await armarTrabajo();
    return JSON.stringify({moves:r.moves.map(m=>({p:m.p,a:m.a,t:m.t,tid:m.tid||2})),cierres:r.res.cierres,corto:r.cmp.gougeMax,min:r.jobStats.total});})`, motor())(cual, tipo, st)
  return JSON.parse(r) as { moves: Mov[]; cierres: number; corto: number; min: number }
}

/** Dónde entra en la fresa un rayo que sale del eje: `dx` a lo largo del eje, `f` de ángulo, punta a radio `rt`. */
function entra(fr: Fresa, dx: number, f: number, rt: number): number | null {
  const cf = Math.cos(f), sf = Math.abs(Math.sin(f))
  if (cf <= 0.05 || Math.abs(dx) >= fr.R) return null
  const sale = sf < 1e-9 ? Infinity : Math.sqrt(fr.R * fr.R - dx * dx) / sf // por un lado de la fresa
  if (fr.tipo === "flat") { const e = rt / cf; return e <= sale ? e : null }
  const c = rt + fr.R, b = c * cf, q = b * b - (dx * dx + c * c - fr.R * fr.R) // la bola: esfera con centro a R de la punta
  return q < 0 ? null : b - Math.sqrt(q)
}
/** Lo que queda de material (radio) en rayos a `x` del eje, uno cada 5°, después de todo el recorrido. */
function queda(moves: Mov[], fresas: Record<number, Fresa>, x: number) {
  const N = 72, top = new Array<number>(N).fill(19)
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1], b = moves[i]
    if (b.t === "R") continue
    const fr = fresas[b.tid ?? 2]
    const ra = a.p[1] * a.a[1] + a.p[2] * a.a[2], rb = b.p[1] * b.a[1] + b.p[2] * b.a[2], ta = Math.atan2(a.a[1], a.a[2])
    let dt = (Math.atan2(b.a[1], b.a[2]) - ta) % (2 * Math.PI); if (dt > Math.PI) dt -= 2 * Math.PI; else if (dt < -Math.PI) dt += 2 * Math.PI
    if (Math.min(Math.abs(a.p[0] - x), Math.abs(b.p[0] - x)) > fr.R + Math.abs(b.p[0] - a.p[0])) continue
    // como lo mueve la máquina: X, giro y altura en línea recta
    const n = Math.max(1, Math.ceil(Math.hypot(b.p[0] - a.p[0], dt * 17, rb - ra) / 0.1))
    for (let q = 1; q <= n; q++) {
      const u = q / n, xt = a.p[0] + (b.p[0] - a.p[0]) * u, th = ta + dt * u, rt = ra + (rb - ra) * u
      for (let j = Math.ceil((th - 0.4) / (2 * Math.PI / N)); j <= Math.floor((th + 0.4) / (2 * Math.PI / N)); j++) {
        const e = entra(fr, x - xt, j * 2 * Math.PI / N - th, rt), k = ((j % N) + N) % N
        if (e !== null && e < top[k]) top[k] = e
      }
    }
  }
  return top
}
/** ¿Cuánto se mete una fresa PLANA de radio 3 en la garganta? Disco de la punta contra la forma exacta. */
function mordida(moves: Mov[]) {
  const dentro = (x: number, y: number, z: number) => {
    if (Math.abs(x) > 30) return -1
    const r = Math.hypot(y, z)
    return Math.abs(x) <= 10 ? Math.min(9 - r, 30 - Math.abs(x)) : Math.max(Math.min(15 - r, Math.abs(x) - 10), 9 - r)
  }
  let peor = 0
  for (let i = 1; i < moves.length; i++) {
    const a = moves[i - 1], b = moves[i]
    if (b.t === "R") continue
    const ra = a.p[1] * a.a[1] + a.p[2] * a.a[2], rb = b.p[1] * b.a[1] + b.p[2] * b.a[2], ta = Math.atan2(a.a[1], a.a[2])
    let dt = (Math.atan2(b.a[1], b.a[2]) - ta) % (2 * Math.PI); if (dt > Math.PI) dt -= 2 * Math.PI; else if (dt < -Math.PI) dt += 2 * Math.PI
    const n = Math.max(1, Math.ceil(Math.hypot(b.p[0] - a.p[0], dt * 17, rb - ra) / 0.25))
    for (let q = 0; q <= n; q++) {
      const u = q / n, th = ta + dt * u, rr = ra + (rb - ra) * u, s = Math.sin(th), c = Math.cos(th), px = a.p[0] + (b.p[0] - a.p[0]) * u
      for (let i2 = -6; i2 <= 6; i2++) for (let j2 = -6; j2 <= 6; j2++) {
        const du = i2 / 2, w = j2 / 2
        if (du * du + w * w > 8.98) continue // dentro del radio de 3, sin la mera orilla
        const e = dentro(px + du, rr * s + w * c, rr * c - w * s)
        if (e > peor) peor = e
      }
    }
  }
  return peor
}
const PLANA6: Record<number, Fresa> = { 2: { tipo: "flat", R: 3 } }
const peor = (v: number[], ideal: number) => Math.max(...v.map((r) => r - ideal))

for (const [nombre, st] of [["espiral", {}], ["anillos", { pattern: "rings" }]] as [string, object][])
  test(`fresa plana · ${nombre}: no queda cuña al pie de las paredes de la garganta`, async () => {
    const r = await maquina("garganta", "flat", st)
    // a 0.1 mm de cada pared el piso (radio 9) debe quedar limpio en toda la vuelta; antes quedaban hasta 6 mm
    for (const x of [-9.9, 9.9]) assert.ok(peor(queda(r.moves, PLANA6, x), 9) <= 0.05, `sobra ${peor(queda(r.moves, PLANA6, x), 9).toFixed(3)} mm en x=${x}`)
    for (const x of [-9, 0, 9]) assert.ok(peor(queda(r.moves, PLANA6, x), 9) <= 0.05, `sobra en el piso, x=${x}`)
    assert.equal(r.cierres, 2, "un anillo de cierre por pared")
    assert.ok(mordida(r.moves) <= 0.05, `la vuelta de cierre se mete ${mordida(r.moves).toFixed(3)} mm en la pieza`)
    assert.equal(r.corto, 0, "el simulador no debe marcar «Cortó de más»")
  })

test("fresa plana · sólo un sector: el arco de cierre llega al pie de la pared dentro del sector", async () => {
  const r = await maquina("garganta", "flat", { sector: { on: true, a0: -60, a1: 60 } })
  const v = queda(r.moves, PLANA6, 9.9), dentro = v.filter((_, k) => { const g = k * 5; return g <= 50 || g >= 310 })
  assert.ok(peor(dentro, 9) <= 0.05, `sobra ${peor(dentro, 9).toFixed(3)} mm dentro del sector`)
  assert.ok(mordida(r.moves) <= 0.05)
})

test("fresa de bola: junto a la pared sólo queda el redondeo que la bola no puede quitar", async () => {
  const r = await maquina("garganta", "ball", {})
  // la bola de radio 3 parada al pie de la pared (centro en x = 7) deja, a 0.5 mm de la pared, 12 − √(9 − 2.5²) de radio
  const ideal = 12 - Math.sqrt(9 - 2.5 * 2.5)
  for (const x of [-9.5, 9.5]) { const s = peor(queda(r.moves, { 2: { tipo: "ball", R: 3 } }, x), ideal); assert.ok(s <= 0.08, `sobra ${s.toFixed(3)} mm sobre el redondeo en x=${x}`) }
  assert.equal(r.cierres, 2)
})

test("repaso de restos con bola de 3 mm: el arco de cierre deja el redondeo de la fresa chica, no una cuña", async () => {
  const r = await maquina("garganta", "ball", { detail: true, detailTool: 7 })
  const fresas: Record<number, Fresa> = { 2: { tipo: "ball", R: 3 }, 7: { tipo: "ball", R: 1.5 } }
  assert.ok(r.moves.some((m) => m.tid === 7), "debe haber repaso con la fresa chica")
  // la bola de radio 1.5 al pie de la pared (centro en x = 8.5) deja, a 0.5 mm de la pared, 10.5 − √(1.5² − 1²) de radio
  const ideal = 10.5 - Math.sqrt(1.5 * 1.5 - 1)
  for (const x of [-9.5, 9.5]) { const s = peor(queda(r.moves, fresas, x), ideal); assert.ok(s <= 0.08, `sobra ${s.toFixed(3)} mm sobre el redondeo en x=${x}`) }
})

test("una pieza sin hombros (polín cuadrado) no recibe vueltas de más", async () => {
  const r = await maquina("polin", "flat", {})
  assert.equal(r.cierres, 0)
})
