"use client"

// «Cobros» del precio al cliente: mano de obra, cubierta, instalación y flete. Cada renglón se
// prende, se dice cómo se cobra y suma al momento. Las tarifas se recuerdan (lib/muebles/cobros.ts).
import { useState } from "react"

import { COBROS, type LineaCobro, type SumaCobros, guardarCobro } from "@/lib/muebles/cobros"
import { numeroEscrito } from "@/lib/muebles/precioCliente"

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: n >= 1000 ? 0 : 2 })}`
const CAMPO = "min-h-[44px] rounded-[8px] border border-[#2A3546] bg-[#121923] px-2 text-[16px] text-white outline-none focus:border-[#F07A1A] lg:min-h-[36px] lg:text-[13px]"

type Poner = (f: (antes: unknown) => Record<string, unknown>) => void

function Renglon({ l, poner }: { l: LineaCobro; poner: Poner }) {
  // lo que se está tecleando, tal cual; null: se enseña lo guardado
  const [txt, setTxt] = useState<string | null>(null)
  const formas = COBROS.find((c) => c.id === l.id)!.formas
  return (
    <li className={`rounded-[10px] border p-2 ${l.falta ? "border-[#F07A1A]" : "border-[#2A3546]"}`} data-testid={`cobro-${l.id}`}>
      <div className="flex items-center gap-2">
        <button type="button" role="switch" aria-checked={l.si} aria-label={`Cobrar ${l.nombre.toLowerCase()}`} onClick={() => poner((g) => guardarCobro(g, l.id, { si: !l.si }, l.forma))} className="-m-2 flex h-11 w-[52px] shrink-0 items-center justify-center">
          <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${l.si ? "justify-end" : "justify-start"}`} style={{ background: l.si ? "#FF6A1A" : "#8A97AB" }} aria-hidden>
            <span className="h-4 w-4 rounded-full" style={{ background: "#FFFFFF" }} />
          </span>
        </button>
        <span className="min-w-0 flex-1 text-[13px] font-bold text-white">{l.nombre}</span>
        <span className="font-mono text-[13px] font-bold text-white" data-testid={`cobro-${l.id}-importe`}>{!l.si ? "" : l.falta ? "Falta" : pesos(l.importe)}</span>
      </div>
      {l.si && (
        <div className="mt-2 flex items-center gap-1.5 lg:gap-1 text-[12px] text-[#C9D2E0]">
          {formas.length > 1 ? (
            <select value={l.forma} onChange={(e) => { const forma = e.target.value; setTxt(null); poner((g) => guardarCobro(g, l.id, { forma }, l.forma)) }} aria-label={`Cómo se cobra: ${l.nombre.toLowerCase()}`} className={`${CAMPO} min-w-0 flex-1 lg:px-1`}>
              {formas.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          ) : (
            <span className="flex-1">{formas[0].nombre}</span>
          )}
          {l.unidad !== "fijo" && <span className="shrink-0 whitespace-nowrap" data-testid={`cobro-${l.id}-cantidad`}>{l.unidad === "metro" ? `${l.cantidad} m` : l.cantidad} ×</span>}
          <span className="relative shrink-0">
            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2" aria-hidden>$</span>
            <input
              value={txt ?? (l.tarifa ? String(l.tarifa) : "")}
              onChange={(e) => { const v = e.target.value; setTxt(v); poner((g) => guardarCobro(g, l.id, { tarifa: numeroEscrito(v) }, l.forma)) }}
              onBlur={() => setTxt(null)}
              inputMode="decimal"
              placeholder="0"
              aria-label={`Precio de ${l.nombre.toLowerCase()}${l.unidad === "metro" ? " por metro" : l.unidad === "mueble" ? " por mueble" : ""}`}
              className={`${CAMPO} w-[84px] pl-5 text-right font-mono ${l.unidad === "fijo" ? "" : "lg:w-[64px] lg:pr-1.5"}`}
              data-testid={l.id === "mo" ? "venta-mano-obra" : `venta-${l.id}`}
            />
          </span>
        </div>
      )}
    </li>
  )
}

export function ListaCobros({ cobros, poner, hayMadera }: { cobros: SumaCobros; poner: Poner; hayMadera: boolean }) {
  // sin cubierta en el diseño, ese renglón no sale
  const lineas = cobros.lineas.filter((l) => l.id !== "cub" || l.cantidad > 0)
  return (
    <div className="flex flex-col gap-2" data-testid="lista-cobros">
      <h3 className="m-0 text-[12px] font-bold uppercase tracking-wide text-[#C9D2E0]">Cobros</h3>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">{lineas.map((l) => <Renglon key={l.id} l={l} poner={poner} />)}</ul>
      {hayMadera && lineas.some((l) => l.id === "cub" && l.si) && (
        <p className="m-0 text-[11px] leading-snug text-[#8A97AB]" data-testid="nota-madera">La cubierta de madera del diseño no se suma al material. En el 3D y en los archivos de corte sigue saliendo de madera.</p>
      )}
    </div>
  )
}
