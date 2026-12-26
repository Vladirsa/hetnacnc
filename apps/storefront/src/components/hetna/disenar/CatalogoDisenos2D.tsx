"use client"

// El catálogo de diseños 2D: buscador, familias y máquina. Todas las tarjetas vienen en el HTML
// (son la entrada a cada página); aquí sólo se esconden las que no coinciden.
import { useDeferredValue, useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { DISENOS_2D, FAMILIAS, type Familia, type MetaDiseno } from "@/lib/generador/disenos2d/catalogo"
import { PROCESOS_CORTE, type ProcesoCorte } from "@/lib/generador/procesoCorte"

import { TarjetaDiseno2D } from "./TarjetaDiseno2D"

const plano = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
const chip = (si: boolean) => `min-h-[40px] rounded-full px-3.5 py-2 text-[13px] font-semibold transition border ${si ? "border-[#C2560A] bg-[#C2560A] text-white" : "border-[#2B3648] bg-[#1C2431] text-[#C9D2E0] hover:border-[#F28A3C] hover:text-white"}`

export function CatalogoDisenos2D() {
  const t = useT()
  const [q, setQ] = useState("")
  const [familia, setFamilia] = useState<Familia | "">("")
  const [maquina, setMaquina] = useState<ProcesoCorte | "">("")
  const busca = useDeferredValue(q)
  const indice = useMemo(() => new Map(DISENOS_2D.map((d) => [d.id, plano([d.nombre, d.texto, d.claves, t(d.nombre), t(d.texto)].join(" "))])), [t])
  const grupos = useMemo(() => {
    const palabras = plano(busca).split(/\s+/).filter(Boolean)
    const sale = (d: MetaDiseno) => (!familia || d.familia === familia) && (!maquina || d.maquinas.includes(maquina)) && palabras.every((w) => indice.get(d.id)!.includes(w))
    return FAMILIAS.map((f) => ({ f, lista: DISENOS_2D.filter((d) => d.familia === f.id && sale(d)) })).filter((g) => g.lista.length)
  }, [busca, familia, maquina, indice])
  const cuantos = grupos.reduce((n, g) => n + g.lista.length, 0)
  // sólo se vuelven a dibujar cuando cambia lo que sale, no con cada letra
  const tarjetas = useMemo(() => grupos.map(({ f, lista }, i) => (
      <section key={f.id} id={f.id} aria-labelledby={`familia-${f.id}`} className="scroll-mt-[calc(var(--alto-barra,56px)+12px)] pt-7">
        <h2 id={`familia-${f.id}`} className="m-0 text-[18px] font-bold text-white"><T>{f.nombre}</T></h2>
        <p className="m-0 mb-3 mt-0.5 text-[13.5px] text-[#8A97AB]"><T>{f.texto}</T></p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{lista.map((d, j) => <TarjetaDiseno2D key={d.id} d={d} primera={!i && j < 4} />)}</div>
      </section>
    )), [grupos])
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pb-10 lg:px-8">
      <div className="flex flex-col gap-3">
        <input
          type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Busca: letrero, caja, portón, dominó…")} aria-label={t("Buscar un diseño")}
          className="w-full rounded-[12px] border border-[#2B3648] bg-[#141B26] px-4 py-3 text-[16px] text-white outline-none placeholder:text-[#8A97AB] focus:border-[#F28A3C]"
        />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0 [&::-webkit-scrollbar]:hidden">
          <button type="button" aria-pressed={!familia} onClick={() => setFamilia("")} className={`shrink-0 ${chip(!familia)}`}><T>Todos</T></button>
          {FAMILIAS.map((f) => <button key={f.id} type="button" aria-pressed={familia === f.id} onClick={() => setFamilia(familia === f.id ? "" : f.id)} className={`shrink-0 whitespace-nowrap ${chip(familia === f.id)}`}><T>{f.nombre}</T></button>)}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-[#8A97AB]">
          <T>Para mi máquina</T>
          <select value={maquina} onChange={(e) => setMaquina(e.target.value as ProcesoCorte | "")} className="rounded-[8px] border border-[#2B3648] bg-[#1C2431] px-3 py-2 text-[14px] text-white">
            <option value="">{t("Todas")}</option>
            {PROCESOS_CORTE.map((p) => <option key={p.id} value={p.id}>{t(p.nombre)}</option>)}
          </select>
          <span role="status" className="ml-auto">{cuantos} <T>diseños</T></span>
        </label>
      </div>
      {!grupos.length && <p className="py-10 text-center text-[15px] text-[#C9D2E0]"><T>No hay un diseño así todavía. Prueba con otra palabra o quita los filtros.</T></p>}
      {tarjetas}
    </div>
  )
}
