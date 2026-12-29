// Pruebas del desbaste por niveles en 4 ejes del Laboratorio CAM (giro continuo y caras indexadas).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-desbaste4.test.ts`
//
// Antes el nivel más hondo se tomaba de zonas fuera de la pieza (el eje de giro) y el desbaste repetía completa la última
// vuelta tres o cuatro veces sin cortar nada: 12 de los 44 minutos de la pieza de prueba. Además cada nivel recorría
// toda la pieza aunque sólo faltara material en una garganta. Aquí se revisa que cada pasada quite material y que, aun
// así, no quede más material que el sobrante pedido.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
type Pasada = { x0: number; x1: number; rmin: number; quita: number; repite: boolean }
type Res = { pasadas: Pasada[]; prof: number; mas: number; queda: { hombro: number; garganta: number }; total: number }

/** Eje con garganta: Ø30 (X −30 a −10), Ø18 (−10 a 10), Ø30 (10 a 30). Fresa plana de 6 mm, sobrante 0.4 mm. */
async function desbasta(st: object, barra: { r: number; sq?: number }, roughTool = 0) {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  const r = await vm.runInContext(`(async(st,barra,roughTool)=>{
    const t=[],cil=(x0,x1,r)=>{const n=96;for(let k=0;k<n;k++){const a=k/n*2*Math.PI,b=(k+1)/n*2*Math.PI,p=(x,q)=>[x,r*Math.cos(q),r*Math.sin(q)];t.push(...p(x0,a),...p(x1,a),...p(x1,b),...p(x0,a),...p(x1,b),...p(x0,b),x0,0,0,...p(x0,a),...p(x0,b),x1,0,0,...p(x1,b),...p(x1,a));}};
    cil(-30,-10,15);cil(-10,10,9);cil(10,30,15);const M=buildMesh(new Float32Array(t));
    Object.assign(S,{M,frame:'rot',stock:{type:'cyl',x0:-34,x1:34,rPart:15,...barra},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r4)),toolId:roughTool?1:2});
    const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3;
    Object.assign(S.strat,{kind:'rot4',lead:0,rough:true,rsd:2.5,rso:3,rallow:0.4,stepover:3,step:1.5,roughTool},st);
    const w=await armarTrabajo(),m=w.moves,T=stockTracker(S.stock),G=T.grid(),pasadas=[],vistos=new Map();let c=null,antes=0;
    const suma=()=>{let s=0;for(const h of G.H)s+=h;return s;};
    for(let i=1;i<m.length;i++){const a=m[i-1],b=m[i];if(!b.rough){if(c){c.quita=antes-suma();c=null;}continue;}
      if(b.t==='R'){if(c){c.quita=antes-suma();c=null;}continue;}
      if(!c){antes=suma();c={x0:1e9,x1:-1e9,rmin:1e9,quita:0,repite:true};pasadas.push(c);}
      T.cutSeg(a.p,b.p,toolById(b.tid));if(b.t==='F'){c.x0=Math.min(c.x0,b.p[0]);c.x1=Math.max(c.x1,b.p[0]);c.rmin=Math.min(c.rmin,Math.hypot(b.p[1],b.p[2]));
        // por caras: ¿ya había pasado por este mismo lugar, así de hondo? (cara, línea y X a 1 mm)
        const s=b.a[1],k=b.a[2],z=b.p[1]*s+b.p[2]*k,q=[Math.round(Math.atan2(s,k)*100),Math.round((b.p[1]*k-b.p[2]*s)*100),Math.round(b.p[0])].join();if(!(vistos.get(q)<=z+0.01)){c.repite=false;vistos.set(q,z);}}}
    if(c)c.quita=antes-suma();
    // lo más alto que quedó en la garganta y en los cilindros, lejos de los hombros y de las puntas
    let hombro=0,garganta=0;for(let j=0;j<G.nt;j++)for(let i=0;i<G.nx;i++){const x=G.x0+(i+0.5)*G.cell,h=G.H[j*G.nx+i];if(Math.abs(x)<9)garganta=Math.max(garganta,h);else if(Math.abs(x)>10.5&&Math.abs(x)<29)hombro=Math.max(hombro,h);}
    return JSON.stringify({pasadas:pasadas.filter(p=>p.x1>=p.x0),prof:w.res.maxDepth,mas:w.cmp.gougeMax,queda:{hombro,garganta},total:w.jobStats.total});})`, ctx)(st, barra, roughTool)
  return JSON.parse(r) as Res
}
const revisa = (r: Res) => {
  assert.ok(r.pasadas.length > 0)
  // por líneas, junto a la esquina de la barra una línea puede encontrar su franja ya cortada por la vecina
  const inutiles = r.pasadas.filter((p) => p.quita <= 1)
  assert.ok(inutiles.length <= r.pasadas.length * 0.04, `${inutiles.length} de ${r.pasadas.length} pasadas no quitan material: ${JSON.stringify(inutiles.slice(0, 3))}`)
  assert.ok(r.mas <= 0.02, `se comió ${r.mas} mm de la pieza`)
}

for (const [nombre, st] of [["espiral", {}], ["líneas a lo largo", { rrot: "lines" }], ["sólo un sector", { sector: { on: true, a0: -80, a1: 80 } }]] as [string, object][])
  test(`giro continuo, ${nombre}: ninguna pasada repite y la garganta se trabaja sola`, async () => {
    const r = await desbasta(st, { r: 20 * Math.SQRT2, sq: 20 }); revisa(r)
    assert.ok(Math.abs(r.prof - (20 * Math.SQRT2 - 9)) < 0.1, `profundidad ${r.prof}`)
    const hondas = r.pasadas.filter((p) => p.rmin < 13)
    assert.ok(hondas.length && hondas.every((p) => p.x0 > -10.1 && p.x1 < 10.1), JSON.stringify(hondas.map((p) => [p.x0, p.x1])))
    assert.ok(Math.abs(Math.min(...r.pasadas.map((p) => p.rmin)) - 9.4) < 0.06)
    if (!("sector" in st)) { assert.ok(r.queda.garganta < 9.5, `garganta ${r.queda.garganta}`); assert.ok(r.queda.hombro < 15.6, `cilindros ${r.queda.hombro}`) }
  })
test("barra casi a la medida: con fresa de desbaste aparte no marca error y no repite", async () => {
  const r = await desbasta({}, { r: 15.2 }, 2)
  assert.ok(r.pasadas.length >= 1 && r.pasadas.length <= 3, `${r.pasadas.length} pasadas`); assert.ok(r.mas <= 0.02); assert.ok(r.queda.garganta < 9.5)
})
test("4 caras: ninguna línea del desbaste vuelve a pasar completa por donde ya pasó", async () => {
  const r = await desbasta({ kind: "idx4", faces: 4, step: 3 }, { r: 20 * Math.SQRT2, sq: 20 })
  assert.ok(r.mas <= 0.02, `se comió ${r.mas}`); assert.ok(r.pasadas.length > 20)
  assert.equal(r.pasadas.filter((p) => p.repite).length, 0)
})
