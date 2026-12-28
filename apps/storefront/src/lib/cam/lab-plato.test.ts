// Pruebas del choque con el plato y el contrapunto en 4 ejes (Laboratorio CAM).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-plato.test.ts`
//
// El motor dice cuánta barra libre falta y de qué tamaño cabe el plato. Aquí se comprueba con una cuenta aparte, por
// fuerza bruta: se busca si algún punto del plato o del contrapunto queda dentro de la fresa, la tuerca o el husillo.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
type V3 = [number, number, number]
type Suj = { checked: boolean; plato: number; punto: number; cabePlato: number; cabePunto: number; quien: Record<string, Record<string, number>> }
type Caso = { libre: number; plaD?: number; cpA?: number; cpL?: number; voladizo?: number; kind?: string; tuerca?: number; husillo?: number }
const LARGO = 60 // la pieza mide 60 mm; `libre` = barra libre a cada lado
const PIEZA = `()=>{const cil=(x0,x1,r)=>{const t=[],n=64;for(let k=0;k<n;k++){const a=k/n*2*Math.PI,b=(k+1)/n*2*Math.PI,p=(x,q)=>[x,r*Math.cos(q),r*Math.sin(q)];t.push(...p(x0,a),...p(x1,a),...p(x1,b),...p(x0,a),...p(x1,b),...p(x0,b),x0,0,0,...p(x0,b),...p(x0,a),x1,0,0,...p(x1,a),...p(x1,b));}return t;};
  return [...cil(-30,-10,15),...cil(-10,10,9),...cil(10,30,15)];}`

async function corre(c: Caso) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  const r = await vm.runInContext(`(async(c)=>{
    const m=JSON.parse(JSON.stringify(MACHINES.r4));Object.assign(m,{plaD:c.plaD||0,cpA:c.cpA||0,cpL:c.cpL||0,spD:c.husillo??80,spL:120});
    const M=buildMesh(new Float32Array((${PIEZA})()));Object.assign(S,{M,frame:'rot',stock:{type:'cyl',x0:-30-c.libre,x1:30+c.libre,r:19,rPart:15},machine:m,toolId:2});S.fixtures=sujecionDe(S.stock,m);
    Object.assign(tool(),{type:'flat',D:6,shankD:6,fluteLen:20,stickout:c.voladizo||30,holderD:c.tuerca||50,holderLen:36});
    const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
    Object.assign(S.strat,{kind:c.kind||'rot4',rough:true,stepover:2,clear:2});const r=await armarTrabajo();
    return JSON.stringify({suj:r.res.suj,F:S.fixtures,x0:S.stock.x0,x1:S.stock.x1,moves:r.moves.filter(m=>m.t!=='R').map(m=>({p:m.p,a:m.a})),rapidos:r.jobStats.rapid.suj});})`, ctx)(c)
  return JSON.parse(r) as { suj: Suj; F: { type: string; x0: number; x1: number; r: number }[]; x0: number; x1: number; moves: { p: V3; a: V3 }[]; rapidos: number }
}
/** Fuerza bruta: ¿cuántos mm hay que alejar un disco macizo de radio R (que empieza en X = cara y sigue hacia afuera) para que nada lo toque? */
function faltaBruta(moves: { p: V3; a: V3 }[], c: Caso, cara: number, R: number, lado: 1 | -1) {
  const so = c.voladizo || 30
  const partes: [number, number][] = [[3, 0], [3 + 1, 20], [(c.tuerca || 50) / 2 + 2, so], [(c.husillo ?? 80) / 2 + 2, so + 36]]
  let peor = 0
  for (const { p, a } of moves) {
    const h = p[1] * a[1] + p[2] * a[2], lat = p[1] * a[2] - p[2] * a[1]
    for (const [r, h0] of partes) for (let u = -R; u <= R; u += 0.5) { // u = de costado, en el disco
      if (Math.abs(u - lat) >= r || Math.sqrt(Math.max(0, R * R - u * u)) <= h + h0) continue // no alcanza de ancho, o el disco queda por debajo
      const alcance = Math.sqrt(r * r - (u - lat) ** 2)
      const f = lado < 0 ? cara - (p[0] - alcance) : p[0] + alcance - cara
      if (f > peor) peor = f
    }
  }
  return peor
}

test("los mm que faltan junto al plato son los de la cuenta por fuerza bruta", async () => {
  for (const c of [{ libre: 6, plaD: 125 }, { libre: 15, plaD: 100, tuerca: 42 }, { libre: 4, plaD: 160, voladizo: 45 }, { libre: 10, plaD: 80 }] as Caso[]) {
    const r = await corre(c), b = faltaBruta(r.moves, c, r.x0, c.plaD! / 2, -1)
    assert.ok(r.suj.checked)
    assert.ok(Math.abs(r.suj.plato - b) < 0.1, `Ø${c.plaD}, ${c.libre} mm libres: el motor dice ${r.suj.plato.toFixed(2)} y la cuenta aparte ${b.toFixed(2)}`)
  }
})
test("con la barra que pide el aviso, libra; con 2 mm menos, no", async () => {
  const c: Caso = { libre: 6, plaD: 125, cpA: 55, cpL: 30 }, r = await corre(c), falta = Math.max(r.suj.plato, r.suj.punto)
  assert.ok(falta > 10, `falta ${falta}`)
  const bien = await corre({ ...c, libre: c.libre + falta + 0.1 }), corta = await corre({ ...c, libre: c.libre + falta - 2 })
  assert.equal(Math.max(bien.suj.plato, bien.suj.punto), 0)
  assert.ok(Math.max(corta.suj.plato, corta.suj.punto) > 1.5)
  assert.equal(faltaBruta(bien.moves, c, bien.x0, 62.5, -1), 0)
})
test("«libra un plato de hasta Ø…»: uno de ese tamaño pasa y uno 3 mm más grande pega", async () => {
  const r = await corre({ libre: 6 })
  assert.ok(r.suj.cabePlato > 20)
  const D = Math.floor(r.suj.cabePlato * 2)
  assert.equal((await corre({ libre: 6, plaD: D })).suj.plato, 0)
  assert.ok((await corre({ libre: 6, plaD: D + 3 })).suj.plato > 0)
  assert.equal(faltaBruta(r.moves, { libre: 6 }, r.x0, D / 2, -1), 0)
})
test("contrapunto: el cuerpo de atrás de la punta también cuenta", async () => {
  const c: Caso = { libre: 5, plaD: 60, cpA: 60, cpL: 12 }, r = await corre(c), b = faltaBruta(r.moves, c, r.x1 + 12, 60, 1)
  assert.ok(b > 3 && Math.abs(r.suj.punto - b) < 0.1, `motor ${r.suj.punto.toFixed(2)}, cuenta aparte ${b.toFixed(2)}`)
  assert.equal((await corre({ ...c, cpA: 20 })).suj.punto, 0) // cuerpo bajito: la tuerca le pasa por encima
})
test("con barra de sobra a los lados cualquier plato libra, y la fresa sola también se revisa", async () => {
  const r = await corre({ libre: 60 })
  assert.deepEqual([r.suj.plato, r.suj.punto, r.suj.cabePlato, r.suj.cabePunto], [0, 0, 0, 0])
  const sin = await corre({ libre: 1, plaD: 70, tuerca: 6, husillo: 0, voladizo: 80 }) // la fresa sale 3 mm de la pieza y sólo hay 1; el zanco pide 1 mm más de holgura
  assert.ok(Math.abs(sin.suj.plato - 3) < 0.1 && sin.suj.quien.plato.cutter === 1, `falta ${sin.suj.plato}`)
})
test("por caras (indexado): nunca dice que libra si la cuenta aparte dice que pega", async () => {
  const c: Caso = { libre: 6, plaD: 125, kind: "idx4" }, r = await corre(c), b = faltaBruta(r.moves, c, r.x0, 62.5, -1)
  assert.ok(r.suj.checked && b > 5 && r.suj.plato >= b - 0.1 && r.suj.plato < b + 3, `motor ${r.suj.plato.toFixed(2)}, cuenta aparte ${b.toFixed(2)}`)
})
test("sin medidas la sujeción es la de siempre, y el retiro rápido pasa por encima de la más alta", async () => {
  const r = await corre({ libre: 4 })
  assert.deepEqual(r.F, [{ type: "chuck", x0: -68, x1: -36, r: 31 }, { type: "tail", x0: 36, x1: 60, r: 9 }])
  const alto = await corre({ libre: 40, plaD: 125 })
  assert.equal(alto.rapidos, 0)
})
