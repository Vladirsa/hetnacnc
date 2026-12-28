// Pruebas de la medición fina de «Cortó de más» del Laboratorio CAM: ¿avisa de mordidas chicas, también en pendientes?
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-mordidas.test.ts`
//
// Antes cada casilla se comparaba contra sus vecinas más 0.2 mm, y en una pendiente eso escondía mordidas de 0.4 mm. Aquí se
// hunde a propósito un programa bueno y se exige que lo detecte, y que con el programa bueno no haya falsas alarmas.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
function motor() {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  vm.runInContext("function setBusy(){}", ctx)
  return ctx
}
type Caso = { kind: "top3" | "rot4" | "idx4"; pieza: "piramide" | "moldura" | "polin"; fresa: "flat" | "ball" | number; st?: object }
/** Calcula el trabajo y lo compara tal cual y hundido `mm` milímetros (todo el corte, o sólo cerca de una X). */
async function revisa(c: Caso, mm: number, soloEnX: number | null = null) {
  const r = await vm.runInContext(`(async(c,mm,soloEnX)=>{
    const rev=(pf,n=120)=>{const t=[],P=(x,r,q)=>[x,r*Math.cos(q),r*Math.sin(q)];for(let k=0;k<n;k++){const a=k/n*2*Math.PI,b=(k+1)/n*2*Math.PI;
      for(let i=1;i<pf.length;i++){const [x0,r0]=pf[i-1],[x1,r1]=pf[i];t.push(...P(x0,r0,a),...P(x1,r1,a),...P(x1,r1,b),...P(x0,r0,a),...P(x1,r1,b),...P(x0,r0,b));}
      const [xa,ra]=pf[0],[xb,rb]=pf[pf.length-1];t.push(xa,0,0,...P(xa,ra,b),...P(xa,ra,a),xb,0,0,...P(xb,rb,a),...P(xb,rb,b));}return t;};
    const v=[[-20,-20,-20],[20,-20,-20],[20,20,-20],[-20,20,-20],[0,0,-0.5]]; // pirámide con caras a casi 45°
    const tri={piramide:()=>[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,2,1],[0,3,2]].flatMap(t=>t.flatMap(i=>v[i])),moldura:()=>rev([[-20,12],[-4,12],[0,8],[8,8],[8,13],[20,13]]),polin:()=>boxTris([-20,-12,-12],[20,12,12])}[c.pieza]();
    const M=buildMesh(new Float32Array(tri)),top=c.kind==='top3';
    Object.assign(S,top?{M,frame:'top',stock:{type:'box',min:[-25,-25,-20],max:[25,25,0]},machine:JSON.parse(JSON.stringify(MACHINES.r3))}:{M,frame:'rot',stock:{type:'cyl',x0:-24,x1:24,r:19,rPart:17},machine:JSON.parse(JSON.stringify(MACHINES.r4))});
    S.fixtures=[];S.toolId=typeof c.fresa==='number'?c.fresa:2;if(typeof c.fresa==='string')Object.assign(tool(),{type:c.fresa,D:6,fluteLen:25});
    const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
    Object.assign(S.strat,{kind:c.kind,rough:false,stepover:1.2},c.st||{});const t=await armarTrabajo();
    const malos=t.moves.map(m=>m.t==='R'||(soloEnX!==null&&Math.abs(m.p[0]-soloEnX)>0.6)?m:{...m,p:top?[m.p[0],m.p[1],m.p[2]-mm]:V.sub(m.p,V.mul(m.a,mm))});
    const h=cutCompare(malos);let rojas=0;for(const d of h.map.dev)if(d<0)rojas++;
    return JSON.stringify({bueno:t.cmp.gougeMax,hundido:h.gougeMax,pct:h.gougePct,at:h.gougeAt,rojas,movs:t.moves.length});})`, motor())(c, mm, soloEnX)
  return JSON.parse(r) as { bueno: number; hundido: number; pct: number; at: [number, number] | null; rojas: number; movs: number }
}
const CASOS: [string, Caso][] = [
  ["3 ejes, pirámide a 45°, bola", { kind: "top3", pieza: "piramide", fresa: "ball" }],
  ["3 ejes, pirámide a 45°, cónica", { kind: "top3", pieza: "piramide", fresa: 4 }],
  ["4 ejes continuo, moldura, bola", { kind: "rot4", pieza: "moldura", fresa: "ball" }],
  ["4 ejes continuo, moldura, cónica", { kind: "rot4", pieza: "moldura", fresa: 4 }],
  ["4 ejes continuo, polín, plana", { kind: "rot4", pieza: "polin", fresa: "flat" }],
  ["4 ejes por caras, moldura, bola", { kind: "idx4", pieza: "moldura", fresa: "ball" }],
]
for (const [nombre, c] of CASOS)
  test(`${nombre}: el programa bueno sale limpio y 0.15 mm de más se avisan`, async () => {
    const r = await revisa(c, 0.15)
    assert.ok(r.movs > 200)
    assert.equal(r.bueno, 0, "falsa alarma con el programa bueno")
    // la mordida se mide a la cara más cercana: en una pendiente de 45° bajar 0.15 mm son 0.106 mm
    assert.ok(r.hundido > 0.09 && r.hundido < 0.19, `midió ${r.hundido.toFixed(3)} mm`)
    assert.ok(r.rojas > 50, "se pinta de rojo en «Comparar»")
  })

test("una mordida angosta en plena pendiente se detecta y se dice dónde", async () => {
  // sólo se hunden los puntos cerca de X = −2, a media rampa de 45° de la moldura
  const r = await revisa({ kind: "rot4", pieza: "moldura", fresa: "ball" }, 0.35, -2)
  assert.equal(r.bueno, 0)
  assert.ok(r.hundido > 0.15 && r.hundido < 0.4, `midió ${r.hundido.toFixed(3)} mm`)
  assert.ok(Math.abs(r.at![0] + 2) < 4, `cerca de X −2 (dijo ${r.at![0]})`)
})

test("distancia a la pieza: la misma que revisando todas las caras una por una", () => {
  const r = JSON.parse(vm.runInContext(`(()=>{const M=buildMesh(new Float32Array([...cylTris(-20,-4,10),...cylTris(-4,4,7),...boxTris([4,-9,-9],[20,9,9])]));let peor=0,s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
    for(let k=0;k<400;k++){const x=-24+rnd()*48,y=-14+rnd()*28,z=-14+rnd()*28;let m=1e18;for(let t=0;t<M.nT;t++)m=Math.min(m,d2Triangulo(M.pos,t*9,x,y,z));
      // referencia sin fórmulas de zonas: la cara cuadriculada
      if(k<40){let q=1e18;for(let t=0;t<M.nT;t++){const o=t*9,P=M.pos;for(let i=0;i<=20;i++)for(let j=0;j<=20-i;j++){const u=i/20,v=j/20,w=1-u-v,d=(P[o]*w+P[o+3]*u+P[o+6]*v-x)**2+(P[o+1]*w+P[o+4]*u+P[o+7]*v-y)**2+(P[o+2]*w+P[o+5]*u+P[o+8]*v-z)**2;if(d<q)q=d;}}if(Math.sqrt(m)>Math.sqrt(q)+1e-6||Math.sqrt(q)-Math.sqrt(m)>0.6)peor=99;}
      peor=Math.max(peor,Math.abs(distanciaAPieza(M,x,y,z,1e6)-Math.sqrt(m)));}
    return JSON.stringify({peor});})()`, motor())) as { peor: number }
  assert.ok(r.peor < 1e-5, `difiere ${r.peor}`)
})
