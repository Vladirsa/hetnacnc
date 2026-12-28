// Pruebas del cálculo en un hilo aparte del Laboratorio CAM (public/cam-lab/lab-calculo-hilo.js).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-hilo.test.ts`
//
// Se corre el archivo del hilo tal cual, con un mensajero de mentira que copia los datos igual que el navegador
// (structuredClone): si el resultado llevara algo que no se puede copiar (una función), aquí truena.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const lee = (f: string) => readFileSync(path.join(DIR, f), "utf-8")
type Msg = { t: string; id?: number; r?: any; mensaje?: string; nombre?: string }

function abreHilo(search = "?v=r1&motor=lab-01-motor.js%3Fv%3Dr14&estrategias=lab-02-estrategias.js%3Fv%3Dr29") {
  const mensajes: Msg[] = []
  const base: Record<string, unknown> = { location: { search }, console, URLSearchParams, performance, setTimeout }
  const ctx = vm.createContext(base)
  base.self = ctx
  base.importScripts = (...fs: string[]) => { for (const f of fs) vm.runInContext(lee(f.split("?")[0]), ctx, { filename: f }) }
  base.postMessage = (m: Msg) => { mensajes.push(structuredClone(m)) }
  vm.runInContext(lee("lab-calculo-hilo.js"), ctx, { filename: "lab-calculo-hilo.js" })
  return { ctx, mensajes }
}
/** Bloque de X × Y × Z con la cara de arriba en Z 0, listo para calcular en 3 ejes. */
const PREPARA = `(function(X,Y,Z,extra){
  const M=buildMesh(new Float32Array(boxTris([-X/2,-Y/2,-Z],[X/2,Y/2,-1])));
  Object.assign(S,{M,frame:'top',stock:{type:'box',min:[-X/2-3,-Y/2-3,-Z],max:[X/2+3,Y/2+3,0]},fixtures:[],machine:JSON.parse(JSON.stringify(MACHINES.r3)),toolId:2});
  const sp=surfacePoints(M);S.cloudF=buildPointGrid(sp.pts,Math.max(sp.spacing*3,1.2));S.cloudC=buildPointGrid(sp.pts,Math.max(6,M.diag/18));S.cloudSpacing=sp.spacing;S.cloudN=sp.pts.length/3|0;
  Object.assign(S.strat,{kind:'top3',rough:true,stepover:2},extra||{});
  if(S.strat.dos&&S.strat.dos.on)S.dosInfo={zPlane:-Z/2,box:[-X/2-3,X/2+3,-Y/2-3,Y/2+3],c:[0,0],top:-1}; // en la página lo arma el montaje de la pieza
  return {id:7,datos:datosDelCalculo(),pieza:piezaDelCalculo()};})`

async function calcula(x: number, y: number, z: number, extra = "null", antes = "") {
  const h = abreHilo()
  const m = structuredClone(vm.runInContext(`${PREPARA}(${x},${y},${z},${extra})`, h.ctx))
  const otro = abreHilo() // la pieza y los parámetros llegan por mensaje a un hilo limpio, como en la página
  if (antes) vm.runInContext(antes, otro.ctx)
  await (otro.ctx as any).self.onmessage({ data: m })
  return { ...otro, fin: otro.mensajes.find((q) => q.t === "fin"), error: otro.mensajes.find((q) => q.t === "error") }
}

test("el hilo avisa que está listo, y no carga archivos que no son del laboratorio", () => {
  assert.equal(abreHilo().mensajes[0].t, "listo")
  assert.throws(() => abreHilo("?motor=https://otro.sitio/x.js&estrategias=lab-02-estrategias.js"), /Falta un archivo/)
  assert.throws(() => abreHilo("?motor=../lab-01-motor.js&estrategias=lab-02-estrategias.js"), /Falta un archivo/)
})
test("calcula una placa completa y el resultado se puede copiar a la página", async () => {
  const { fin, error } = await calcula(60, 40, 8)
  assert.equal(error, undefined, error?.mensaje)
  const r = fin!.r
  assert.equal(fin!.id, 7)
  assert.ok(r.moves.length > 50 && r.jobStats.total > 0)
  assert.equal(r.cmp.checked, true)
  assert.equal(r.mapa.dev.length, r.mapa.gx * r.mapa.gy, "lleva el mapa de «Comparar»")
  assert.equal(r.res.choques, 0)
  assert.ok(r.moves.every((m: any) => m.pm.every(Number.isFinite)))
})
test("dos caras: el material que dejó la cara también se puede copiar a la página", async () => {
  // en dos caras viaja además la rejilla del material (para armar la pieza completa): sólo puede llevar datos
  const { fin, error } = await calcula(60, 40, 8, JSON.stringify({ dos: { on: true, lado: "A", eje: "x", plano: 50, pasa: 1, n: 4, pa: 6, pg: 3, calle: 10, marco: 12, reg: false, rd: 6, rt: 0, rp: 3 } }))
  assert.equal(error, undefined, error?.mensaje)
  const G = fin!.r.rejilla
  assert.ok(G, "lleva la rejilla")
  assert.equal(G.H.length, G.nx * G.ny)
  assert.equal(fin!.r.cmp.gougeMax, 0)
})
test("un trabajo que pide demasiados puntos se explica en vez de llenar la memoria", async () => {
  const { fin, error } = await calcula(600, 600, 600, "null", "TOPE_PUNTOS=2e5") // tope chico: la prueba no necesita gastar toda esa memoria
  assert.ok(!fin, "debía detenerse en el tope") // sin imprimir el resultado: son cientos de miles de puntos
  assert.equal(error!.nombre, "Error")
  assert.match(error!.mensaje!, /más de 0\.2 millones de puntos.*606 × 606 × 600 mm.*Montar pieza/)
})
test("la firma cambia con lo que altera el resultado y no con lo demás", () => {
  const { ctx } = abreHilo()
  const f = (c: string) => vm.runInContext(`(function(){const a=firmaDelCalculo();${c};return a!==firmaDelCalculo();})()`, ctx)
  assert.equal(f("S.strat.stepover+=1"), true)
  assert.equal(f("tool().D+=1"), true)
  assert.equal(f("S.machine.maxFeed+=1"), true)
  assert.equal(f("S.tools.push({id:99,D:3})"), false, "agregar otra fresa a la biblioteca no invalida el trabajo")
  assert.equal(f("S.partName='otro nombre'"), false)
})
