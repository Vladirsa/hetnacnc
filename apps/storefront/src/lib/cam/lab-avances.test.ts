// Pruebas del avance automático y del refrigerante del Laboratorio CAM.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-avances.test.ts`
//
// La vara es la Calculadora CNC del sitio (tablas de fabricante): con fresas delgadas el laboratorio no debe pedir más
// avance que ella. Hasta dic 2026 todas las fresas salían con la carga por filo de una de 6 mm.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"
import { calcRouter } from "../calculadora/router"

const FUENTES = [["public", "cam-lab", "lab-01-motor.js"], ["public", "cam-lab", "lab-02-estrategias.js"], ["cam-servidor", "lab-03-posprocesadores.js"]].map((p) => new vm.Script(readFileSync(path.join(process.cwd(), ...p), "utf-8"), { filename: p[p.length - 1] }))
type Fresa = { id: number; name: string; type: string; D: number; tipD: number; flutes: number; stickout: number }
type Av = { rpm: number; feed: number; plunge: number }
function lab<T>(codigo: string): T {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  return JSON.parse(vm.runInContext(`JSON.stringify((function(){S.machine=JSON.parse(JSON.stringify(MACHINES.r3));S.machine.maxFeed=1e5;${codigo}})())`, ctx))
}
const MAT: Record<string, string> = { mdf: "mdf", pino: "madera_blanda", dura: "madera_dura", acrilico: "acrilico", aluminio: "aluminio" }
const calculadora = (t: Fresa, mat: string) => {
  const D = t.type === "taperball" ? t.tipD : t.D
  const r = calcRouter({ maquina: "taller", rpm_max: 24000, avance_max: 1e5, material: MAT[mat], diametro: D, filos: t.flutes, tipo_fresa: t.type === "vbit" ? "v" : t.type === "flat" ? "upcut" : "bola", material_fresa: "carburo", voladizo: t.stickout, operacion: t.type === "vbit" ? "grabado_v" : "acabado", paso_pct: Math.min(100, (0.5 / D) * 100) }) as unknown as { datos: { avance: number } }
  return r.datos.avance
}

for (const mat of Object.keys(MAT)) test(`fresas delgadas y en V · ${mat}: el avance no pasa del de la Calculadora CNC, ni se queda ridículo`, () => {
  const l = lab<{ t: Fresa; a: Av }[]>(`S.feeds.mat='${mat}';return DEFAULT_TOOLS.filter(t=>t.type==='taperball'||t.type==='vbit'||((t.type==='ball'||t.type==='flat')&&t.D<4)).map(t=>{S.toolId=t.id;return{t,a:feedsCalc()}})`)
  assert.equal(l.length, 7)
  for (const { t, a } of l) { const c = calculadora(t, mat); assert.ok(a.feed <= c * 1.1 && a.feed >= c * 0.2, `${t.name}: laboratorio ${a.feed}, calculadora ${c}`) }
})
test("la bola de 6 mm en MDF queda igual que siempre", () => {
  assert.deepEqual(lab<Av>("const f=feedsCalc();return{rpm:f.rpm,feed:f.feed,plunge:f.plunge}"), { rpm: 23873, feed: 7162, plunge: 2149 })
})
test("cambiar de fresa o de material cambia el avance; escrito a mano se respeta, y la de desbaste se calcula por su cuenta", () => {
  const r = lab<{ gruesa: number; fina: number; alu: number; mano: number; propio: number }>(`
    S.toolId=4;S.feeds.mat='pino';const fina=feedsCalc().feed,gruesa=feedsCalc(toolById(9)).feed;S.feeds.mat='aluminio';const alu=feedsCalc().feed;
    S.feeds.auto=false;S.feeds.vc=450;S.feeds.fz=0.05;const mano=feedsCalc().feed;S.feeds.auto=true;Object.assign(tool(),{rpm:18000,feed:1500});return{fina,gruesa,alu,mano,propio:feedsCalc().feed}`)
  assert.deepEqual(r, { fina: 1920, gruesa: 10743, alu: 514, mano: 2400, propio: 1500 })
})
test("refrigerante «según el material»: en madera no sale en el programa; en aluminio sí; y el elegido a mano manda", () => {
  const prog = (mat: string, cool: string) => lab<string>(`S.feeds.mat='${mat}';S.post.cool='${cool}';S.post.ctrl='mach3';S.frame='top';S.partName='x';S.stock={type:'box',min:[-20,-20,-10],max:[20,20,0]};S.zero.top='tc';
    const id=tool().id;S.moves=[[0,0,20,'R'],[0,0,2,'R'],[0,0,-2,'P'],[10,0,-2,'F'],[10,0,20,'R']].map(([x,y,z,t],i,a)=>({p:[x,y,z],pm:[x,y,z],a:[0,0,1],ang:[0,0],t,tid:id,len:i?Math.hypot(x-a[i-1][0],z-a[i-1][2]):0}));return postProcess().text`)
  for (const m of ["mdf", "pino", "dura", "acrilico"]) assert.doesNotMatch(prog(m, "auto"), /\bM[789]\b/)
  assert.match(prog("aluminio", "auto"), /\bM8\b[\s\S]*\bM9\b/)
  assert.match(prog("mdf", "M7"), /\bM7\b/)
  assert.doesNotMatch(prog("aluminio", "none"), /\bM[789]\b/)
})
