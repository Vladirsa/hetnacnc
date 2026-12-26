"use client"

// Planos del Estudio de Muebles: la planta del cuarto (vista de arriba) y el frente
// de una pared, con medidas. Se dibujan en SVG en milímetros. Un mueble se toca para
// elegirlo y se arrastra a lo largo de su pared: se pega solo (imán) a la orilla del
// vecino, a la esquina y a las orillas de los muebles de la otra fila.
import { useRef, useState } from "react"

import { opcionesModelo } from "@/lib/generador/bibliotecaCocina"
import {
  DERECHA_PLANTA,
  cambiosDeslizar,
  deslizar,
  ESCENA_INICIO,
  esHueco,
  esAparato,
  ESTUFA,
  sinCaja,
  NOMBRE_PARED,
  filaDe,
  largoPared,
  modeloDe,
  sentidoS,
  xDeFrente,
  zAbertura,
  type Cuarto,
  type Escena,
  type ItemEscena,
  type Pared,
} from "@/lib/generador/escenaMuebles"
import { esAccesorio } from "@/lib/generador/accesorios"
import { DIAMETRO_CAZOLETA, marcasBisagras, type PuertaFrente } from "@/lib/generador/bisagras"
import { huecosDivisiones } from "@/lib/generador/gabinete"

const TINTA = "#1F2937"
const SUAVE = "#8A97AB"
const NARANJA = "#FF6A1A"
const IMAN_PX = 12 // a menos de estos píxeles en pantalla se pega
const UMBRAL_PX = 6 // un toque que se mueve menos que esto no es arrastre
const UMBRAL_DEDO_PX = 12 // el dedo se corre más al tocar que el ratón
const cm = (mm: number) => `${Math.round(mm / 10)}`

type Props = {
  modo: "planta" | "frente"
  escena: Escena
  items: ItemEscena[]
  cuarto: Cuarto
  selId: string | null
  paredFrente: Pared
  alElegir: (id: string | null) => void
  alSeparar: (cambios: Record<string, number>) => void // separación nueva de cada mueble (un solo paso de deshacer)
  grosor?: number // de la estructura (sin dato: el de inicio)
}

// arrastre: cuánto se movió a lo largo de la pared (ya con el imán)
type Arrastre = { id: string; x0: number; y0: number; ds: number; pego: boolean; movio: boolean; mmPx: number }

export default function PlanoEscena({ modo, escena, items, cuarto, selId, paredFrente, alElegir, alSeparar, grosor = ESCENA_INICIO.grosor }: Props) {
  const ref = useRef<SVGSVGElement>(null)
  const [arr, setArr] = useState<Arrastre | null>(null)

  // punto del ratón en milímetros del dibujo
  const aMm = (e: React.PointerEvent) => {
    const svg = ref.current!
    const p = svg.createSVGPoint()
    p.x = e.clientX
    p.y = e.clientY
    const q = p.matrixTransform(svg.getScreenCTM()!.inverse())
    return [q.x, q.y] as const
  }

  const conIman = (it: ItemEscena, dsLibre: number, iman: number) => deslizar(escena, items, it.id, dsLibre, iman)

  const empezar = (it: ItemEscena) => (e: React.PointerEvent) => {
    e.stopPropagation()
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    const [x, y] = aMm(e)
    const mmPx = 1 / Math.max(1e-6, Math.abs(ref.current?.getScreenCTM()?.a || 1))
    setArr({ id: it.id, x0: x, y0: y, ds: 0, pego: false, movio: false, mmPx })
  }
  const mover = (e: React.PointerEvent) => {
    if (!arr) return
    const it = items.find((x) => x.id === arr.id)
    const l = it && escena.lugar[it.id]
    if (!it || !l) return
    const [x, y] = aMm(e)
    let dx = x - arr.x0, dy = y - arr.y0
    const dedo = e.pointerType !== "mouse"
    const holgura = (dedo ? UMBRAL_DEDO_PX : UMBRAL_PX) * arr.mmPx, d = Math.hypot(dx, dy)
    if (!arr.movio && d < holgura) return
    // con el dedo el arrastre cuenta desde la orilla de la holgura: el mueble no brinca al empezar
    if (dedo) {
      const k = d > holgura ? (d - holgura) / d : 0
      dx *= k
      dy *= k
    }
    // a lo largo de la pared, hacia la derecha viéndola de frente
    let largo: number
    if (modo === "planta") {
      const [ux, uy] = DERECHA_PLANTA[l.pared]
      largo = dx * ux + -dy * uy // en el dibujo la Y va al revés
    } else largo = dx
    const { ds, pego } = conIman(it, largo * sentidoS(l.pared), IMAN_PX * arr.mmPx)
    setArr({ ...arr, ds, pego, movio: true })
  }
  const soltar = () => {
    if (!arr) return
    const it = items.find((x) => x.id === arr.id)
    if (it && arr.movio && arr.ds) {
      alSeparar(cambiosDeslizar(escena, items, it.id, arr.ds))
    }
    if (it) alElegir(it.id)
    setArr(null)
  }

  return modo === "planta" ? planta() : frente()

  // ---------------- planta ----------------
  function planta() {
    const { W } = escena
    const LA = cuarto.ancho
    const hayIzq = escena.paredes.includes("izq"), hayDer = escena.paredes.includes("der")
    const pts: [number, number][] = [[0, W], [LA, W]]
    if (hayIzq) pts.push([0, W - cuarto.izq])
    if (hayDer) pts.push([LA, W - cuarto.der])
    for (const l of Object.values(escena.lugar)) pts.push(...l.huella)
    if (escena.islaY) pts.push([LA / 2, escena.islaY[0]])
    pts.push([0, W - 1500])
    const minX = Math.min(...pts.map((p) => p[0])) - 500, maxX = Math.max(...pts.map((p) => p[0])) + 500
    const minY = Math.min(...pts.map((p) => p[1])) - 300, maxY = W + 500
    const fs = Math.max(55, (maxX - minX) / 55)
    const Y = (y: number) => -y
    const poli = (h: [number, number][]) => h.map(([x, y]) => `${x},${Y(y)}`).join(" ")
    const e = 100
    const desliz = (id: string, pared: Pared) => {
      if (!arr || arr.id !== id) return undefined
      const [ux, uy] = DERECHA_PLANTA[pared]
      const d = arr.ds * sentidoS(pared)
      return `translate(${ux * d} ${-uy * d})`
    }
    const muros: React.ReactNode[] = []
    const muro = (p: Exclude<Pared, "isla">, L: number) => {
      // rectángulo de la pared y sus huecos, en "s" desde la esquina (A: desde la izquierda)
      const caja = (s0: number, s1: number) =>
        p === "A" ? { x: s0, y: Y(W + e), w: s1 - s0, h: e } : p === "izq" ? { x: -e, y: Y(W - s0), w: e, h: s1 - s0 } : { x: LA, y: Y(W - s0), w: e, h: s1 - s0 }
      const c = caja(0, L)
      muros.push(<rect key={`m${p}`} x={c.x} y={c.y} width={c.w} height={c.h} fill={TINTA} />)
      for (const a of cuarto.aberturas.filter((x) => x.pared === p)) {
        const s0 = Math.max(0, a.desde), s1 = Math.min(L, a.desde + a.ancho)
        if (s1 <= s0) continue
        const h = caja(s0, s1)
        muros.push(<rect key={`h${a.id}`} x={h.x} y={h.y} width={h.w} height={h.h} fill={a.tipo === "ventana" ? "#9FD3FF" : "#FFFFFF"} stroke={a.tipo === "ventana" ? "#3B82C4" : "none"} vectorEffect="non-scaling-stroke" />)
        if (a.tipo === "puerta") {
          // la hoja abre hacia el cuarto
          const w = s1 - s0
          let d = ""
          if (p === "A") d = `M ${s0} ${Y(W)} L ${s0} ${Y(W - w)} A ${w} ${w} 0 0 0 ${s1} ${Y(W)}`
          if (p === "izq") d = `M 0 ${Y(W - s1)} L ${w} ${Y(W - s1)} A ${w} ${w} 0 0 0 0 ${Y(W - s0)}`
          if (p === "der") d = `M ${LA} ${Y(W - s1)} L ${LA - w} ${Y(W - s1)} A ${w} ${w} 0 0 1 ${LA} ${Y(W - s0)}`
          muros.push(<path key={`p${a.id}`} d={d} fill="none" stroke={SUAVE} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />)
        }
      }
    }
    muro("A", LA)
    if (hayIzq) muro("izq", cuarto.izq)
    if (hayDer) muro("der", cuarto.der)
    if (hayIzq) muros.push(<rect key="ei" x={-e} y={Y(W + e)} width={e} height={e} fill={TINTA} />)
    if (hayDer) muros.push(<rect key="ed" x={LA} y={Y(W + e)} width={e} height={e} fill={TINTA} />)

    const orden = [...items].filter((it) => escena.lugar[it.id]).sort((a, b) => (filaDe(a) === filaDe(b) ? 0 : filaDe(a) === "piso" ? -1 : 1))
    return (
      <svg
        ref={ref}
        viewBox={`${minX} ${Y(maxY)} ${maxX - minX} ${maxY - minY}`}
        className="h-full w-full touch-none select-none"
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={() => setArr(null)}
        onPointerDown={() => alElegir(null)}
        role="group"
        aria-label="Planta del cuarto con medidas"
      >
        <rect x={minX} y={Y(maxY)} width={maxX - minX} height={maxY - minY} fill="#F7F5F0" />
        {escena.cubiertas.map((c, i) => (
          <polygon key={`c${i}`} points={poli(c.huella)} fill="#E9D3B0" stroke="#B08A55" vectorEffect="non-scaling-stroke" />
        ))}
        {orden.map((it) => {
          const l = escena.lugar[it.id]
          const elegido = it.id === selId
          const alto = l.fila === "pared"
          const hueco = esHueco(it.modelo)
          const cx = l.huella.reduce((t, p) => t + p[0], 0) / 4, cy = l.huella.reduce((t, p) => t + p[1], 0) / 4
          return (
            <g key={it.id} transform={desliz(it.id, l.pared)} onPointerDown={empezar(it)} style={{ cursor: "grab" }} role="button" tabIndex={0} aria-label={`${modeloDe(it.modelo)?.nombre}, ${it.ancho} mm`} aria-pressed={it.id === selId} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), alElegir(it.id))}>
              <polygon
                points={poli(l.huella)}
                fill={elegido ? "rgba(255,106,26,0.28)" : alto ? "rgba(59,130,196,0.10)" : hueco ? "rgba(0,0,0,0.02)" : "rgba(255,255,255,0.85)"}
                stroke={elegido ? NARANJA : alto ? "#3B82C4" : TINTA}
                strokeWidth={elegido ? 2.5 : 1.2}
                strokeDasharray={alto || hueco ? "6 4" : undefined}
                vectorEffect="non-scaling-stroke"
              >
                <title>{`${modeloDe(it.modelo)?.nombre}: ${it.ancho} mm`}</title>
              </polygon>
              {arr?.id === it.id && arr.movio && (
                <text x={cx} y={Y(cy)} fontSize={fs * 0.9} textAnchor="middle" dominantBaseline="middle" fill={NARANJA} fontWeight={800} pointerEvents="none">
                  {arr.pego ? "🧲 " : ""}
                  {Math.round((it.separacion || 0) + arr.ds)} mm
                </text>
              )}
            </g>
          )
        })}
        {/* anchos de los de piso, enfrente de cada uno (encima de todo para que no se tapen) */}
        {orden.map((it) => {
          const l = escena.lugar[it.id]
          if (l.fila !== "piso") return null
          const cx = l.huella.reduce((t, p) => t + p[0], 0) / 4, cy = l.huella.reduce((t, p) => t + p[1], 0) / 4
          const [fx, fy] = [(l.frente[0][0] + l.frente[1][0]) / 2, (l.frente[0][1] + l.frente[1][1]) / 2]
          const largo = Math.hypot(fx - cx, fy - cy) || 1
          const tx = fx + ((fx - cx) / largo) * fs * 0.9, ty = fy + ((fy - cy) / largo) * fs * 0.9
          return (
            <text key={`t${it.id}`} x={tx} y={Y(ty)} transform={desliz(it.id, l.pared)} fontSize={fs} textAnchor="middle" dominantBaseline="middle" fill={it.id === selId ? NARANJA : TINTA} fontWeight={700} pointerEvents="none">
              {cm(it.ancho)}
            </text>
          )
        })}
        {muros}
        {/* medidas de las paredes */}
        <Cota x1={0} y1={Y(W + 300)} x2={LA} y2={Y(W + 300)} texto={`${cm(LA)} cm`} fs={fs} />
        {hayIzq && <Cota x1={-320} y1={Y(W)} x2={-320} y2={Y(W - cuarto.izq)} texto={`${cm(cuarto.izq)} cm`} fs={fs} />}
        {hayDer && <Cota x1={LA + 320} y1={Y(W)} x2={LA + 320} y2={Y(W - cuarto.der)} texto={`${cm(cuarto.der)} cm`} fs={fs} />}
        {escena.islaY && escena.lugar && (() => {
          const fA = escena.frenteA
          const xsIsla = items.filter((it) => escena.lugar[it.id]?.pared === "isla").flatMap((it) => escena.lugar[it.id].huella.map((q) => q[0]))
          const x = (xsIsla.length ? Math.min(...xsIsla) : LA / 2) - 250
          return <Cota x1={x} y1={Y(fA)} x2={x} y2={Y(escena.islaY![1])} texto={`pasillo ${cm(fA - escena.islaY![1])} cm`} fs={fs * 0.85} />
        })()}
      </svg>
    )
  }

  // ---------------- frente de una pared ----------------
  function frente() {
    const p = escena.paredes.includes(paredFrente) ? paredFrente : "A"
    const L = largoPared(escena, cuarto, p)
    const base = p === "izq" || p === "der" ? escena.inicioLado : 0
    const deLaPared = items.filter((it) => escena.lugar[it.id]?.pared === p)
    const zTope = Math.max(p === "isla" ? 1200 : cuarto.alto, ...deLaPared.map((it) => escena.lugar[it.id].z1 + 100))
    const minX = -650, maxX = L + 300
    const minZ = -700, maxZ = zTope + 400
    const fs = Math.max(55, (maxX - minX) / 55)
    const Y = (z: number) => -z
    const pisos = deLaPared.filter((it) => filaDe(it) === "piso").map((it) => ({ it, x: xDeFrente(p, L, base, escena.lugar[it.id].s0, escena.lugar[it.id].s1) })).sort((a, b) => a.x[0] - b.x[0])
    const altos = deLaPared.filter((it) => filaDe(it) === "pared").map((it) => ({ it, x: xDeFrente(p, L, base, escena.lugar[it.id].s0, escena.lugar[it.id].s1) })).sort((a, b) => a.x[0] - b.x[0])
    const zAltos = altos.length ? Math.max(...altos.map(({ it }) => escena.lugar[it.id].z1)) : 0
    // marcas de altura a la izquierda
    const alturas = new Set<number>([0])
    const cub = escena.cubiertas.filter((c) => c.pared === p)
    for (const c of cub) alturas.add(c.z1)
    if (!cub.length) for (const { it } of pisos) if (!esHueco(it.modelo)) alturas.add(escena.lugar[it.id].z1)
    for (const { it } of altos) alturas.add(escena.lugar[it.id].z0), alturas.add(escena.lugar[it.id].z1)
    const zs = [...alturas].sort((a, b) => a - b)
    return (
      <svg
        ref={ref}
        viewBox={`${minX} ${Y(maxZ)} ${maxX - minX} ${maxZ - minZ}`}
        className="h-full w-full touch-none select-none"
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={() => setArr(null)}
        onPointerDown={() => alElegir(null)}
        role="group"
        aria-label={`Frente de la ${NOMBRE_PARED[p].toLowerCase()} con medidas`}
      >
        <rect x={minX} y={Y(maxZ)} width={maxX - minX} height={maxZ - minZ} fill="#F7F5F0" />
        {p !== "isla" && <rect x={0} y={Y(cuarto.alto)} width={L} height={cuarto.alto} fill="#ECE8E0" stroke={SUAVE} vectorEffect="non-scaling-stroke" />}
        <line x1={minX} x2={maxX} y1={0} y2={0} stroke={TINTA} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {deLaPared.some((it) => escena.puertas[it.id]?.length) && (
        <g pointerEvents="none" aria-hidden>
          <circle cx={minX + fs * 0.9} cy={Y(minZ) - fs * 1.1} r={DIAMETRO_CAZOLETA / 2} fill="rgba(255,106,26,0.25)" stroke={NARANJA} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          <text x={minX + fs * 1.7} y={Y(minZ) - fs * 0.8} fontSize={fs * 0.7} fill={SUAVE}>Bisagra de cazoleta (Ø35, a 100 mm de las puntas)</text>
        </g>
        )}
        {p !== "isla" &&
          cuarto.aberturas
            .filter((a) => a.pared === p)
            .map((a) => {
              const [x0, x1] = xDeFrente(p, L, 0, a.desde, a.desde + a.ancho)
              const z0 = zAbertura(a)
              return (
                <g key={a.id}>
                  <rect x={x0} y={Y(z0 + a.alto)} width={x1 - x0} height={a.alto} fill={a.tipo === "ventana" ? "#CBE7FF" : "#FFFFFF"} stroke={a.tipo === "ventana" ? "#3B82C4" : SUAVE} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                  <text x={(x0 + x1) / 2} y={Y(z0 + a.alto / 2)} fontSize={fs * 0.8} textAnchor="middle" dominantBaseline="middle" fill="#3B82C4">
                    {a.tipo === "ventana" ? "Ventana" : "Puerta"} {cm(a.ancho)}×{cm(a.alto)}
                  </text>
                </g>
              )
            })}
        {cub.map((c, i) => {
          const [x0, x1] = xDeFrente(p, L, base, c.s0, c.s1)
          return <rect key={`c${i}`} x={x0} y={Y(c.z1)} width={x1 - x0} height={c.z1 - c.z0} fill="#C9A06A" stroke="#8C6A3C" vectorEffect="non-scaling-stroke" />
        })}
        {[...pisos, ...altos].map(({ it, x }) => {
          const l = escena.lugar[it.id]
          const elegido = it.id === selId
          const desl = arr?.id === it.id ? arr.ds * sentidoS(p) : 0
          return (
            <g key={it.id} transform={desl ? `translate(${desl} 0)` : undefined} onPointerDown={empezar(it)} style={{ cursor: "grab" }} role="button" tabIndex={0} aria-label={`${modeloDe(it.modelo)?.nombre}, ${it.ancho} mm`} aria-pressed={it.id === selId} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), alElegir(it.id))}>
              <rect x={x[0]} y={Y(l.z1)} width={x[1] - x[0]} height={l.z1 - l.z0} fill={elegido ? "rgba(255,106,26,0.25)" : esHueco(it.modelo) ? "rgba(0,0,0,0.02)" : "#FFFFFF"} stroke={elegido ? NARANJA : TINTA} strokeWidth={elegido ? 2.5 : 1.2} strokeDasharray={esHueco(it.modelo) ? "6 4" : undefined} vectorEffect="non-scaling-stroke">
                <title>{`${modeloDe(it.modelo)?.nombre}: ${it.ancho} × ${it.alto} mm`}</title>
              </rect>
              <Frente it={it} x0={x[0]} x1={x[1]} z0={l.z0} z1={l.z1} grosor={grosor} puertas={escena.puertas[it.id]} />
              <text x={(x[0] + x[1]) / 2} y={Y((l.z0 + l.z1) / 2)} fontSize={fs * 0.75} textAnchor="middle" dominantBaseline="middle" fill={elegido ? NARANJA : SUAVE} pointerEvents="none">
                {esAccesorio(it.modelo) ? modeloDe(it.modelo)?.nombre.toLowerCase() : esAparato(it.modelo) ? (it.modelo === ESTUFA ? "estufa" : "campana") : esHueco(it.modelo) ? "libre" : `${cm(it.alto)} alto`}
              </text>
              {arr?.id === it.id && arr.movio && (
                <text x={(x[0] + x[1]) / 2} y={Y(l.z1 + 120)} fontSize={fs * 0.9} textAnchor="middle" fill={NARANJA} fontWeight={800} pointerEvents="none">
                  {arr.pego ? "🧲 " : ""}
                  {Math.round((it.separacion || 0) + arr.ds)} mm
                </text>
              )}
            </g>
          )
        })}
        {/* las ventanas y puertas se marcan encima: así se ve qué mueble las tapa */}
        {p !== "isla" &&
          cuarto.aberturas
            .filter((a) => a.pared === p)
            .map((a) => {
              const [x0, x1] = xDeFrente(p, L, 0, a.desde, a.desde + a.ancho)
              const z0 = zAbertura(a)
              return <rect key={`o${a.id}`} x={x0} y={Y(z0 + a.alto)} width={x1 - x0} height={a.alto} fill="none" stroke="#3B82C4" strokeDasharray="8 5" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
            })}
        {/* anchos de los de piso (abajo) y de los altos (arriba) */}
        {pisos.map(({ it, x }) => <Cota key={`cp${it.id}`} x1={x[0]} y1={Y(-180)} x2={x[1]} y2={Y(-180)} texto={cm(x[1] - x[0])} fs={fs * 0.85} />)}
        {altos.map(({ it, x }) => <Cota key={`ca${it.id}`} x1={x[0]} y1={Y(zAltos + 180)} x2={x[1]} y2={Y(zAltos + 180)} texto={cm(x[1] - x[0])} fs={fs * 0.85} />)}
        <Cota x1={0} y1={Y(-450)} x2={L} y2={Y(-450)} texto={`${cm(L)} cm`} fs={fs} />
        {zs.slice(1).map((z, i) => <Cota key={`z${z}`} x1={-300} y1={Y(zs[i])} x2={-300} y2={Y(z)} texto={cm(z - zs[i])} fs={fs * 0.85} />)}
      </svg>
    )
  }
}

// líneas de puertas, cajones y repisas en el frente
function Frente({ it, x0, x1, z0, z1, grosor, puertas }: { it: ItemEscena; x0: number; x1: number; z0: number; z1: number; grosor: number; puertas?: PuertaFrente[] }) {
  const m = modeloDe(it.modelo)
  if (!m || sinCaja(it.modelo)) return null
  const op = opcionesModelo(m, it, grosor)
  const f = it.frente || op.frente
  const Y = (z: number) => -z
  const h = z1 - z0, w = x1 - x0, xm = (x0 + x1) / 2
  const ls: React.ReactNode[] = []
  const L = (a: number, b: number, c: number, d: number, k: string, dash?: string) => ls.push(<line key={k} x1={a} y1={Y(b)} x2={c} y2={Y(d)} stroke={TINTA} strokeOpacity={0.55} strokeDasharray={dash} vectorEffect="non-scaling-stroke" />)
  const zBase = m.base === "alto" ? z0 : z0 + 100 // los de piso llevan zoclo
  if (m.base !== "alto") L(x0, zBase, x1, zBase, "z")
  // con la geometría real de las puertas (la misma de las bisagras) se dibujan sus bordes; sin ella, una línea aproximada
  const conPuertas = !!puertas?.length
  if (conPuertas)
    for (const [i, pu] of puertas!.entries())
      ls.push(<rect key={`pu${i}`} x={x0 + pu.x0} y={Y(z0 + pu.z1)} width={pu.x1 - pu.x0} height={pu.z1 - pu.z0} fill="none" stroke={TINTA} strokeOpacity={0.55} vectorEffect="non-scaling-stroke" />)
  if (f === "puertas" && !conPuertas) L(xm, zBase, xm, z1, "p")
  if (f === "esquinero" && !conPuertas) L(x0 + w * 0.55, zBase, x0 + w * 0.55, z1, "e")
  if (f === "cajones") {
    const n = it.cajones ?? op.cajones ?? 3
    for (let i = 1; i < n; i++) L(x0, zBase + ((z1 - zBase) * i) / n, x1, zBase + ((z1 - zBase) * i) / n, `c${i}`)
  }
  if (f === "cajon-puertas") {
    const zc = conPuertas ? z0 + Math.max(...puertas!.map((pu) => pu.z1)) + 1.5 : z1 - Math.min(180, h * 0.25)
    L(x0, zc, x1, zc, "cp")
    if (w >= 500 && !conPuertas) L(xm, zBase, xm, zc, "cpv")
  }
  if (f === "nada") {
    for (const [i, c] of huecosDivisiones({ frente: f, colgador: op.colgador, cajonesInternos: it.cajonesInt ?? op.cajonesInternos, divisionesX: it.divisionesX }, grosor, it.ancho - grosor, grosor).centros.entries()) L(x0 + c, zBase, x0 + c, z1, `d${i}`, "5 4")
    const n = it.repisas ?? op.repisas ?? 1
    if (it.repisasEn) for (const [i, z] of it.repisasEn.entries()) L(x0, z0 + z + grosor / 2, x1, z0 + z + grosor / 2, `r${i}`, "5 4")
    else for (let i = 1; i <= n; i++) L(x0, zBase + ((z1 - zBase) * i) / (n + 1), x1, zBase + ((z1 - zBase) * i) / (n + 1), `r${i}`, "5 4")
  }
  // bisagras de cazoleta: un círculo de Ø35 por cada una, del lado donde cuelga la puerta
  for (const [i, pu] of (puertas || []).entries())
    for (const [j, b] of marcasBisagras(pu).entries())
      ls.push(
        <circle key={`b${i}-${j}`} cx={x0 + b.x} cy={Y(z0 + b.z)} r={DIAMETRO_CAZOLETA / 2} fill="rgba(255,106,26,0.25)" stroke={NARANJA} strokeWidth={1.5} vectorEffect="non-scaling-stroke" data-testid="bisagra">
        </circle>,
      )
  return <g pointerEvents="none">{ls}</g>
}

// línea de medida con su texto
function Cota({ x1, y1, x2, y2, texto, fs }: { x1: number; y1: number; x2: number; y2: number; texto: string; fs: number }) {
  const vertical = Math.abs(x1 - x2) < 0.5
  const t = fs * 0.35
  return (
    <g pointerEvents="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={SUAVE} vectorEffect="non-scaling-stroke" />
      {vertical ? (
        <>
          <line x1={x1 - t} y1={y1} x2={x1 + t} y2={y1} stroke={SUAVE} vectorEffect="non-scaling-stroke" />
          <line x1={x2 - t} y1={y2} x2={x2 + t} y2={y2} stroke={SUAVE} vectorEffect="non-scaling-stroke" />
          <text x={x1 - t * 1.2} y={(y1 + y2) / 2} fontSize={fs} textAnchor="middle" fill={TINTA} transform={`rotate(-90 ${x1 - t * 1.2} ${(y1 + y2) / 2})`}>
            {texto}
          </text>
        </>
      ) : (
        <>
          <line x1={x1} y1={y1 - t} x2={x1} y2={y1 + t} stroke={SUAVE} vectorEffect="non-scaling-stroke" />
          <line x1={x2} y1={y2 - t} x2={x2} y2={y2 + t} stroke={SUAVE} vectorEffect="non-scaling-stroke" />
          <text x={(x1 + x2) / 2} y={y1 - t * 0.8} fontSize={fs} textAnchor="middle" fill={TINTA}>
            {texto}
          </text>
        </>
      )}
    </g>
  )
}
