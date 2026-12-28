// Pruebas: `cd apps/storefront && bun test src/lib/muebles/revisor.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "./estudio"
import { buscarAhorroHoja, revisarRapido } from "./revisor"

const MDF = { id: "2440x1220", largo: 2440, ancho: 1220 }
const LASER = { id: "1300x900", largo: 1300, ancho: 900 }
const opciones = (h: { largo: number; ancho: number }) => ({ largo: h.largo, ancho: h.ancho, separacion: 8.35, margen: 10, conVeta: false, etiquetas: false })

function entrada(estado = estadoDe("ropero"), hoja = MDF) {
  const { mueble, avisos } = armar(estado)
  return { estado, mueble, avisos, acomodo: acomodarMueble(mueble, opciones(hoja)), hoja, conVeta: false }
}

test("con la hoja de cada tablero, la sugerencia sólo le cambia la hoja al tablero donde algo no cabe", () => {
  const estado = estadoDe("ropero")
  const { mueble, avisos } = armar(estado)
  // la melamina marcada en una hoja muy chica (como si se cortara en la de láser); el fondo, en la suya
  const chica = (material: string) => (material.startsWith("melamina") ? LASER : MDF)
  const acomodo = acomodarMueble(mueble, { ...opciones(MDF), hojaDe: chica })
  const apretados = acomodo.grupos.filter((g) => g.noCaben.length)
  assert.deepEqual(apretados.map((g) => g.clave), [`${estado.material}|${estado.grosor}`], "sólo la melamina tiene piezas que no caben")
  const n = revisarRapido({ estado, mueble, avisos, acomodo, hoja: MDF, conVeta: false, hojaDe: chica }).find((x) => x.id === "no-caben")
  assert.ok(n?.aplicar, "propone otra hoja")
  // la más chica de las de tablero donde sí cabe, y sólo para ese tablero (como lo conoce Mis materiales)
  assert.deepEqual(n.aplicar.accion, { tipo: "hoja", id: "2440x1220", bases: [`${estado.material}|${estado.grosor}`] })
  assert.match(n.detalle, /Con la hoja .*2440 × 1220 sí cabe/)
  // con una sola hoja para todo (probando una medida) la sugerencia sigue siendo para todo el mueble
  const todo = revisarRapido(entrada(estado, LASER)).find((x) => x.id === "no-caben")
  assert.ok(todo?.aplicar && !("bases" in todo.aplicar.accion))
})

test("ahorrar una hoja se busca con la hoja de cada tablero", async () => {
  const estado = { ...estadoDe("ropero"), ancho: 1000, alto: 2000 }
  const { mueble } = armar(estado)
  const grande = (material: string) => (material.startsWith("melamina") ? { id: "2440x1830", largo: 2440, ancho: 1830 } : MDF)
  const base = acomodarMueble(mueble, { ...opciones(MDF), hojaDe: grande })
  const r = await buscarAhorroHoja({ estado, hoja: MDF, conVeta: false, hojasActuales: base.hojas.length, hojaDe: grande })
  // si propone una medida, con ESA medida y las mismas hojas de compra de verdad sale una hoja menos
  if (r?.aplicar?.accion.tipo === "estado") {
    const menos = acomodarMueble(armar({ ...estado, ...r.aplicar.accion.cambio }).mueble, { ...opciones(MDF), hojaDe: grande })
    assert.ok(menos.hojas.length < base.hojas.length && !menos.noCaben.length)
  }
  // y lo que cuenta de inicio son las hojas de cada tablero, no todas en la de 1.22
  assert.ok(base.hojas.length < acomodarMueble(mueble, opciones(MDF)).hojas.length)
})

test("un ropero normal no trae problemas, sólo notas", () => {
  const s = revisarRapido(entrada())
  assert.ok(s.every((x) => x.nivel === "info"))
  assert.ok(!s.some((x) => x.id === "pandeo" || x.id === "no-caben"))
})

test("repisa larga con tablero de 16 mm: avisa y propone el de 18 mm; con 18 avisa hasta pasar de 1 m", () => {
  const delgado = revisarRapido(entrada({ ...estadoDe("librero"), ancho: 1200, repisas: 4, grosor: 16 }))
  const p = delgado.find((x) => x.id === "pandeo")
  assert.ok(p, "debe avisar del pandeo")
  assert.equal(p.nivel, "atencion")
  assert.deepEqual(p.aplicar?.accion, { tipo: "estado", cambio: { divisiones: 1 }, etiqueta: "Divisiones 1" }, "el librero admite divisiones: es el arreglo de una sola pieza")
  // con la división puesta, las repisas quedan cortas y el aviso se va
  assert.ok(!revisarRapido(entrada({ ...estadoDe("librero"), ancho: 1200, repisas: 4, grosor: 16, divisiones: 1 })).some((x) => x.id === "pandeo"))
  // un mueble que no admite divisiones propone el tablero de 18 mm
  const sinDiv = revisarRapido(entrada({ ...estadoDe("gabinete"), ancho: 1200, grosor: 16 })).find((x) => x.id === "pandeo")
  assert.ok(sinDiv, "el gabinete de 1200 con tablero de 16 avisa")
  assert.deepEqual(sinDiv.aplicar?.accion, { tipo: "estado", cambio: { grosor: 18, grosorReal: undefined }, etiqueta: "Grosor 18" })
  assert.ok(p.revisar && p.revisar.pieza !== undefined, "Revisar lleva a la primera repisa larga")

  assert.ok(!revisarRapido(entrada({ ...estadoDe("librero"), ancho: 1000, repisas: 4, grosor: 18 })).some((x) => x.id === "pandeo"), "0.96 m en 18 mm aguanta")
  const grueso = revisarRapido(entrada({ ...estadoDe("librero"), ancho: 1200, repisas: 4, grosor: 18 })).find((x) => x.id === "pandeo")
  assert.ok(grueso && !grueso.detalle.includes("18 mm o"), "1.16 m en 18 mm también se vence, y ya no se ofrece el de 18")

  const corto = revisarRapido(entrada({ ...estadoDe("librero"), ancho: 700, repisas: 4, grosor: 16 }))
  assert.ok(!corto.some((x) => x.id === "pandeo"), "una repisa de menos de 800 mm no se pandea")
})

test("pieza que no cabe: urgente, y propone la hoja más chica donde sí cabe", () => {
  const s = revisarRapido(entrada(estadoDe("ropero"), LASER))
  const n = s.find((x) => x.id === "no-caben")
  assert.ok(n, "el ropero no cabe en una hoja láser de 1300 × 900")
  assert.equal(n.nivel, "urgente")
  assert.equal(s[0].id, "no-caben", "lo urgente va primero")
  assert.deepEqual(n.aplicar?.accion, { tipo: "hoja", id: "2440x1220" })
  // con esa hoja ya no hay aviso
  assert.ok(!revisarRapido(entrada(estadoDe("ropero"), MDF)).some((x) => x.id === "no-caben"))
})

test("los errores del generador salen como urgentes", () => {
  const e = entrada()
  const s = revisarRapido({ ...e, mueble: { ...e.mueble, errores: ["Falta una medida"] } })
  assert.equal(s[0].nivel, "urgente")
  assert.equal(s[0].detalle, "Falta una medida")
})

test("ahorro de hoja: una bajada chica que de verdad deja el mueble en menos hojas", async () => {
  const estado = { ...estadoDe("closet"), ancho: 1200 }
  const e = entrada(estado)
  const s = await buscarAhorroHoja({ estado, hoja: MDF, conVeta: false, hojasActuales: e.acomodo!.hojas.length })
  assert.ok(s, "el clóset de 1200 mm debe poder ahorrar una hoja")
  assert.equal(s.aplicar?.accion.tipo, "estado")
  const cambio = s.aplicar!.accion.tipo === "estado" ? s.aplicar!.accion.cambio : {}
  const medida = Object.keys(cambio)[0] as "ancho" | "alto" | "fondo"
  assert.ok((cambio[medida] as number) < estado[medida], "baja la medida")
  assert.ok(estado[medida] - (cambio[medida] as number) <= 30, "baja 30 mm o menos")
  // aplicarlo de verdad deja menos hojas
  const despues = armar({ ...estado, ...cambio })
  assert.ok(acomodarMueble(despues.mueble, opciones(MDF)).hojas.length < e.acomodo!.hojas.length)
})

test("ahorro de hoja: si no hay forma, no inventa nada", async () => {
  const estado = { ...estadoDe("ropero"), ancho: 800 }
  const e = entrada(estado)
  const s = await buscarAhorroHoja({ estado, hoja: MDF, conVeta: false, hojasActuales: e.acomodo!.hojas.length })
  assert.equal(s, null)
})

test("la búsqueda se detiene en cuanto el diseño cambia", async () => {
  const estado = { ...estadoDe("closet"), ancho: 1200 }
  const e = entrada(estado)
  let llamadas = 0
  const s = await buscarAhorroHoja({ estado, hoja: MDF, conVeta: false, hojasActuales: e.acomodo!.hojas.length }, { cancelado: () => ++llamadas > 1 })
  assert.equal(s, null)
  assert.ok(llamadas <= 3)
})

// ---- reglas de carpintería ----
test("cazoleta: con tablero que mide menos de 15 mm la bisagra no asienta; propone el de 18", () => {
  const bajo = revisarRapido(entrada({ ...estadoDe("ropero"), grosor: 15, grosorReal: 14.6 })).find((x) => x.id === "cazoleta")
  assert.ok(bajo, "14.6 mm deja la cazoleta en 11.6")
  assert.equal(bajo.nivel, "atencion")
  assert.deepEqual(bajo.aplicar?.accion, { tipo: "estado", cambio: { grosor: 18, grosorReal: undefined }, etiqueta: "Grosor 18" })
  assert.ok(!revisarRapido(entrada({ ...estadoDe("ropero"), grosor: 15 })).some((x) => x.id === "cazoleta"), "15.0 mm deja 12: alcanza")
  assert.ok(!revisarRapido(entrada(estadoDe("ropero"))).some((x) => x.id === "cazoleta"))
  assert.ok(!revisarRapido(entrada({ ...estadoDe("librero"), grosor: 15, grosorReal: 14.6 })).some((x) => x.id === "cazoleta"), "sin puertas no hay aviso")
})

test("puerta ancha: una sola hoja de más de 600 mm propone dos puertas", () => {
  const ancha = revisarRapido(entrada({ ...estadoDe("ropero"), frente: "puerta", ancho: 800 })).find((x) => x.id === "puerta-ancha")
  assert.ok(ancha)
  assert.deepEqual(ancha.aplicar?.accion, { tipo: "estado", cambio: { frente: "puertas" }, etiqueta: "Dos puertas" })
  // aplicarlo quita el aviso
  assert.ok(!revisarRapido(entrada({ ...estadoDe("ropero"), frente: "puertas", ancho: 800 })).some((x) => x.id === "puerta-ancha"))
  assert.ok(!revisarRapido(entrada({ ...estadoDe("ropero"), frente: "puerta", ancho: 550 })).some((x) => x.id === "puerta-ancha"))
})

test("puerta alta en tablero delgado: avisa con 16 mm y no con 18", () => {
  const alta = revisarRapido(entrada({ ...estadoDe("ropero"), alto: 2400, grosor: 16 })).find((x) => x.id === "puerta-alta")
  assert.ok(alta)
  assert.equal(alta.aplicar?.accion.tipo, "estado")
  assert.ok(!revisarRapido(entrada({ ...estadoDe("ropero"), alto: 2400, grosor: 18 })).some((x) => x.id === "puerta-alta"))
  assert.ok(!revisarRapido(entrada({ ...estadoDe("ropero"), alto: 1800, grosor: 16 })).some((x) => x.id === "puerta-alta"))
})

test("mueble alto y poco profundo: pide fijarlo a la pared", () => {
  assert.ok(revisarRapido(entrada({ ...estadoDe("librero"), alto: 2000, fondo: 300 })).some((x) => x.id === "volcar"))
  assert.ok(!revisarRapido(entrada({ ...estadoDe("librero"), alto: 1100, fondo: 250 })).some((x) => x.id === "volcar"), "bajo: no")
  assert.ok(!revisarRapido(entrada(estadoDe("ropero"))).some((x) => x.id === "volcar"), "ropero 2000 × 580: no")
  assert.ok(!revisarRapido(entrada(estadoDe("comoda"))).some((x) => x.id === "volcar"))
})

test("los muebles de inicio no estrenan avisos de más (sólo el de fijar a la pared donde toca)", () => {
  const nuevos = ["cazoleta", "puerta-ancha", "puerta-alta"]
  for (const p of PLANTILLAS) {
    const s = revisarRapido(entrada(estadoDe(p.id)))
    assert.deepEqual(s.filter((x) => nuevos.includes(x.id)).map((x) => x.id), [], p.id)
  }
})

test("avisa qué piezas sí hay que voltear en la máquina, y sólo esas", () => {
  const v = revisarRapido(entrada(estadoDe("ropero"))).find((x) => x.id === "voltear")
  assert.ok(v)
  assert.equal(v.nivel, "info")
  assert.equal(v.titulo, "Una pieza se maquina por las dos caras")
  assert.ok(v.detalle.startsWith("Piso: lleva"), v.detalle)
  assert.ok(!revisarRapido(entrada(estadoDe("librero"))).some((x) => x.id === "voltear"), "el librero sale todo sin voltear")
})

test("avisa qué frentes se cortan juntos para seguir la veta", () => {
  const conVeta = (material: string) => {
    const e = entrada({ ...estadoDe("comoda"), material })
    return { ...e, conVeta: true, acomodo: acomodarMueble(e.mueble, { ...opciones(e.hoja), conVeta: true }) }
  }
  const v = revisarRapido(conVeta("melamina-nogal")).find((x) => x.id === "veta-continua")
  assert.ok(v)
  assert.equal(v.nivel, "info")
  assert.equal(v.titulo, "La veta sigue de un frente al otro")
  assert.ok(/^Cajón 1: frente, Cajón 2: frente y Cajón 3: frente y 1 más: se cortan juntos/.test(v.detalle), v.detalle)
  assert.ok(!revisarRapido(conVeta("melamina-blanca")).some((x) => x.id === "veta-continua"))
})
