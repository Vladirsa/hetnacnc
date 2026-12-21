// Pruebas: `cd apps/storefront && bun test src/lib/muebles/aperturas.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { aMueble } from "@/lib/generador/ensamble"

import { aperturasDeMueble, aperturasDePiezas, ladoDeBisagra, puntoAbierto } from "./aperturas"
import { PLANTILLAS, armar, estadoDe } from "./estudio"

type Pt = [number, number, number]
const esquinas = (p: Parameters<typeof aMueble>[0]): Pt[] => p.contorno.flatMap(([u, v]) => [aMueble(p, u, v, 0) as Pt, aMueble(p, u, v, p.grosor) as Pt])

test("las dos puertas del ropero abren hacia el frente, cada una sobre su bisagra", () => {
  const { mueble } = armar(estadoDe("ropero"))
  const a = aperturasDeMueble(mueble)
  const izq = mueble.piezas.findIndex((p) => p.nombre === "Puerta izquierda"), der = mueble.piezas.findIndex((p) => p.nombre === "Puerta derecha")
  for (const [i, orillaLibre] of [[izq, "max"], [der, "min"]] as const) {
    const ap = a.piezas[i]!, p = mueble.piezas[i]
    assert.equal(ap.tipo, "giro")
    const pts = esquinas(p), xs = pts.map((q) => q[0])
    const libre = pts.filter((q) => Math.abs(q[0] - (orillaLibre === "max" ? Math.max(...xs) : Math.min(...xs))) < 0.01)
    const bis = pts.filter((q) => Math.abs(q[0] - (orillaLibre === "max" ? Math.min(...xs) : Math.max(...xs))) < 0.01)
    // la orilla libre sale al frente (y menor) casi todo el ancho de la puerta; la de la bisagra casi no se mueve
    for (const q of libre) assert.ok(puntoAbierto(ap, 1, q)[1] < p.desfase - 400, `${p.nombre}: la orilla libre sale al frente`)
    for (const q of bis) assert.ok(Math.hypot(puntoAbierto(ap, 1, q)[0] - q[0], puntoAbierto(ap, 1, q)[1] - q[1]) <= p.grosor * 1.6, `${p.nombre}: la bisagra se queda en su lugar`)
    // cerrada (t = 0) no se mueve, y abrir no cambia el tamaño de la puerta
    assert.deepEqual(puntoAbierto(ap, 0, pts[0]), pts[0])
    const d = (u: Pt, v: Pt) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])
    assert.ok(Math.abs(d(puntoAbierto(ap, 1, pts[0]), puntoAbierto(ap, 1, pts[5])) - d(pts[0], pts[5])) < 1e-6)
  }
  // abiertas no chocan entre sí: cada una queda de su lado
  const medio = 500
  for (const q of esquinas(mueble.piezas[izq])) assert.ok(puntoAbierto(a.piezas[izq]!, 1, q)[0] <= medio + 1)
  for (const q of esquinas(mueble.piezas[der])) assert.ok(puntoAbierto(a.piezas[der]!, 1, q)[0] >= medio - 1)
  // las dos jaladeras siguen a su puerta
  assert.deepEqual(a.accesorios.filter(Boolean).length, 2)
})

test("los cajones de la cómoda salen completos, escalonados: el de abajo más que el de arriba", () => {
  const { mueble } = armar(estadoDe("comoda"))
  const a = aperturasDeMueble(mueble)
  const salida = (n: number) => {
    const idx = mueble.piezas.map((p, i) => ({ p, i })).filter((x) => x.p.nombre.startsWith(`Cajón ${n}:`)).map((x) => x.i)
    assert.equal(idx.length, 6, `el cajón ${n} trae sus 6 piezas`)
    const ms = idx.map((i) => a.piezas[i])
    assert.ok(ms.every((x) => x && x.tipo === "corre"))
    const y = ms.map((x) => (x as { mover: Pt }).mover[1])
    assert.ok(y.every((v) => v === y[0]), "todas las piezas del cajón corren lo mismo")
    return -y[0]
  }
  const s = [1, 2, 3, 4].map(salida)
  assert.ok(s.every((v) => v > 100 && v < 400), String(s))
  assert.ok(s[0] > s[1] && s[1] > s[2] && s[2] > s[3], `el cajón 1 (abajo) sale más: ${s}`)
  assert.equal(a.accesorios.filter(Boolean).length, mueble.accesorios.filter((x) => x.tipo === "jaladera").length)
})

test("en todas las plantillas: sólo se mueven puertas y cajones, y nada se mete al mueble", () => {
  let conAlgo = 0
  for (const pl of PLANTILLAS) {
    const { mueble } = armar(estadoDe(pl.id))
    const a = aperturasDeMueble(mueble)
    assert.equal(a.piezas.length, mueble.piezas.length)
    assert.equal(a.accesorios.length, mueble.accesorios.length)
    mueble.piezas.forEach((p, i) => {
      const ap = a.piezas[i]
      if (!ap) return assert.ok(p.rol !== "puerta" || p.plano !== "frontal", `${pl.id} ${p.nombre}: una puerta sin apertura`)
      assert.ok(["puerta", "frente", "cajon"].includes(p.rol), `${pl.id} ${p.nombre} (${p.rol}) no debería moverse`)
      // abierta, ninguna esquina queda más atrás que cerrada (abre hacia afuera)
      const pts = esquinas(p), atras = Math.max(...pts.map((q) => q[1]))
      for (const q of pts) assert.ok(puntoAbierto(ap, 1, q)[1] <= atras + 0.01, `${pl.id} ${p.nombre}: se mete al mueble`)
    })
    if (a.piezas.some(Boolean)) conAlgo++
  }
  assert.ok(conAlgo >= 15, `sólo ${conAlgo} plantillas con algo que abrir`)
})

test("sin el mueble armado, el lado de la bisagra se lee de las cazoletas y da las mismas aperturas", () => {
  let puertas = 0
  const lados = new Set<string>()
  for (const pl of PLANTILLAS) for (const frente of [undefined, ...(pl.frentes || [])]) {
    const { mueble } = armar({ ...estadoDe(pl.id), ...(frente ? { frente } : {}) } as ReturnType<typeof estadoDe>)
    assert.deepEqual(aperturasDePiezas(mueble.piezas, mueble.accesorios), aperturasDeMueble(mueble), `${pl.id} ${frente || ""}`)
    for (const p of mueble.piezas) if (p.rol === "puerta" && p.plano === "frontal") {
      puertas++
      lados.add(ladoDeBisagra(p))
    }
  }
  assert.ok(puertas > 60, `${puertas} puertas revisadas`)
  assert.deepEqual([...lados].sort(), ["arriba", "der", "izq"])
})
