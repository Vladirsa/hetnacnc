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

/* Una cónica larga se queda sin filo (25 mm) antes de llegar a su diámetro completo: ahí el perfil se aplana. La búsqueda
   del contacto sobre una arista suponía que el perfil siempre sube y se saltaba el contacto bueno junto al extremo de la
   arista: la punta bajaba hasta 5 mm de más en 3 ejes y 0.4 mm en una moldura a 45° en 4 ejes. */
test("fresa cónica larga: junto al extremo de una arista la punta no baja de más (3 y 4 ejes)", async () => {
  const r = JSON.parse(await vm.runInContext(`(()=>{const o={tres:{},aristas4:{}};
    for(const id of [4,12]){const tl=toolById(id),R=tl.D/2-1e-4;let p3=0,p4=0;
      // 3 ejes: pirámide empinada (aristas largas), con uno de cada dos puntos justo sobre una arista
      const a=4,H=40,v=[[-a,-a,0],[a,-a,0],[a,a,0],[-a,a,0],[0,0,H]],T=[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,2,1],[0,3,2]];
      const ce=caidaExacta(buildMesh(new Float32Array(T.flatMap(t=>t.flatMap(i=>v[i])))),tl);
      for(let k=0;k<160;k++){const x=((k+0.5)/160*2-1)*a,y=k%2?x:x*0.93;let m=-1e9; // referencia: puntos muy juntos bajo la fresa
        for(let i=0;i<=60;i++){const d=i/60*R,h=toolH(tl,d);for(let j=0;j<72;j++){const q=j*Math.PI/36,u=Math.max(Math.abs(x+d*Math.cos(q)),Math.abs(y+d*Math.sin(q)))/a;if(u<=1)m=Math.max(m,H*(1-u)-h);}}
        p3=Math.max(p3,m-ce(x,y));}
      // 4 ejes: moldura con una rampa de 45° entre dos cilindros; las aristas de la malla quedan de frente cada 3°
      const pf=[[-20,12],[2,12],[6,8],[20,8]],t=[],n=120,P=(x,r,q)=>[x,r*Math.cos(q),r*Math.sin(q)];
      for(let k=0;k<n;k++){const q=k/n*2*Math.PI,w=(k+1)/n*2*Math.PI;for(let i=1;i<pf.length;i++){const [x0,r0]=pf[i-1],[x1,r1]=pf[i];t.push(...P(x0,r0,q),...P(x1,r1,q),...P(x1,r1,w),...P(x0,r0,q),...P(x1,r1,w),...P(x0,r0,w));}
        t.push(-20,0,0,...P(-20,12,w),...P(-20,12,q),20,0,0,...P(20,8,q),...P(20,8,w));}
      const cr=caidaRadial(buildMesh(new Float32Array(t)),tl),rad=x=>x<2?12:x<6?14-x:8;
      for(let k=0;k<60;k++)for(const x of [4,5.6,5.96,6.2,7]){let m=0;for(let i=-60;i<=60;i++){const u=i/60*R;m=Math.max(m,rad(x+u)-toolH(tl,Math.abs(u)));}p4=Math.max(p4,m-cr(x,k*1.5*Math.PI/180));}
      o.tres[id]=p3;o.aristas4[id]=p4;}
    return JSON.stringify(o);})()`, motor()))
  for (const id of ["4", "12"]) {
    assert.ok(r.tres[id] <= 0.02, `3 ejes, fresa ${id}: baja ${r.tres[id].toFixed(3)} mm de más`)
    assert.ok(r.aristas4[id] <= 0.02, `4 ejes, fresa ${id}: baja ${r.aristas4[id].toFixed(3)} mm de más`)
  }
})
