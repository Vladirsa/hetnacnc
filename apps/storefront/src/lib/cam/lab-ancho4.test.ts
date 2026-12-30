// Pruebas del ancho de fresa en 4 ejes del Laboratorio CAM: el motor siempre tiene que mirar la fresa completa.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-ancho4.test.ts`
//
// Cuando el paso de muestreo era fino, la rejilla recortaba el ancho de la fresa para terminar antes: veía sólo el centro
// y el desbaste bajaba hasta 0.5 mm dentro de la pieza junto a las esquinas.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))

/** Polín cuadrado de 24 mm y 20 de largo, de una barra redonda. Devuelve lo que se cortó de más y lo que sobró. */
async function polin(st: object, toolId: number) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  const r = await vm.runInContext(`(async(st,toolId)=>{
    const M=buildMesh(new Float32Array(boxTris([-10,-12,-12],[10,12,12])));
    Object.assign(S,{M,frame:'rot',stock:{type:'cyl',x0:-14,x1:14,r:20,rPart:12*Math.SQRT2},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r4)),toolId});
    const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3;
    Object.assign(S.strat,{kind:'rot4',lead:0,rough:true,rsd:1.7,rso:3,rallow:0.4,roughTool:0},st);
    const w=await armarTrabajo();return JSON.stringify({mas:w.cmp.gougeMax,sobra:w.cmp.excessP95});})`, ctx)(st, toolId)
  return JSON.parse(r) as { mas: number; sobra: number }
}

test("con paso de muestreo fino el desbaste no se mete en la pieza", async () => {
  for (const [st, tl] of [[{ stepover: 1, step: 0.12 }, 2], [{ stepover: 1, step: 0.12, roughTool: 3 }, 2]] as [object, number][]) {
    const r = await polin(st, tl)
    assert.ok(r.mas <= 0.02, `se comió ${r.mas} mm con ${JSON.stringify(st)}`); assert.ok(r.sobra < 0.1, `sobró ${r.sobra}`)
  }
})
