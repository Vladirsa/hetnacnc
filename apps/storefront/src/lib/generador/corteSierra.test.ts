import { expect, test } from "bun:test"

import { muebleCompleto, ladosPieza } from "./componentes"
import { type PiezaSierra, planSierra } from "./corteSierra"
import { acomodarEnTablero } from "./acomodoHojas"
import { piezasTendidas } from "./piezasTendidas"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, armarEscena, plantilla } from "./escenaMuebles"
import { herrajeDe } from "./herrajes"
import { TABLEROS_INICIO } from "./tableros"

const o = { largo: 2440, ancho: 1220, disco: 3.2, canteo: 5 }
for (const [id] of PLANTILLAS)
  for (const veta of ["libre", "largo"] as const)
    test(`${id}, veta ${veta}: todas las piezas una vez, dentro de la hoja y con el disco entre ellas`, () => {
      const pl = plantilla(id), e = armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } })
      const m = muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
      const idx = m.piezas.map((_, i) => i).filter((i) => m.piezas[i].grosor === 16)
      const ps: PiezaSierra[] = idx.map((i) => { const l = ladosPieza(m.piezas[i]); return { id: String(i), n: i + 1, nombre: m.piezas[i].nombre, largo: l.a, ancho: l.b, veta } })
      const r = planSierra(ps, o)
      const W = o.largo - 10, H = o.ancho - 10, vistas: string[] = []
      for (const h of r.hojas) {
        let y = -o.disco
        for (const t of h.tiras) {
          expect(t.y).toBeGreaterThanOrEqual(y + o.disco - 1e-3); y = t.y + t.h
          expect(y).toBeLessThanOrEqual(H + 1e-3)
          let x = -o.disco
          for (const tr of t.tramos) {
            expect(tr.x).toBeGreaterThanOrEqual(x + o.disco - 1e-3); x = tr.x + tr.w
            expect(x).toBeLessThanOrEqual(W + 1e-3)
            let yy = -o.disco
            for (const q of tr.piezas) {
              expect(q.y).toBeGreaterThanOrEqual(yy + o.disco - 1e-3); yy = q.y + q.h
              expect(yy).toBeLessThanOrEqual(t.h + 1e-3)
              const lados = [q.p.largo, q.p.ancho].sort((a, b) => a - b), puesta = [tr.w, q.h].sort((a, b) => a - b)
              expect(Math.abs(lados[0] - puesta[0]) + Math.abs(lados[1] - puesta[1])).toBeLessThan(0.1)
              if (veta === "largo") expect(tr.w).toBeGreaterThanOrEqual(q.h - 0.1)
              vistas.push(q.p.id)
            }
          }
        }
      }
      expect([...vistas, ...r.noCaben.map((p) => p.id)].sort()).toEqual(ps.map((p) => p.id).sort())
      const router = acomodarEnTablero(idx.map((i) => ({ id: String(i), nombre: "", trazos: piezasTendidas([m.piezas[i]]), veta, cantidad: 1 })), { largo: 2440, ancho: 1220, separacion: 8, margen: 10, conVeta: veta === "largo", etiquetas: false })
      // de lado a lado no debe gastar más hojas que el router
      expect(r.hojas.length).toBeLessThanOrEqual(router.hojas.length) // el disco come menos que la fresa
    })
