"use client"

import { useMemo, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { Ficha } from "@/lib/maquinas/datos"

// "Con esta máquina": costo por hora estimado con los mismos conceptos que usa el
// Cotizador HETNA (depreciación, luz y mantenimiento). Es una estimación con supuestos
// visibles y editables: el consumo eléctrico se calcula aproximado según el tipo.
function consumoEstimado(categoria: string, f: Ficha): number {
  const n = (k: string) => (Number.isFinite(Number(f[k])) ? Number(f[k]) : 0)
  switch (categoria) {
    case "laser-co2": return Math.max(0.6, Math.min(4, (n("potencia_w") * 12) / 1000)) // tubo + chiller + extractor
    case "laser-fibra": return Math.max(0.3, (n("potencia_w") * 3.5) / 1000)
    case "laser-diodo": return 0.15
    case "router-cnc": return Math.max(0.5, n("husillo_kw") * 1.3 + 0.6) // husillo + motores + aspiradora
    case "plasma-cnc": return Math.max(2, n("amperaje") * 0.14) // fuente de plasma + compresor
    case "impresoras-3d": return 0.35
    default: return n("potencia_kw") || 2
  }
}

const dinero = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`

export function CostoHora({ categoria, ficha, precio }: { categoria: string; ficha: Ficha; precio: number | null }) {
  const [v, setV] = useState({
    precio: precio || 0,
    anios: 5,
    horasMes: 120,
    kw: Math.round(consumoEstimado(categoria, ficha) * 10) / 10,
    luz: 3.2,
    mantenimiento: 8,
  })
  const r = useMemo(() => {
    const horasVida = Math.max(1, v.anios * v.horasMes * 12)
    const depreciacion = v.precio / horasVida
    const energia = v.kw * v.luz
    const mantenimiento = (v.precio * (v.mantenimiento / 100)) / Math.max(1, v.horasMes * 12)
    return { depreciacion, energia, mantenimiento, total: depreciacion + energia + mantenimiento }
  }, [v])
  if (!precio) return null
  const campo = (k: keyof typeof v, etiqueta: string, sufijo = "") => (
    <label className="flex flex-col text-[12.5px] text-[#40403A]">
      <span><T>{etiqueta}</T></span>
      <span className="mt-1 flex items-center rounded-lg border border-[#D9D5CB] bg-white px-2">
        <input type="number" inputMode="decimal" step="any" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) || 0 })} className="w-full border-0 bg-transparent py-1.5 text-[14px] outline-none" />
        {sufijo && <span className="text-[12px] text-[#6B675C]">{sufijo}</span>}
      </span>
    </label>
  )
  return (
    <section className="rounded-2xl border border-[#E7E4DC] bg-white p-5">
      <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><T>¿Cuánto cuesta trabajarla por hora?</T></h2>
      <p className="mt-1 text-[13.5px] text-[#6B675C]"><T>Estimación con los conceptos del Cotizador HETNA. Cambia los supuestos con los de tu taller.</T></p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {campo("precio", "Precio de la máquina", "MXN")}
        {campo("anios", "Años de vida útil", "años")}
        {campo("horasMes", "Horas de trabajo al mes", "h")}
        {campo("kw", "Consumo eléctrico (aprox.)", "kW")}
        {campo("luz", "Tarifa de luz", "$/kWh")}
        {campo("mantenimiento", "Mantenimiento al año", "% del precio")}
      </div>
      <div className="mt-4 grid gap-2 rounded-xl bg-[#FAF6EF] p-4 text-[14px] sm:grid-cols-4">
        <div><p className="m-0 text-[12px] text-[#6B675C]"><T>Depreciación</T></p><p className="m-0 font-bold">{dinero(r.depreciacion)}</p></div>
        <div><p className="m-0 text-[12px] text-[#6B675C]"><T>Luz</T></p><p className="m-0 font-bold">{dinero(r.energia)}</p></div>
        <div><p className="m-0 text-[12px] text-[#6B675C]"><T>Mantenimiento</T></p><p className="m-0 font-bold">{dinero(r.mantenimiento)}</p></div>
        <div><p className="m-0 text-[12px] text-[#6B675C]"><T>Costo de máquina por hora</T></p><p className="m-0 text-[20px] font-extrabold text-[#B34D07]">{dinero(r.total)}</p></div>
      </div>
      <p className="mt-2 text-[12px] text-[#6B675C]"><T>No incluye operador, material, herramientas ni renta del local. Para cotizar trabajos completos con tus costos reales usa el Cotizador HETNA.</T></p>
      <LocalizedClientLink href="/servicios/cotizador-cnc" className="mt-2 inline-block text-[14px] font-semibold text-[#B34D07] hover:underline"><T>Cotizar trabajos con el Cotizador HETNA</T> →</LocalizedClientLink>
    </section>
  )
}
