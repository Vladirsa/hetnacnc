// Pruebas de «Sobrante» y «Cortó de más» en piezas grandes (Laboratorio CAM).
// Correr: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/lab-sobrante.test.ts`
//
// En una hoja completa la casilla del simulador mide casi 3 mm. Antes el corte se marcaba cada 0.7 casillas y con una
// fresa de punta delgada aparecían hasta 4 mm de sobrante que no existían. Aquí se compara contra la superficie que de
// verdad deja la fresa, calculada aparte: el recorrido muy fino y la forma de la fresa escrita con sus fórmulas.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import vm from "node:vm"

const DIR = path.join(process.cwd(), "public", "cam-lab")
const FUENTES = ["lab-01-motor.js", "lab-02-estrategias.js"].map((f) => new vm.Script(readFileSync(path.join(DIR, f), "utf-8"), { filename: f }))
type V3 = [number, number, number]
type Grid = { H: number[]; Hx: number[] | null; nx: number; ny: number; nt: number; cell: number; dT: number; x0: number; y0: number }
function enLab<T>(codigo: string, datos: unknown): T {
  const ctx = vm.createContext({ location: { search: "" }, window: {}, console, URLSearchParams, performance, setTimeout })
  for (const s of FUENTES) s.runInContext(ctx)
  return JSON.parse(vm.runInContext(`JSON.stringify((function(e){${codigo}})(${JSON.stringify(datos)}))`, ctx))
}
const TAN = Math.tan((3.6 * Math.PI) / 180), COS = Math.cos((3.6 * Math.PI) / 180), SEN = Math.sin((3.6 * Math.PI) / 180)
/** Altura del filo sobre la punta a una distancia d del centro. */
const FRESAS: Record<string, { tl: object; R: number; h: (d: number) => number }> = {
  conica: { tl: { type: "taperball", D: 6.35, r: 0.5, taper: 3.6, fluteLen: 60, stickout: 60 }, R: 3.175, h: (d) => (d <= 0.5 * COS ? 0.5 - Math.sqrt(0.25 - d * d) : 0.5 - 0.5 * SEN + (d - 0.5 * COS) / TAN) },
  bola: { tl: { type: "ball", D: 6, r: 3, fluteLen: 20 }, R: 3, h: (d) => 3 - Math.sqrt(Math.max(0, 9 - d * d)) },
  plana: { tl: { type: "flat", D: 6, fluteLen: 20 }, R: 3, h: () => 0 },
}
const corta = (stock: object, tl: object, pts: V3[]) => enLab<Grid>(`Object.assign(tool(),e.tl);const B=stockTracker(e.stock),tl=tool();for(let i=1;i<e.pts.length;i++)B.cutSeg(e.pts[i-1],e.pts[i],tl);const G=B.grid();return{...G,H:Array.from(G.H),Hx:G.Hx?Array.from(G.Hx):null};`, { stock, tl, pts })

for (const [nom, w, h] of [["chica", 120, 100], ["puerta", 800, 2000], ["hoja completa", 1220, 2440]] as [string, number, number][])
  for (const [fresa, F] of Object.entries(FRESAS))
    test(`bloque · ${nom} · ${fresa}: cada casilla queda a la altura que deja la fresa`, () => {
      // líneas largas (como quedan después de juntar puntos), unas planas y otras subiendo
      const pts: V3[] = [], lineas: [V3, V3][] = [], so = fresa === "conica" ? 0.4 : 1.2, n = Math.round(30 / so)
      for (let k = 0; k <= n; k++) { const y = -15 + k * so, a: V3 = [-30, y, -6], b: V3 = [30, y, k % 2 ? -6 : -3]; lineas.push([a, b]); pts.push(...(k % 2 ? [b, a] : [a, b])) }
      const G = corta({ type: "box", min: [-w / 2, -h / 2, -20], max: [w / 2, h / 2, 0] }, F.tl, pts), H = G.Hx ?? G.H
      let peor = 0, casillas = 0
      for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) {
        const x = G.x0 + (i + 0.5) * G.cell, y = G.y0 + (j + 0.5) * G.cell
        if (Math.abs(x) > 24 || Math.abs(y) > 10) continue
        if (nom === "chica" && (i + 7 * j) % 9) continue // con una muestra basta
        let z = 0
        for (const [a, b] of lineas) { const dy = a[1] - y; if (Math.abs(dy) > F.R) continue
          for (let u = -F.R; u <= F.R; u += 0.01) { const d = Math.hypot(u, dy); if (d > F.R) continue; const v = a[2] + ((b[2] - a[2]) * (x + u + 30)) / 60 + F.h(d); if (v < z) z = v } }
        casillas++; peor = Math.max(peor, Math.abs(H[j * G.nx + i] - z))
      }
      assert.ok(casillas > 60, `se revisaron ${casillas} casillas`)
      assert.ok(peor < 0.02, `la peor casilla difiere ${peor.toFixed(3)} mm`)
    })

test("cilindro grande (Ø150 × 1200): con punta delgada tampoco aparece sobrante que no existe", () => {
  const pts: V3[] = [], so = 0.4, F = FRESAS.conica
  for (let u = 0; u <= 60; u += 1 / 90) { const th = u * 2 * Math.PI; pts.push([-12 + u * so, 20 * Math.sin(th), 20 * Math.cos(th)]) }
  const G = corta({ type: "cyl", r: 75, x0: -600, x1: 600 }, F.tl, pts), H = G.Hx ?? G.H
  let peor = 0, n = 0
  for (let i = 0; i < G.nx; i++) { const x = G.x0 + (i + 0.5) * G.cell; if (Math.abs(x) > 9) continue
    for (let j = 0; j < G.nt; j++) { n++; peor = Math.max(peor, H[j * G.nx + i] - 20) } }
  // entre dos vueltas a 0.4 mm la bola de R0.5 deja una cresta de 0.042 mm; de ahí no debe pasar
  assert.ok(n > 1000 && peor < 0.075, `sobra hasta ${peor.toFixed(3)} mm en ${n} casillas`)
})

test("una fresa más delgada que la casilla: el rápido sabe que ya pasó, y el sobrante sólo cuenta lo cortado de verdad", () => {
  const r = enLab<{ libre: number; H: number; Hx: number; despues: number }>(`
    Object.assign(tool(),{type:'flat',D:1,fluteLen:10});const tl=tool(),B=stockTracker({type:'box',min:[-600,-1200,-20],max:[600,1200,0]});
    const G0=B.grid(),i=300,j=300,cx=G0.x0+(i+.5)*G0.cell,cy=G0.y0+(j+.5)*G0.cell,c=j*G0.nx+i;
    B.cutSeg([cx-5,cy+1,-4],[cx+5,cy+1,-4],tl);const G=B.grid(),libre=B.depth([cx,cy+1,-4],tl),antes=G.Hx[c],aprox=G.H[c];
    B.cutSeg([cx-5,cy,-3],[cx+5,cy,-3],tl);return{libre,H:aprox,Hx:antes,despues:B.grid().Hx[c]};`, null)
  assert.deepEqual(r, { libre: 0, H: -4, Hx: 0, despues: -3 })
})
