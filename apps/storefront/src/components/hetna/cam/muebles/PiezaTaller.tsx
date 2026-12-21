"use client"

// Hoja de taller en el celular: la pieza que abre el QR de una etiqueta. El diseño viene en la
// liga; aquí se vuelve a armar el mueble y se enseña esa pieza: medida, tablero, canto, sus
// operaciones en orden y su plano como va en la hoja de corte. Sin cuenta y sin servidor.
import { useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { conCaraArriba } from "@/lib/generador/caraArriba"
import { materialDe } from "@/lib/generador/componentes"
import { medidasPieza, svgPieza } from "@/lib/generador/planosTaller"
import { armar } from "@/lib/muebles/estudio"
import { disenoDeCodigo } from "@/lib/muebles/ligaPieza"
import { operacionesDePieza } from "@/lib/muebles/operaciones"

export function PiezaTaller({ codigo, indice: i0, numero: n0 }: { codigo: string; indice: number; numero: number }) {
  const t = useT()
  const armado = useMemo(() => {
    const e = disenoDeCodigo(codigo)
    if (!e) return null
    try {
      return { nombre: e.nombre, m: armar(e).mueble }
    } catch {
      return null
    }
  }, [codigo])
  const [paso, setPaso] = useState(0)

  if (!armado || !Number.isInteger(i0) || !armado.m.piezas[i0]) {
    return (
      <div className="mx-auto max-w-[520px] py-10 text-center text-[#1B1F26]">
        <h1 className="m-0 text-[20px] font-semibold"><T>No se pudo abrir la pieza</T></h1>
        <p className="mt-2 text-[14px] text-[#5B6472]"><T>El código de la etiqueta está incompleto. Vuelve a escanearlo o imprime de nuevo las etiquetas.</T></p>
      </div>
    )
  }
  const total = armado.m.piezas.length
  const i = (((i0 + paso) % total) + total) % total
  const p = armado.m.piezas[i]
  const md = medidasPieza(p)
  const ops = operacionesDePieza(p)
  const boton = "min-h-[48px] flex-1 rounded-[10px] border border-[#D5D9E0] bg-white text-[15px] font-semibold text-[#1B1F26] active:bg-[#F3F4F6]"
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 text-[#1B1F26]">
      <header>
        <p className="m-0 text-[12px] uppercase tracking-[0.2em] text-[#8A93A0]">{armado.nombre}</p>
        <div className="mt-1 flex items-baseline gap-3">
          {/* el número grabado sólo se sabe de la pieza que se escaneó */}
          {paso === 0 && Number.isFinite(n0) && n0 > 0 && <span className="rounded-[8px] bg-[#F07A1A] px-2.5 py-1 font-mono text-[22px] font-bold text-white">#{n0}</span>}
          <h1 className="m-0 text-[22px] font-semibold leading-tight"><T>{p.nombre}</T></h1>
        </div>
      </header>

      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-[12px] border border-[#E3E6EB] bg-[#FAFAFB] p-3.5 text-[15px]">
        <dt className="text-[#5B6472]"><T>Medida</T></dt>
        <dd className="m-0 text-right font-mono font-semibold">{md.largo} × {md.ancho} · {md.grosor} mm</dd>
        <dt className="text-[#5B6472]"><T>Material</T></dt>
        <dd className="m-0 text-right"><T>{materialDe(p.material).nombre}</T></dd>
        <dt className="text-[#5B6472]"><T>Canto</T></dt>
        <dd className="m-0 text-right font-mono">{md.canto}</dd>
      </dl>

      <section>
        <h2 className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#8A93A0]"><T>Operaciones</T></h2>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {ops.map((o, k) => (
            <li key={k} className="flex gap-3 rounded-[10px] border border-[#E3E6EB] p-3">
              <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-[#1B1F26] font-mono text-[13px] text-white">{k + 1}</span>
              <span className="min-w-0">
                <span className="text-[15px] font-semibold"><T>{o.titulo}</T></span>
                {o.donde !== "arriba" && <span className={`ml-2 rounded-[6px] px-1.5 py-0.5 text-[12px] font-semibold ${o.donde === "abajo" ? "bg-[#FFF1CC] text-[#8A5A00]" : "bg-[#EEF0F3] text-[#5B6472]"}`}><T>{o.donde === "abajo" ? "voltear" : "a mano"}</T></span>}
                <span className="block font-mono text-[13px] text-[#5B6472]">{o.detalle}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#8A93A0]"><T>Plano</T></h2>
        {/* el SVG lo arma el motor a partir de medidas (no trae texto de la liga) */}
        <div className="overflow-hidden rounded-[12px] border border-[#E3E6EB] bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svgPieza(conCaraArriba(p), 520, 420) }} />
        <p className="m-0 mt-1.5 text-[12px] text-[#8A93A0]"><T>Dibujada como va en la hoja de corte, vista desde arriba.</T></p>
      </section>

      <nav className="sticky bottom-2 flex gap-2" aria-label={t("Otras piezas")}>
        <button type="button" className={boton} onClick={() => setPaso(paso - 1)}>← <T>Anterior</T></button>
        <span className="grid min-w-[64px] place-items-center font-mono text-[13px] text-[#5B6472]">{i + 1} / {total}</span>
        <button type="button" className={boton} onClick={() => setPaso(paso + 1)}><T>Siguiente</T> →</button>
      </nav>
    </div>
  )
}
