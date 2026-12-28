"use client"

// «Llenar la pared» (biblioteca de Cuarto completo): se escribe el ancho de la pared y salen tres
// cocinas armadas, con su dibujo, sus hojas y su costo. Tocar una la pone en el 3D; «Usar esta» la
// deja y «Cancelar» regresa el cuarto como estaba. La cuenta vive en lib/generador/llenarPared.ts.
import { useEffect, useMemo, useRef, useState } from "react"

import { type Cuarto, type ItemEscena, filaDe, modeloDe } from "@/lib/generador/escenaMuebles"
import { ANCHO_MIN_PARED, type IdPropuesta, type Propuesta, propuestasPared, tramoLibre } from "@/lib/generador/llenarPared"

import { Medida } from "./controles"
import type { Doc } from "./docEstudio"
import type { CambiarDoc } from "./panelesTipos"

export type CostoPropuesta = { muebles: number; hojas: number; total: number; faltan: number }
/** Lo que cuesta un cuarto con los materiales y precios del proyecto abierto. */
export type CostoDe = (items: ItemEscena[], cuarto: Cuarto) => CostoPropuesta

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`

/** La pared vista de frente, sólo con contornos. */
function DibujoPared({ p, cuarto, alturaAltos }: { p: Propuesta; cuarto: Cuarto; alturaAltos: number }) {
  const ALTO = 2250
  const x: Record<string, number> = { piso: 0, pared: 0 }
  const linea = { stroke: "#5B5F66", strokeWidth: 14, fill: "none" } as const
  const formas = p.items.map((it) => {
    const fila = filaDe(it), ini = x[fila] + (it.separacion || 0)
    x[fila] = ini + it.ancho
    const z = fila === "pared" ? alturaAltos : 0
    const y = ALTO - z - it.alto
    const frente = modeloDe(it.modelo)?.receta.frente, cajones = modeloDe(it.modelo)?.receta.cajones || 3
    if (it.modelo === "campana")
      return (
        <g key={it.id} fill="#8A97AB">
          <rect x={ini + 40} y={ALTO - alturaAltos - 110} width={it.ancho - 80} height={110} />
          <rect x={ini + it.ancho / 2 - 110} y={y} width={220} height={it.alto - 110} />
        </g>
      )
    return (
      <g key={it.id}>
        <rect x={ini} y={y} width={it.ancho} height={it.alto} fill={it.modelo === "estufa" ? "#6B7078" : "#FFFFFF"} stroke="#4A4943" strokeWidth={14} />
        {frente === "puertas" && <path d={`M${ini + it.ancho / 2} ${y}v${it.alto}`} {...linea} />}
        {frente === "cajones" && Array.from({ length: cajones - 1 }, (_, i) => <path key={i} d={`M${ini} ${y + (it.alto * (i + 1)) / cajones}h${it.ancho}`} {...linea} />)}
        {fila === "piso" && it.modelo !== "estufa" && it.modelo !== "alacena" && <rect x={ini} y={y - 45} width={it.ancho} height={45} fill="#8A5A32" />}
      </g>
    )
  })
  return (
    <svg viewBox={`-60 -40 ${cuarto.ancho + 120} ${ALTO + 80}`} className="block h-[104px] w-full rounded-[8px]" style={{ background: "#EDE8DF" }} aria-hidden>
      {cuarto.aberturas.filter((a) => a.pared === "A").map((a) => <rect key={a.id} x={a.desde} y={ALTO - a.alto - (a.tipo === "puerta" ? 0 : a.sobrePiso)} width={a.ancho} height={a.alto} fill={a.tipo === "puerta" ? "#CFC6B6" : "#CFE6F2"} />)}
      {formas}
    </svg>
  )
}

export function LlenarPared({ doc, cambiarDoc, costoDe, cerrar, alPoner }: { doc: Doc; cambiarDoc: CambiarDoc; costoDe: CostoDe; cerrar: () => void; /** cuando se pone una cocina: vuelve a encuadrar el 3D */ alPoner: (items: ItemEscena[]) => void }) {
  // el cuarto como estaba al abrir, para «Cancelar»
  const antes = useRef<Doc>(doc)
  const [ancho, setAncho] = useState(doc.cuarto.ancho)
  const [elegida, setElegida] = useState<IdPropuesta | null>(null)
  // ya se puso alguna en el 3D (al cambiar el ancho se suelta la elegida, pero el cuarto ya cambió)
  const [cambiado, setCambiado] = useState(false)
  // otra pared en el dibujo de antes: con un ancho nuevo las medidas reales de esa pared ya no valen
  const cuarto = useMemo((): Cuarto => {
    const c = antes.current.cuarto
    const { A: _a, ...reales } = c.reales || {}
    return { ...c, forma: "recta", isla: false, ancho, ...(ancho === c.ancho ? {} : { reales: Object.keys(reales).length ? reales : undefined }) }
  }, [ancho])
  const propuestas = useMemo(() => propuestasPared(cuarto, doc.alturaAltos), [cuarto, doc.alturaAltos])
  const libre = tramoLibre(cuarto)
  // el costo pide armar cada cocina: una por una, para no trabar la pantalla
  const [costos, setCostos] = useState<Partial<Record<IdPropuesta, CostoPropuesta>>>({})
  const calcular = useRef(costoDe)
  calcular.current = costoDe
  useEffect(() => {
    setCostos({})
    let vivo = true
    const siguiente = (i: number) => {
      const p = propuestas[i]
      if (!vivo || !p) return
      const c = calcular.current(p.items, cuarto)
      setCostos((x) => ({ ...x, [p.id]: c }))
      setTimeout(() => siguiente(i + 1), 30)
    }
    const t = setTimeout(() => siguiente(0), 60)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [propuestas, cuarto])

  const poner = (p: Propuesta) => {
    setElegida(p.id)
    setCambiado(true)
    cambiarDoc(() => ({ items: p.items, cuarto }), null)
    alPoner(p.items)
  }
  const cancelar = () => {
    if (cambiado) {
      const { items, cuarto: c } = antes.current
      cambiarDoc(() => ({ items, cuarto: c }), null)
      alPoner(items)
    }
    cerrar()
  }
  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2 p-2" aria-label="Llenar la pared" data-testid="llenar-pared">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[14px] font-bold text-white">Llenar la pared</h3>
        <div className="flex items-center gap-2">
          <button type="button" onClick={cancelar} className="min-h-[44px] rounded-[8px] px-2 text-[12px] font-semibold text-[#C9D2E0] hover:text-white lg:min-h-[32px]" data-testid="pared-cancelar">{cambiado ? "Cancelar" : "Cerrar"}</button>
          {/* en celular va arriba: abajo de las tarjetas quedaba fuera de la vista */}
          {elegida && <button type="button" onClick={cerrar} className="min-h-[44px] rounded-[10px] bg-[#FF6A1A] px-4 text-[13px] font-bold text-black lg:hidden" data-testid="pared-usar-celular">Usar esta</button>}
        </div>
      </div>
      <Medida etiqueta="Ancho de la pared (mm)" valor={ancho} min={1200} max={12000} cambiar={(n) => { setAncho(n); setElegida(null) }} />
      {libre[1] - libre[0] < cuarto.ancho - 1 && propuestas.length > 0 && <p className="m-0 text-[11px] leading-snug text-[#8A97AB]" data-testid="pared-libre">Se usan {Math.round(libre[1] - libre[0]).toLocaleString("es-MX")} mm: lo que queda libre de la pared.</p>}
      {propuestas.length === 0 ? (
        <p role="status" className="m-0 rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]" data-testid="pared-chica">Para una cocina hacen falta al menos {ANCHO_MIN_PARED.toLocaleString("es-MX")} mm libres de pared. Escribe otra medida o agrega los muebles uno por uno.</p>
      ) : (
        <div className="flex min-h-0 gap-2 overflow-x-auto pb-1 max-lg:snap-x lg:flex-1 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden" role="group" aria-label="Cocinas propuestas">
          {propuestas.map((p) => {
            const c = costos[p.id], si = elegida === p.id
            return (
              <button key={p.id} type="button" onClick={() => poner(p)} aria-pressed={si} data-testid={`propuesta-${p.id}`} className={`shrink-0 rounded-[12px] border-2 p-1.5 text-left max-lg:w-[250px] max-lg:snap-start ${si ? "border-[#FF6A1A] bg-[#FF6A1A]/15" : "border-[#2A3546] bg-[#121923] hover:border-[#FF6A1A]"}`}>
                <DibujoPared p={p} cuarto={cuarto} alturaAltos={doc.alturaAltos} />
                <span className="mt-1.5 flex items-baseline justify-between gap-1 text-[13px] font-bold text-white">
                  <span>{p.nombre}</span>
                  <span data-testid={`costo-${p.id}`}>{c ? `${pesos(c.total)}${c.faltan ? "+" : ""}` : "…"}</span>
                </span>
                <span className="block min-h-[16px] text-[11px] text-[#8A97AB]">{c ? `${c.muebles} muebles · ${c.hojas} ${c.hojas === 1 ? "hoja" : "hojas"}` : "Calculando…"}</span>
              </button>
            )
          })}
        </div>
      )}
      {propuestas.length > 0 && (
        <>
          <button type="button" onClick={cerrar} disabled={!elegida} className="min-h-[44px] w-full shrink-0 rounded-[10px] max-lg:hidden bg-[#FF6A1A] px-3 text-[13px] font-bold text-black hover:bg-[#FF8A3D] disabled:opacity-40" data-testid="pared-usar">{elegida ? "Usar esta" : "Toca una para verla"}</button>
          <p className="m-0 text-[11px] leading-snug text-[#8A97AB]">Cambia los muebles que ya tenías. Costo de tableros y herrajes, aprox.; después mueves o cambias cada mueble.</p>
        </>
      )}
    </section>
  )
}
