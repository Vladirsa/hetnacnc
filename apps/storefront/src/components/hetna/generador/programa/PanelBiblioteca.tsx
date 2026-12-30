"use client"

// Panel izquierdo de Cuarto completo: pestañas, buscador, filtro por tipo, muebles,
// accesorios, espacios y plantillas. Se separó de ProgramaMuebles.tsx, que ya era muy grande.
import { type Dispatch, type SetStateAction, useMemo, useState } from "react"

import { CATEGORIAS_ACC, COLORES_ACC, FILTRO_ACC_VACIO, type FiltroAcc, filtrarAccesorios, tamanoDe } from "@/lib/generador/accesorios"
import { MODELOS_COCINA } from "@/lib/generador/bibliotecaCocina"
import { HUECO, HUECO_ESCRITORIO, type ItemEscena, MODELOS_COCCION, PLANTILLAS, type Pared, type Plantilla, RELLENO, RELLENO_ALTO, itemDeProveedor, modeloDe } from "@/lib/generador/escenaMuebles"
import { type TipoModelo, paraBuscar, tiposDeModelo, tiposEn } from "@/lib/generador/tiposModelo"
import { AccesoriosProveedor } from "./AccesoriosProveedor"
import { CAMPO, IconoModelo, SUBTITULO } from "./controles"
import type { Doc } from "./docEstudio"
import { type CostoDe, LlenarPared } from "./LlenarPared"
import type { CambiarDoc, ChipsPared, Estirar, EstirarTecla, Paneles } from "./panelesTipos"

// pestañas de la biblioteca: cocina (bajos, altos, columnas), closet, baño, oficina y casa
export const TABS = [
  { id: "cocina", nombre: "Cocina", grupos: ["Bajos", "Altos", "Columnas"] },
  { id: "closet", nombre: "Closet", grupos: ["Closet"] },
  { id: "bano", nombre: "Baño", grupos: ["Baño"] },
  { id: "oficina", nombre: "Oficina", grupos: ["Oficina"] },
  { id: "casa", nombre: "Casa", grupos: ["Casa"] },
  { id: "accesorios", nombre: "Accesorios", grupos: [] },
] as const
export type IdTab = (typeof TABS)[number]["id"]
const NOMBRE_GRUPO: Record<string, string> = { Bajos: "Bajos (piso)", Altos: "Altos (pared)", Columnas: "Columnas", Casa: "Muebles de la casa", Closet: "Closet y vestidor", Baño: "Baño", Oficina: "Oficina" }

type Props = {
  paneles: Paneles
  setPaneles: Dispatch<SetStateAction<Paneles>>
  estirar: Estirar
  estirarTecla: EstirarTecla
  chipsPared: ChipsPared
  paredes: Pared[]
  setParedActiva: Dispatch<SetStateAction<Pared>>
  cambiarDoc: CambiarDoc
  locale: string
  tab: IdTab
  setTab: Dispatch<SetStateAction<IdTab>>
  buscar: string
  setBuscar: Dispatch<SetStateAction<string>>
  filtroAcc: FiltroAcc
  setFiltroAcc: Dispatch<SetStateAction<FiltroAcc>>
  paredAgregar: Pared
  agregar: (modelo: string) => void
  cambiar: (f: (xs: ItemEscena[]) => ItemEscena[], nuevaSel?: string | null) => void
  setAjustar: Dispatch<SetStateAction<number>>
  usarPlantilla: (k: Plantilla, titulo: string) => void
  reiniciarVista: (nuevos: ItemEscena[]) => void
  verVisor: () => void
  doc: Doc
  /** lo que cuesta una cocina propuesta, con los materiales y precios del proyecto */
  costoDe: CostoDe
  /** abre «Tres preguntas y listo» */
  empezar: () => void
  /** celular y tableta: está abierta con el atajo «Agregar» */
  enCelular: boolean
}

export function PanelBiblioteca({ empezar, paneles, setPaneles, estirar, estirarTecla, chipsPared, paredes, setParedActiva, cambiarDoc, locale, tab, setTab, buscar, setBuscar, filtroAcc, setFiltroAcc, paredAgregar, agregar, cambiar, setAjustar, usarPlantilla, reiniciarVista, verVisor, doc, costoDe, enCelular }: Props) {
  const [llenando, setLlenando] = useState(false)
  const accesorios = useMemo(() => filtrarAccesorios({ ...(tab === "accesorios" ? filtroAcc : FILTRO_ACC_VACIO), texto: buscar }), [filtroAcc, buscar, tab])
  const verAccesorios = tab === "accesorios" || !!buscar.trim()
  // segundo filtro (Puertas, Cajones…): vale solo en la pestaña donde se eligió, así al
  // cambiar de pestaña o de diseño se vuelven a ver todos
  const [filtroTipo, setFiltroTipo] = useState<{ tab: string; tipo: TipoModelo | "coccion" } | null>(null)
  const tipoBib = filtroTipo?.tab === tab ? filtroTipo.tipo : null
  const tiposBib = useMemo(() => {
    const grupos = TABS.find((t) => t.id === tab)!.grupos as readonly string[]
    const lista: { id: TipoModelo | "coccion"; nombre: string }[] = [...tiposEn(MODELOS_COCINA.filter((x) => grupos.includes(x.grupo)))]
    return tab === "cocina" ? [...lista, { id: "coccion" as const, nombre: "Cocción" }] : lista
  }, [tab])
  const modelos = useMemo(() => {
    const q = paraBuscar(buscar)
    const grupos = TABS.find((t) => t.id === tab)!.grupos as readonly string[]
    const lista = MODELOS_COCINA.filter((x) => (q ? paraBuscar(x.nombre).includes(q) : grupos.includes(x.grupo) && (!tipoBib || (tiposDeModelo(x) as string[]).includes(tipoBib))))
    return (q ? TABS.flatMap((t) => t.grupos as readonly string[]) : grupos).map((g) => [g, lista.filter((x) => x.grupo === g)] as const).filter(([, l]) => l.length)
  }, [tab, buscar, tipoBib])
  return (
    <aside className={`relative order-4 flex flex-col border-[#1F2937] bg-[#0F141C] max-lg:min-h-0 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:[flex:var(--hoja)_1_0px] ${enCelular ? "" : "max-lg:hidden"} lg:order-none lg:min-h-0 lg:shrink lg:border-r ${paneles.verIzq ? "" : "lg:hidden"}`} aria-label="Biblioteca">
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Ancho de la biblioteca (arrastra o usa las flechas)"
        aria-valuenow={paneles.izq}
        aria-valuemin={200}
        aria-valuemax={560}
        tabIndex={0}
        onPointerDown={estirar("izq")}
        onKeyDown={estirarTecla("izq")}
        onDoubleClick={() => setPaneles((p) => ({ ...p, izq: 260 }))}
        className="absolute -right-1 top-0 z-[3] hidden h-full w-2 cursor-col-resize touch-none hover:bg-[#FF6A1A]/40 focus-visible:bg-[#FF6A1A]/60 focus-visible:outline-none lg:block"
        title="Arrastra para ensanchar (doble clic: ancho normal)"
      />
      {llenando ? <LlenarPared doc={doc} cambiarDoc={cambiarDoc} costoDe={costoDe} cerrar={() => setLlenando(false)} alPoner={reiniciarVista} /> : (<>
      <div className="flex shrink-0 gap-1 border-b border-[#1F2937] p-2 max-lg:overflow-x-auto max-lg:py-1 lg:flex-wrap" role="tablist" aria-label="Tipo de mueble">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id && !buscar} onClick={() => { setTab(t.id); setBuscar("") }} className={`flex-1 whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[12px] max-lg:min-h-[44px] font-semibold ${tab === t.id && !buscar ? "bg-[#1C2431] text-white" : "text-[#8A97AB] hover:text-white"}`}>
            {t.nombre}
          </button>
        ))}
      </div>
      <div className="shrink-0 p-2 max-lg:grid max-lg:grid-cols-2 max-lg:gap-2 lg:space-y-2">
        <button type="button" onClick={empezar} className="min-h-[44px] w-full rounded-[10px] bg-[#C2560A] px-3 py-1.5 text-left text-[13px] font-bold text-white hover:bg-[#A84A08] max-lg:col-span-2" data-testid="abrir-inicio">Empezar con 3 preguntas</button>
        {tab === "cocina" && !buscar.trim() && (
          <button type="button" onClick={() => setLlenando(true)} className="min-h-[44px] w-full rounded-[10px] border border-[#FF6A1A] bg-[#FF6A1A]/15 px-3 py-1.5 text-left text-[13px] font-bold text-white hover:bg-[#FF6A1A]/25" data-testid="abrir-llenar-pared">
            Llenar la pared
            <span className="hidden text-[11px] font-normal text-[#C9D2E0] lg:block">Escribe el ancho y elige una cocina armada</span>
          </button>
        )}
        <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar mueble…" className={`${CAMPO} max-lg:min-h-[44px] max-lg:text-[16px] ${tab === "cocina" && !buscar.trim() ? "" : "max-lg:col-span-2"}`} aria-label="Buscar en la biblioteca" />
        {!buscar.trim() && tiposBib.length > 1 && (
          <div className="flex gap-1 max-lg:col-span-2 max-lg:overflow-x-auto lg:flex-wrap" role="group" aria-label="Filtrar por tipo">
            {[{ id: null, nombre: "Todos" }, ...tiposBib].map((x) => (
              <button
                key={x.id || "todos"}
                type="button"
                aria-pressed={tipoBib === x.id}
                onClick={() => setFiltroTipo(x.id ? { tab, tipo: x.id } : null)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3 text-[12px] font-semibold lg:min-h-[27px] lg:px-2 lg:text-[11px] ${tipoBib === x.id ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : "border-[#2A3546] text-[#8A97AB] hover:text-white"}`}
              >
                {x.nombre}
              </button>
            ))}
          </div>
        )}
        {paredes.length > 1 && (
          <div className="max-lg:col-span-2">
            <span className={SUBTITULO}>Agregar a la pared</span>
            {chipsPared(paredAgregar, setParedActiva, "Pared donde se agregan los muebles")}
          </div>
        )}
      </div>
      <div className="px-2 pb-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <p className="mb-2 text-[11px] leading-snug text-[#8A97AB] max-lg:hidden">Toca un mueble o arrástralo al 3D: se pone junto al anterior.</p>
        {verAccesorios && (
          <section className="mb-3">
            <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Accesorios (no se fabrican)</h3>
            {tab === "accesorios" && (
              <div className="mb-2 grid grid-cols-1 gap-1.5" aria-label="Filtros de accesorios">
                <select aria-label="Categoría" value={filtroAcc.categoria} onChange={(e) => setFiltroAcc((f) => ({ ...f, categoria: e.target.value as FiltroAcc["categoria"] }))} className={CAMPO}>
                  <option value="">Todas las categorías</option>
                  {CATEGORIAS_ACC.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select aria-label="Tamaño" value={filtroAcc.tamano} onChange={(e) => setFiltroAcc((f) => ({ ...f, tamano: e.target.value as FiltroAcc["tamano"] }))} className={CAMPO}>
                  <option value="">Cualquier tamaño</option>
                  <option value="chico">Chico (menos de 90 cm)</option>
                  <option value="mediano">Mediano</option>
                  <option value="grande">Grande (más de 170 cm)</option>
                </select>
                <select aria-label="Color" value={filtroAcc.color} onChange={(e) => setFiltroAcc((f) => ({ ...f, color: e.target.value }))} className={CAMPO}>
                  <option value="">Cualquier color</option>
                  {COLORES_ACC.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
            )}
            {accesorios.length === 0 ? (
              <p className="text-[11px] text-[#8A97AB]">Ninguno cumple esos filtros.{" "}<button type="button" className="underline" onClick={() => { setFiltroAcc(FILTRO_ACC_VACIO); setBuscar("") }}>Quitar filtros</button></p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
                {accesorios.map((a) => (
                  <button key={a.id} type="button" draggable onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", a.id)} onClick={() => agregar(a.id)} className="flex flex-col items-center gap-1 rounded-[10px] border border-dashed border-[#2A3546] p-2 text-center hover:border-[#FF6A1A]" title={`${a.nombre}: ${a.medidas.ancho} × ${a.medidas.alto} × ${a.medidas.fondo} mm. Sólo para ver el cuarto amueblado: no se fabrica ni se cobra.`}>
                    <span className="h-5 w-5 rounded-full border border-[#2A3546]" style={{ background: a.color }} aria-hidden />
                    <span className="text-[11px] font-semibold leading-tight text-white">{a.nombre}</span>
                    <span className="text-[11px] text-[#8A97AB]">{a.medidas.ancho / 10} × {a.medidas.fondo / 10} cm · {tamanoDe(a)}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
        {tab === "accesorios" && (
          <AccesoriosProveedor
            locale={locale || "mx"}
            filtro={{ ...filtroAcc, texto: buscar }}
            onElegir={(a) => {
              const it = itemDeProveedor(a, paredAgregar)
              if (!it) return
              cambiar((xs) => [...xs, it], it.id)
              setAjustar((n) => n + 1)
              verVisor()
            }}
          />
        )}
        {(tab !== "accesorios" || buscar.trim()) && modelos.map(([g, lista]) => (
          <section key={g} className="mb-3">
            <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">{NOMBRE_GRUPO[g]}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
              {lista.map((x) => {
                const noVa = paredAgregar === "isla" && x.base === "alto"
                return (
                  <button
                    key={x.id}
                    type="button"
                    draggable={!noVa}
                    disabled={noVa}
                    onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", x.id)}
                    onClick={() => agregar(x.id)}
                    className="flex flex-col items-center gap-1 rounded-[10px] border border-[#1F2937] bg-[#121923] p-1.5 text-center text-[#FF8A3D] hover:border-[#FF6A1A] disabled:opacity-35 disabled:hover:border-[#1F2937]"
                    title={noVa ? "La isla no lleva muebles de pared" : `${x.nombre}: ${x.medidas.ancho} × ${x.medidas.alto} × ${x.medidas.fondo} mm`}
                  >
                    <IconoModelo m={x} />
                    <span className="text-[11px] font-semibold leading-tight text-white">{x.nombre}</span>
                    <span className="text-[11px] text-[#8A97AB]">{x.medidas.ancho / 10} cm</span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
        {tab === "cocina" && !buscar.trim() && (!tipoBib || tipoBib === "coccion") && (
          <section className="mb-3">
            <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Cocción</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
              {MODELOS_COCCION.map(([id, ayuda]) => {
                const noVa = paredAgregar === "isla" && modeloDe(id)?.base === "alto"
                return (
                  <button
                    key={id}
                    type="button"
                    draggable={!noVa}
                    disabled={noVa}
                    onDragStart={(e) => e.dataTransfer.setData("text/x-modelo", id)}
                    onClick={() => agregar(id)}
                    className="rounded-[10px] border border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] disabled:opacity-35 disabled:hover:border-[#2A3546]"
                    title={noVa ? "La isla no lleva muebles de pared (la campana de isla va colgada del techo)" : ayuda}
                  >
                    {modeloDe(id)?.nombre}
                  </button>
                )
              })}
            </div>
          </section>
        )}
        {tab !== "accesorios" && (<section className="mb-3">
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Espacios</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
            <button type="button" onClick={() => agregar(HUECO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Hueco para el refri, la estufa o la lavadora">
              Espacio libre (piso)
            </button>
            <button type="button" onClick={() => agregar(RELLENO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Tira de ajuste entre el último mueble de piso y la pared">
              Relleno de ajuste (piso)
            </button>
            <button type="button" onClick={() => agregar(RELLENO_ALTO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Tira de ajuste entre el último alto y la pared">
              Relleno de ajuste (alto)
            </button>
            <button type="button" onClick={() => agregar(HUECO_ESCRITORIO)} className="rounded-[10px] border border-dashed border-[#2A3546] p-2 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]" title="Escritorio: hueco para la silla con la cubierta encima, entre dos cajoneras">
              Hueco para la silla (escritorio)
            </button>
          </div>
        </section>
        )}
        {tab !== "accesorios" && (<section>
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Plantillas</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1.5">
            {PLANTILLAS.map(([k, t]) => (
              <button key={k} type="button" onClick={() => usarPlantilla(k, t)} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">{t}</button>
            ))}
            <button type="button" onClick={() => {
                cambiarDoc(() => ({ items: [] }), null)
                reiniciarVista([])
              }} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2 text-[11px] font-semibold text-white hover:border-[#FF6A1A]">Empezar vacío</button>
          </div>
        </section>)}
      </div>
      </>)}
    </aside>
  )
}
