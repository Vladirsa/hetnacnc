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

/* Los puntos seguidos se juntan en rectas para que el programa no sea enorme. Antes sólo se revisaba el último punto quitado
   contra la recta: en una superficie que curva muy despacio el error se sumaba y la fresa se comía la loma. */
test("juntar puntos en rectas: ningún punto quitado queda a más de 0.004 mm de la recta que lo reemplaza", () => {
  const r = JSON.parse(vm.runInContext(`(()=>{const a=[0,0,1],o={};
    const aparta=(pts,out)=>{let peor=0,k=0;for(const q of pts){while(k<out.length-2&&pts.indexOf(q)>pts.indexOf(out[k+1]))k++;const A=out[k].p,C=out[k+1].p,d=V.sub(C,A),L2=V.dot(d,d);let u=L2>0?V.dot(V.sub(q.p,A),d)/L2:0;u=Math.max(0,Math.min(1,u));peor=Math.max(peor,V.dist(q.p,V.madd(A,d,u)));}return peor;};
    const curva=(fz,n=300)=>Array.from({length:n},(_,i)=>({p:[i*0.4,0,fz(i*0.4)],a,st:0}));
    let s=5;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
    for(const [k,f] of Object.entries({loma:x=>-x*x/1600,onda:x=>0.5*Math.sin(x/15),recta:x=>-x*0.1,escalon:x=>x<50?0:-3,ruido:x=>rnd()*0.01})){const p=curva(f),q=simplify(p);
      let largo=0;for(let i=1;i<q.length;i++)largo=Math.max(largo,V.dist(q[i-1].p,q[i].p));o[k]={n:q.length,aparta:aparta(p,q),largo,puntas:q[0]===p[0]&&q[q.length-1]===p[p.length-1]};}
    // ida y vuelta sobre la misma línea: no se borra la ida
    const iv=simplify([0,1,2,3,4,5,4,3,2,1].map(x=>({p:[x,0,0],a,st:0})));o.idaVuelta=iv.map(q=>q.p[0]);
    // donde cambia el estado o la dirección de la fresa se queda el punto
    o.estado=simplify([0,0,0,2,2,2,0,0].map((st,i)=>({p:[i,0,0],a,st}))).map(q=>q.p[0]);
    o.giro=simplify([0,0,0,10,10,10].map((g,i)=>({p:[i,0,0],a:[0,Math.sin(g*DEG),Math.cos(g*DEG)],st:0}))).map(q=>q.p[0]);
    return JSON.stringify(o);})()`, motor()))
  for (const k of ["loma", "onda", "recta", "escalon", "ruido"]) {
    assert.ok(r[k].aparta <= 0.004 + 1e-9, `${k}: se aparta ${r[k].aparta.toFixed(4)} mm`)
    assert.ok(r[k].largo <= 40.5, `${k}: tramo de ${r[k].largo.toFixed(1)} mm`)
    assert.ok(r[k].puntas, `${k}: conserva el primero y el último`)
  }
  assert.ok(r.recta.n <= 8 && r.loma.n < 60, `sí junta puntos (recta ${r.recta.n}, loma ${r.loma.n} de 300)`)
  assert.deepEqual(r.idaVuelta, [0, 5, 1])
  assert.deepEqual(r.estado, [0, 2, 3, 5, 6, 7])
  assert.deepEqual(r.giro, [0, 2, 3, 5])
})

test("la pieza de muestra con la que abre el laboratorio sale sin cortes de más", async () => {
  const r = JSON.parse(await vm.runInContext(`(async()=>{const sm=SAMPLES.relief,M=buildMesh(new Float32Array(sm.fn())),dz=M.bmax[2];
    Object.assign(S,{M,frame:'top',stock:{type:'box',min:[M.bmin[0],M.bmin[1],M.bmin[2]],max:[M.bmax[0],M.bmax[1],dz+1]},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r3)),toolId:sm.tool});
    const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
    Object.assign(S.strat,sm.strat);const t=await armarTrabajo();return JSON.stringify({de:t.cmp.gougeMax,at:t.cmp.gougeAt,movs:t.moves.length});})()`, motor()))
  assert.ok(r.movs > 1000)
  assert.equal(r.de, 0, `corta ${r.de.toFixed(3)} mm de más en ${r.at}`)
})
