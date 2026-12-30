// Pruebas de los 4 ejes moviendo también Y (cortar con el costado de la bola) del Laboratorio CAM.
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-costado.test.ts`
//
// La fresa se inclina alrededor del centro de la bola, así que la pieza tiene que salir idéntica. Se comprueba con dos
// jueces que no comparten cuentas con el motor: la simulación de material y un lector del G-code que mueve X, Y, Z y A
// como lo haría el control y mide, en cada instante, a qué distancia queda la bola de la pieza.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const FUENTES = [["public", "cam-lab", "lab-01-motor.js"], ["public", "cam-lab", "lab-02-estrategias.js"], ["cam-servidor", "lab-03-posprocesadores.js"]].map((p) => new vm.Script(readFileSync(path.join(process.cwd(), ...p), "utf-8"), { filename: p[p.length - 1] }))
function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  return ctx
}
type Res = { mas: number; p95: number; max: number; min: number; los4: number; regresos: number; costado: { pct: number; y: number } | null; choques: number; porta: { checked: boolean; hits: number }; material: { checked: boolean; hits: number }; rapidos: number; programa: string }

/** Polín cuadrado de 24 × 30 mm de una barra redonda: desbaste con plana de 6 mm y acabado con bola de 6 mm. */
async function polin(g: number, st: object = {}, toolId = 1) {
  const r = await vm.runInContext(`(async(g,st,toolId)=>{
    const M=buildMesh(new Float32Array(boxTris([-15,-12,-12],[15,12,12])));
    Object.assign(S,{M,frame:'rot',partName:'POLIN',stock:{type:'cyl',x0:-19,x1:19,r:20,rPart:12*Math.SQRT2},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r4)),toolId});
    const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3;
    Object.assign(S.strat,{kind:'rot4',lead:0,rough:true,rsd:3,rso:3,rallow:0.4,roughTool:toolId===2?0:2,stepover:1,step:0.6,costado:{on:g>0,g}},st);
    const w=await armarTrabajo(),m=w.moves;S.moves=m;let f=0,c4=0,regresos=0;
    for(let i=1;i<m.length;i++){if(m[i].t!=='F'||m[i].rough||m[i-1].t!=='F')continue;f++;const da=m[i].ang[0]-m[i-1].ang[0];if([0,1,2].every(c=>Math.abs(m[i].pm[c]-m[i-1].pm[c])>5e-4)&&Math.abs(da)>5e-4)c4++;if(da<-1e-6)regresos++;}
    return JSON.stringify({mas:w.cmp.gougeMax,p95:w.cmp.excessP95,max:w.cmp.excessMax,min:w.jobStats.total,los4:c4/f,regresos,costado:w.res.costado,choques:w.res.choques,porta:w.hold,material:w.jobStats.rapid.stock,rapidos:w.jobStats.rapid.hits,programa:postProcess().text});})`, motor())(g, st, toolId)
  return JSON.parse(r) as Res
}
/** Corre el acabado del programa como lo haría el control (los cuatro ejes en proporción) y devuelve la distancia más
    chica y la más grande entre el centro de la bola y el cuadrado de 24 × 24, lejos de las puntas. */
function corre(programa: string, sentido: 1 | -1, lineas = programa.split(/\r?\n/)) {
  const e: Record<string, number> = { X: 0, Y: 0, Z: 50, A: 0 }; let g = 0, acabado = false, min = Infinity, max = -Infinity, n = 0, yMax = 0
  for (const cruda of lineas) {
    const l = cruda.replace(/\(.*?\)/g, ""); if (/\bT1\b.*M6/.test(l)) acabado = true
    const d: Record<string, number> = {}; for (const [, k, v] of l.matchAll(/([A-Z])(-?[\d.]+)/g)) { if (k === "G" && (v === "0" || v === "1")) g = Number(v); else d[k] = Number(v) }
    if (/G(28|53|4|92)\b/.test(l) || !["X", "Y", "Z", "A"].some((k) => k in d)) continue
    const a = { ...e }; for (const k of ["X", "Y", "Z", "A"]) if (k in d) e[k] = d[k]
    if (!acabado || g !== 1 || Math.abs(e.A - a.A) < 1e-6) continue
    for (let q = 1; q <= 4; q++) {
      const u = q / 4, w = (k: string) => a[k] + (e[k] - a[k]) * u, A = (sentido * w("A") * Math.PI) / 180, y = w("Y"), z = w("Z") + 3
      if (Math.abs(w("X")) > 11) continue
      const py = Math.abs(y * Math.cos(A) + z * Math.sin(A)), pz = Math.abs(-y * Math.sin(A) + z * Math.cos(A)), dist = Math.hypot(Math.max(0, py - 12), Math.max(0, pz - 12))
      n++; if (dist < min) min = dist; if (dist > max) max = dist; yMax = Math.max(yMax, Math.abs(y))
    }
  }
  return { min, max, n, yMax }
}

test("la pieza sale igual, los cuatro ejes se mueven a la vez y el giro nunca regresa", async () => {
  const centro = await polin(0), lado = await polin(15)
  assert.equal(centro.costado, null); assert.ok(centro.los4 < 0.01)
  assert.ok(lado.costado && lado.costado.pct > 99, JSON.stringify(lado.costado)); assert.ok(lado.los4 > 0.6, `sólo el ${Math.round(lado.los4 * 100)} % mueve los cuatro`)
  assert.equal(lado.regresos, 0); assert.equal(lado.choques, 0); assert.equal(lado.rapidos, 0)
  assert.ok(lado.mas <= 0.02 && centro.mas <= 0.02, `se comió ${lado.mas}`)
  assert.ok(Math.abs(lado.p95 - centro.p95) < 0.03, `sobrante ${centro.p95} → ${lado.p95}`)
  assert.ok(Math.abs(lado.min / centro.min - 1) < 0.02, `tiempo ${centro.min} → ${lado.min}`)
  // las revisiones que antes se rendían con la fresa fuera del centro
  assert.ok(lado.porta.checked && !lado.porta.hits); assert.ok(lado.material.checked && !lado.material.hits)

  // el programa, leído por otro lado: la bola de 3 mm de radio siempre toca la pieza y nunca se mete
  const c = [corre(centro.programa, 1), corre(centro.programa, -1)], b = [corre(lado.programa, 1), corre(lado.programa, -1)]
  for (const q of c) assert.ok(q.n > 1000 && q.min > 2.97 && q.max < 3.04, `centro ${JSON.stringify(q)}`) // al centro, un cuadrado sale igual gire a donde gire
  const bien = b.filter((q) => q.min > 2.97 && q.max < 3.04)
  assert.equal(bien.length, 1, JSON.stringify(b)); assert.ok(bien[0].yMax > 3.5, `Y sólo llegó a ${bien[0].yMax}`)
  assert.ok(b.some((q) => q.min < 2), "con el giro al revés la pieza sale mal: por eso el reporte pide comprobar el sentido")
})
test("sólo aplica a fresa de bola, y nunca al desbaste", async () => {
  const plana = await polin(15, {}, 2); assert.equal(plana.costado, null); assert.ok(corre(plana.programa.replace(/T2 M6/g, "T1 M6"), 1).yMax < 0.05)
  const lado = await polin(20); const des = lado.programa.split(/\r?\n/), i = des.findIndex((l) => /\bT1\b.*M6/.test(l))
  assert.ok(i > 100); assert.ok(des.slice(0, i).every((l) => { const y = /Y(-?[\d.]+)/.exec(l.replace(/\(.*?\)/g, "")); return !y || Math.abs(Number(y[1])) < 0.05 || /G0/.test(l) }), "el desbaste movió Y")
})
test("donde el porta o el zanco pegarían se inclina menos, sin choques y sin que A regrese", () => {
  const r = JSON.parse(vm.runInContext(`(()=>{
    const pts=[];for(let i=0;i<=720;i++){const t=i*DEG;pts.push({p:[i/720,15*Math.sin(t),15*Math.cos(t)],a:[0,Math.sin(t),Math.cos(t)],st:0});}
    const antes=pts.map(q=>V.madd(q.p,q.a,3)),t0=pts.map(q=>Math.atan2(q.a[1],q.a[2]));
    // un estorbo entre 200° y 260° que sólo deja inclinar 6°
    const inc=(T,a)=>{const c=V.madd(T,a,3),r=Math.atan2(c[1],c[2]);let d=Math.atan2(a[1],a[2])-r;d=Math.atan2(Math.sin(d),Math.cos(d));return[((r*RAD)+360)%360,d*RAD];};
    const chk=(T,a)=>{const[r,d]=inc(T,a);return r>200&&r<260&&d>6?'holder':0;},c={n:0,s:0,full:0,y:0};inclinaPasada(pts,18*DEG,3,chk,c);
    let corrido=0,choca=0,regresa=0,maxi=0,mini=99;for(let i=0;i<pts.length;i++){const q=pts[i];corrido=Math.max(corrido,V.dist(V.madd(q.p,q.a,3),antes[i]));if(chk(q.p,q.a))choca++;const d=inc(q.p,q.a)[1];maxi=Math.max(maxi,d);mini=Math.min(mini,d);
      if(i){const o=pts[i-1];let g=Math.atan2(q.a[1],q.a[2])-Math.atan2(o.a[1],o.a[2]);g=Math.atan2(Math.sin(g),Math.cos(g));if(g<=0)regresa++;}}
    return JSON.stringify({corrido,choca,regresa,maxi,mini,pct:c.full/c.n});})()`, motor()) as string)
  assert.ok(r.corrido < 1e-9, `el centro de la bola se movió ${r.corrido}`); assert.equal(r.choca, 0); assert.equal(r.regresa, 0)
  assert.ok(Math.abs(r.maxi - 18) < 1e-6 && r.mini >= -1e-6 && r.mini <= 6 + 1e-6, JSON.stringify(r)); assert.ok(r.pct > 0.3 && r.pct < 0.85, JSON.stringify(r))
})
