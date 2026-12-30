// Plan de corte para sierra (de mesa, escuadradora o seccionadora). La sierra sólo corta de lado a
// lado: primero la hoja en tiras, luego cada tira en tramos y, si en un tramo van piezas más angostas,
// un corte más. Entre pieza y pieza se va el grueso del disco. Sin pantalla ni navegador.
export type PiezaSierra = { id: string; /** número grabado o de etiqueta */ n: number; nombre: string; largo: number; ancho: number; /** «libre»: se puede girar */ veta: "largo" | "ancho" | "libre" }
/** Medidas de la hoja; `disco` es lo que se come el corte y `canteo` lo que se le quita a cada orilla de fábrica. */
export type OpcionesSierra = { largo: number; ancho: number; disco: number; canteo: number }
/** Un tramo de la tira: mide `w` a lo largo de la hoja y lleva una o varias piezas, una sobre otra, todas de ese largo. */
export type TramoSierra = { x: number; w: number; piezas: { p: PiezaSierra; y: number; h: number }[] }
export type TiraSierra = { y: number; h: number; tramos: TramoSierra[] }
export type HojaSierra = { tiras: TiraSierra[] }
export type PlanSierra = { hojas: HojaSierra[]; noCaben: PiezaSierra[]; aprovechamiento: number; cortes: number }

const E = 1e-6

/** Las posiciones permitidas: [a lo largo de la hoja, a lo ancho]. La veta de la hoja corre a lo largo. */
const posiciones = (p: PiezaSierra): [number, number][] => {
  const L = Math.max(p.largo, p.ancho), A = Math.min(p.largo, p.ancho)
  if (p.veta === "largo") return [[L, A]]
  if (p.veta === "ancho") return [[A, L]]
  return L - A < E ? [[L, A]] : [[L, A], [A, L]]
}

const finTira = (t: TiraSierra) => (t.tramos.length ? t.tramos[t.tramos.length - 1].x + t.tramos[t.tramos.length - 1].w : 0)
const finTramo = (t: TramoSierra) => t.piezas[t.piezas.length - 1].y + t.piezas[t.piezas.length - 1].h

function acomodar(piezas: PiezaSierra[], W: number, H: number, k: number): HojaSierra[] {
  const hojas: HojaSierra[] = []
  for (const p of piezas) {
    let mejor: { costo: number; poner: () => void } | null = null
    const probar = (costo: number, poner: () => void) => { if (!mejor || costo < mejor.costo - E) mejor = { costo, poner } }
    for (const [w, h] of posiciones(p)) {
      if (w > W + E || h > H + E) continue
      hojas.forEach((hoja, i) => {
        const atras = i * 1e9 // llena primero las hojas ya empezadas
        for (const t of hoja.tiras) {
          if (h > t.h + E) continue
          // encima de otra pieza igual de larga, en el mismo tramo
          for (const tr of t.tramos) {
            const y = finTramo(tr) + k
            if (Math.abs(tr.w - w) < 0.05 && y + h <= t.h + E) probar(atras + (t.h - y - h) * w * 0.5, () => tr.piezas.push({ p, y, h }))
          }
          const x = t.tramos.length ? finTira(t) + k : 0
          if (x + w <= W + E) probar(atras + (t.h - h) * w, () => t.tramos.push({ x, w, piezas: [{ p, y: 0, h }] }))
        }
        const u = hoja.tiras[hoja.tiras.length - 1], y = u ? u.y + u.h + k : 0
        if (y + h <= H + E) probar(atras + 1e7 + (W - w) * h * 0.1, () => hoja.tiras.push({ y, h, tramos: [{ x: 0, w, piezas: [{ p, y: 0, h }] }] }))
      })
      probar(hojas.length * 1e9 + 1e8 + (W - w) * h, () => hojas.push({ tiras: [{ y: 0, h, tramos: [{ x: 0, w, piezas: [{ p, y: 0, h }] }] }] }))
    }
    ;(mejor as { poner: () => void } | null)?.poner()
  }
  return hojas
}

/** Tiras anchas primero y tramos largos primero: los topes iguales quedan juntos y el tope se mueve menos. */
function ordenar(hojas: HojaSierra[], k: number): HojaSierra[] {
  return hojas.map((hoja) => {
    let y = 0
    return {
      tiras: [...hoja.tiras].sort((a, b) => b.h - a.h).map((t) => {
        let x = 0
        const tramos = [...t.tramos].sort((a, b) => b.w - a.w || b.piezas[0].h - a.piezas[0].h).map((tr) => {
          let yy = 0
          const piezas = [...tr.piezas].sort((a, b) => b.h - a.h).map((q) => { const r = { ...q, y: yy }; yy += q.h + k; return r })
          const r = { x, w: tr.w, piezas }
          x += tr.w + k
          return r
        })
        const r = { y, h: t.h, tramos }
        y += t.h + k
        return r
      }),
    }
  })
}

/** Cuántas veces pasa la hoja por la sierra (sin contar el canteo). Si la pieza llega a la orilla y no se cantea, ahí no hay corte. */
function contarCortes(hojas: HojaSierra[], W: number, H: number): number {
  let n = 0
  for (const h of hojas) for (const t of h.tiras) {
    if (t.y + t.h < H - E) n++
    for (const tr of t.tramos) {
      if (tr.x + tr.w < W - E) n++
      n += tr.piezas.filter((q) => q.y + q.h < t.h - E).length
    }
  }
  return n
}

export function planSierra(piezas: PiezaSierra[], o: OpcionesSierra): PlanSierra {
  const W = o.largo - 2 * o.canteo, H = o.ancho - 2 * o.canteo, k = o.disco
  const caben = piezas.filter((p) => posiciones(p).some(([w, h]) => w <= W + E && h <= H + E))
  const corto = (p: PiezaSierra) => Math.min(p.largo, p.ancho), largo = (p: PiezaSierra) => Math.max(p.largo, p.ancho)
  const alto = (p: PiezaSierra) => (p.veta === "ancho" ? largo(p) : corto(p)), ancho = (p: PiezaSierra) => (p.veta === "ancho" ? corto(p) : largo(p))
  const ordenes: ((a: PiezaSierra, b: PiezaSierra) => number)[] = [
    (a, b) => alto(b) - alto(a) || ancho(b) - ancho(a),
    (a, b) => ancho(b) - ancho(a) || alto(b) - alto(a),
    (a, b) => largo(b) * corto(b) - largo(a) * corto(a),
  ]
  // siempre las mismas pruebas: el mismo mueble da siempre el mismo plan
  let semilla = 7
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  // a igual número de hojas, gana el que deja más vacía la última (sobrante grande) y con menos cortes
  const nota = (hs: HojaSierra[]) => {
    const ult = hs[hs.length - 1]?.tiras ?? []
    return hs.length * 1e6 + (ult.reduce((t, x) => t + x.h, 0) / H) * 1e4 + contarCortes(hs, W, H) * 40
  }
  let mejor: HojaSierra[] = [], valor = Infinity
  const probar = (lista: PiezaSierra[]) => {
    const hs = acomodar(lista, W, H, k), v = nota(hs)
    if (v < valor) { mejor = hs; valor = v }
  }
  for (const orden of ordenes) {
    const base = [...caben].sort(orden)
    probar(base)
    for (let i = 0; i < (caben.length > 150 ? 15 : 60); i++) {
      const l = [...base]
      for (let c = 0; c < 1 + l.length / 10; c++) {
        const a = Math.floor(azar() * l.length), b = Math.min(l.length - 1, a + Math.floor(azar() * 8))
        ;[l[a], l[b]] = [l[b], l[a]]
      }
      probar(l)
    }
  }
  const area = caben.reduce((t, p) => t + p.largo * p.ancho, 0)
  mejor = ordenar(mejor, k)
  const borde = o.canteo > 0 ? 1 : 0 // canteada, la orilla de fábrica también se corta
  return { hojas: mejor, noCaben: piezas.filter((p) => !caben.includes(p)), aprovechamiento: mejor.length ? area / (mejor.length * o.largo * o.ancho) : 0, cortes: contarCortes(mejor, W + borde, H + borde) }
}

export type PasoSierra = {
  tipo: "canteo" | "tira" | "largo" | "angosto"
  /** dónde va el tope, en mm (en el canteo, lo que se quita) */
  tope: number
  /** cuántas veces se corta con ese tope */
  veces: number
  /** tiras de la hoja que toca, desde 0 */
  tiras: number[]
  piezas: PiezaSierra[]
}
const r1 = (n: number) => Math.round(n * 10) / 10

/** Los cortes de una hoja, en el orden en que se hacen: orilla, tiras, y de cada tira sus largos y lo que se angosta. */
export function pasosDeHoja(h: HojaSierra, o: OpcionesSierra): PasoSierra[] {
  const W = o.largo - 2 * o.canteo, H = o.ancho - 2 * o.canteo, borde = o.canteo > 0
  const deTira = (t: TiraSierra) => t.tramos.flatMap((x) => x.piezas.map((q) => q.p))
  const pasos: PasoSierra[] = borde ? [{ tipo: "canteo", tope: o.canteo, veces: 1, tiras: [], piezas: [] }] : []
  h.tiras.forEach((t, i) => {
    if (!borde && t.y + t.h >= H - E) return // llega justo a la orilla: ya quedó
    const u = pasos[pasos.length - 1]
    if (u?.tipo === "tira" && u.tope === r1(t.h)) { u.veces++; u.tiras.push(i); u.piezas.push(...deTira(t)) }
    else pasos.push({ tipo: "tira", tope: r1(t.h), veces: 1, tiras: [i], piezas: deTira(t) })
  })
  h.tiras.forEach((t, i) => {
    const largos = new Map<number, PasoSierra>(), angostos = new Map<number, PasoSierra>()
    const poner = (m: Map<number, PasoSierra>, tipo: "largo" | "angosto", medida: number, corta: boolean, piezas: PiezaSierra[]) => {
      const k = r1(medida), a = m.get(k) ?? { tipo, tope: k, veces: 0, tiras: [i], piezas: [] }
      if (corta) a.veces++
      a.piezas.push(...piezas)
      m.set(k, a)
    }
    for (const tr of t.tramos) {
      poner(largos, "largo", tr.w, borde || tr.x + tr.w < W - E, tr.piezas.map((q) => q.p))
      for (const q of tr.piezas) if (t.h - q.h > 0.05) poner(angostos, "angosto", q.h, q.y + q.h < t.h - E, [q.p])
    }
    pasos.push(...[...largos.values(), ...angostos.values()].filter((x) => x.veces > 0))
  })
  return pasos
}
