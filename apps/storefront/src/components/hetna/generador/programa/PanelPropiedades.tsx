"use client"

// Panel derecho de Cuarto completo: el mueble elegido, el cuarto (forma, ventanas y puertas)
// y todo el proyecto (tablero, grosor, herrajes). Se separó de ProgramaMuebles.tsx.
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react"

import { COLORES_ACC, esAccesorio, hexValido } from "@/lib/generador/accesorios"
import { type ModeloCocina, opcionesModelo } from "@/lib/generador/bibliotecaCocina"
import { DISENOS_FRENTE, type DisenoFrente, type Material, type MuebleCompleto, type PiezaMueble, TIRADORES, type TableroC, type Tirador, esIdPropio, materialDe } from "@/lib/generador/componentes"
import { ANCHO_MIN_RELLENO, type Abertura, type AjustePieza, type Cuarto, type Escena, type ItemEscena, type MedidaReal, NOMBRE_PARED, type Pared, type ParedReal, esRelleno, filaDe, maxAncho, paredDe, sinCaja, variacionPared } from "@/lib/generador/escenaMuebles"
import type { Frente } from "@/lib/generador/gabinete"
import type { DefHerraje } from "@/lib/generador/herrajes"
import { perdidasAlEditarSolo, puedeEditarSolo } from "@/lib/generador/muebleACuarto"
import type { ReglasTaller } from "@/lib/generador/reglasTaller"
import { BibliotecaHerrajes, useHerrajes } from "../BibliotecaHerrajes"
import { CompraAccesorio } from "./AccesoriosProveedor"
import CantoPieza from "./CantoPieza"
import { CAMPO, Chip, Contador, Medida, Num, SUBTITULO } from "./controles"
import { type Doc, FRENTES } from "./docEstudio"
import { HojasPorTablero } from "./HojasCuarto"
import { abrirPreciosCuarto } from "./MisTablerosCuarto"
import { RecorteCostados } from "./RecorteCostados"
import { ReglasCuarto } from "./ReglasCuarto"
import { TarjetasMaterial } from "./TarjetasMaterial"
import { ListaPrecios } from "@/components/hetna/cam/muebles/CostoMueble"
import { PrecioCliente } from "@/components/hetna/cam/muebles/PrecioCliente"
import { type PrecioCuarto, tablerosDeCubierta } from "@/lib/muebles/precioCuarto"
import { QueFalta, irADondeCotizar } from "@/components/hetna/cam/muebles/QueFalta"
import type { BaseCobro } from "@/lib/muebles/cobros"

import { HojaPestana, PestanasPanel } from "./PestanasPanel"
import type { CambiarDoc, ChipsPared, Estirar, EstirarTecla, Paneles } from "./panelesTipos"

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`
export const CORTO_PARED: Record<Pared, string> = { A: "Fondo", izq: "Izquierda", der: "Derecha", isla: "Isla" }

type Props = {
  gruesoCanto: number
  /** mm entre piezas en la hoja (regla del taller) */
  separacion?: number
  /** se cobra una cubierta de otro material: `precio` ya viene sin la de madera */
  sinCubierta: boolean
  precio: PrecioCuarto
  /** los precios guardados (de ahí sale la hoja de compra de cada tablero) */
  precios: Record<string, unknown>
  /** el diseño cambió y el costo que se ve todavía es el anterior */
  calculando: boolean
  /** guarda el precio de un material, el mismo que usa Un mueble */
  ponerPrecio: (k: string, v: string) => void
  nMuebles: number
  /** de qué tamaño es el cuarto: con esto se cobra por mueble y por metro */
  baseCobro: BaseCobro
  alDescargar: () => void
  /** la hora del último toque a «Cotizar» de la barra: abre Costo en el precio al cliente */
  /** en celular y tableta la pestaña la mandan los atajos de abajo (null: el panel está cerrado) */
  pestanaCel?: "mueble" | "cuarto" | "material" | "costo" | null
  /** la cotización de este diseño ya quedó en el Cotizador */
  alCotizar?: () => void
  irACotizar: number
  nombreProyecto: string
  paneles: Paneles
  setPaneles: Dispatch<SetStateAction<Paneles>>
  estirar: Estirar
  estirarTecla: EstirarTecla
  chipsPared: ChipsPared
  paredes: Pared[]
  setParedActiva: Dispatch<SetStateAction<Pared>>
  cambiarDoc: CambiarDoc
  locale: string
  setParedFrente: Dispatch<SetStateAction<Pared>>
  doc: Doc
  cuarto: Cuarto
  cambiarCuarto: (c: Partial<Cuarto>) => void
  verReales: boolean
  setVerReales: Dispatch<SetStateAction<boolean>>
  cambiarReal: (p: ParedReal, k: keyof MedidaReal, v: number) => void
  agregarAbertura: (tipo: "puerta" | "ventana") => void
  editarAbertura: (id: string, c: Partial<Abertura>) => void
  escena: Escena
  m: MuebleCompleto
  avisosGrosor: string[]
  sel: ItemEscena | null
  selModelo: ModeloCocina | null | undefined
  efectivo: { frente: Frente; repisas: number; cajones: number; cajonesInt: number; movibles: boolean } | null
  editar: (cambio: Partial<ItemEscena>) => void | null
  alEditarSolo?: (it: ItemEscena, materialDoc: string) => void
  pzSel: string | null
  setPzSel: Dispatch<SetStateAction<string | null>>
  piezaSel: PiezaMueble | null
  tableroSel: TableroC | null
  ajustarPieza: (nombre: string, aj: AjustePieza | null) => void
  material: string
  grosor: number
  grosoresMat: number[]
  coloresGrosor: Material[]
  tirador: Tirador
  disenoFrente: DisenoFrente
  herrajeProyecto: DefHerraje
  herrajesDoc: DefHerraje[]
  herrajesLista: ReturnType<typeof useHerrajes>
  cubierta: boolean
  alturaAltos: number
  reglasTaller?: ReglasTaller
}

export function PanelPropiedades({ irACotizar, nombreProyecto, paneles, setPaneles, estirar, estirarTecla, chipsPared, paredes, setParedActiva, cambiarDoc, locale, setParedFrente, doc, cuarto, cambiarCuarto, verReales, setVerReales, cambiarReal, agregarAbertura, editarAbertura, escena, m, avisosGrosor, sel, selModelo, efectivo, editar, alEditarSolo, pzSel, setPzSel, piezaSel, tableroSel, ajustarPieza, material, grosor, grosoresMat, coloresGrosor, tirador, disenoFrente, herrajeProyecto, herrajesDoc, herrajesLista, cubierta, alturaAltos, reglasTaller, precio, precios, calculando, ponerPrecio, nMuebles, baseCobro, alDescargar, gruesoCanto, separacion, sinCubierta, alCotizar, pestanaCel }: Props) {
  const [verPrecios, setVerPrecios] = useState(false)
  // el cuerpo y los frentes pueden ir de distinto material: basta uno con canto o con veta
  const conCanto = [material, doc.materialFrentes || material].some((x) => materialDe(x).canto)
  const conVeta = [material, doc.materialFrentes || material].some((x) => materialDe(x).veta)
  const otros = precio.renglones.filter((r) => r.unidad !== "hoja")
  const cajaPanel = useRef<HTMLElement>(null)
  const irA = (cual: string) => setTimeout(() => cajaPanel.current?.querySelector(cual)?.scrollIntoView({ block: "center", behavior: "smooth" }), 60)
  // con algo sin precio, «Cotizar» lleva a la primera casilla vacía de «¿Qué falta?»
  const irAPrecioFaltante = () => cajaPanel.current?.querySelector<HTMLInputElement>("[data-testid=que-falta] [data-falta] input")?.focus()
  const [pestanaPc, setPestana] = useState<"mueble" | "cuarto" | "material" | "costo">("cuarto")
  const pestana = pestanaCel || pestanaPc
  // al tocar un mueble se abre su pestaña; al soltarlo, la que estaba se queda
  const idSel = sel?.id
  useEffect(() => {
    if (idSel) setPestana("mueble")
  }, [idSel])
  // «Cotizar» de la barra: a la pestaña Costo, donde están el precio al cliente y el botón que la manda
  useEffect(() => {
    if (!irACotizar || Date.now() - irACotizar > 1500) return
    setPestana("costo")
    const t = setTimeout(() => irADondeCotizar(cajaPanel.current), 150)
    return () => clearTimeout(t)
  }, [irACotizar])
  return (
    <aside className={`relative order-4 border-[#1F2937] bg-[#0F141C] max-lg:min-h-0 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:[flex:var(--hoja)_1_0px] ${pestanaCel ? "" : "max-lg:hidden"} lg:order-none lg:min-h-0 lg:border-l ${paneles.verDer ? "" : "lg:hidden"}`} aria-label="Propiedades" data-panel-propiedades ref={cajaPanel}>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Ancho de propiedades (arrastra o usa las flechas)"
        aria-valuenow={paneles.der}
        aria-valuemin={200}
        aria-valuemax={560}
        tabIndex={0}
        onPointerDown={estirar("der")}
        onKeyDown={estirarTecla("der")}
        onDoubleClick={() => setPaneles((p) => ({ ...p, der: 290 }))}
        className="absolute -left-1 top-0 z-[3] hidden h-full w-2 cursor-col-resize touch-none hover:bg-[#FF6A1A]/40 focus-visible:bg-[#FF6A1A]/60 focus-visible:outline-none lg:block"
        title="Arrastra para ensanchar (doble clic: ancho normal)"
      />
      <div className="p-3 lg:h-full lg:overflow-y-auto">
      <div className="hidden lg:contents">
      <PestanasPanel etiqueta="Propiedades" activa={pestana} cambiar={setPestana} lista={[{ id: "mueble", nombre: "Mueble" }, { id: "cuarto", nombre: "Cuarto" }, { id: "material", nombre: "Material" }, { id: "costo", nombre: "Costo" }]} />
      </div>
      <HojaPestana id="mueble" activa={pestana}>
      {sel && selModelo && pzSel && (
        <section className="mb-4 space-y-3 rounded-[12px] border border-[#FF6A1A]/60 bg-[#1A1410] p-3" aria-label="Pieza elegida">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[#FF8A3D]">Pieza</p>
            <h2 className="text-[15px] font-bold text-white">{pzSel}</h2>
            {tableroSel && (
              <p className="text-[11px] text-[#8A97AB]">
                {(() => {
                  const d = [tableroSel.x1 - tableroSel.x0, tableroSel.y1 - tableroSel.y0, tableroSel.z1 - tableroSel.z0].map((v) => Math.round(v))
                  const g = Math.min(...d)
                  const [a, b] = d.filter((_, k) => k !== d.indexOf(g)).sort((u, v) => v - u)
                  return `${a} × ${b} mm · ${g} mm de grueso · ${materialDe(tableroSel.material || material).nombre}`
                })()}
              </p>
            )}
            <p className="text-[11px] text-[#8A97AB]">Toca otra pieza de este mueble para cambiarla, o «Todo el mueble» para volver a él.</p>
          </div>
          <div>
            <span className={SUBTITULO}>Color de esta pieza</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {coloresGrosor.map((x) => (
                <button key={x.id} type="button" onClick={() => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], material: x.id })} aria-pressed={sel.piezas?.[pzSel]?.material === x.id} title={x.nombre} aria-label={`${x.nombre} para esta pieza`} className={`h-7 w-7 ${esIdPropio(x.id) ? "rounded-[7px]" : "rounded-full"} border-2 ${sel.piezas?.[pzSel]?.material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
              ))}
              {sel.piezas?.[pzSel]?.material && (
                <button type="button" onClick={() => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], material: undefined })} className="rounded-[8px] px-2 py-1 text-[11px] text-[#C9D2E0] underline hover:text-white">
                  Como el mueble
                </button>
              )}
            </div>
          </div>
          {piezaSel && materialDe(piezaSel.material).canto && (
            <CantoPieza
              pieza={piezaSel}
              aMano={!!sel.piezas?.[pzSel]?.canto}
              cambiar={(canto) => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], canto })}
            />
          )}
          {piezaSel && !materialDe(piezaSel.material).canto && sel.piezas?.[pzSel]?.canto && (
            <p className="text-[11px] leading-snug text-[#8A97AB]">
              {materialDe(piezaSel.material).nombre} no lleva canto de PVC: el canto que escogiste se guarda para cuando cambies a melamina.{" "}
              <button type="button" onClick={() => ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], canto: undefined })} className="underline hover:text-white">Quitarlo</button>
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setPzSel(null)} className="rounded-[8px] border border-[#2A3546] px-2.5 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
              Todo el mueble
            </button>
            <button
              type="button"
              onClick={() => {
                ajustarPieza(pzSel, { ...sel.piezas?.[pzSel], quitar: true })
                setPzSel(null)
              }}
              className="rounded-[8px] border border-[#2A3546] px-2.5 py-1.5 text-[12px] font-semibold text-[#FF8A80] hover:border-[#FF8A80]"
              title="No se corta ni se arma (se puede regresar desde el mueble)"
            >
              Quitar pieza
            </button>
          </div>
        </section>
      )}
      {sel && selModelo ? (
        <section className="mb-5 space-y-3">
          <div>
            <h2 className="text-[15px] font-bold text-white">{selModelo.nombre}</h2>
            <p className="text-[11px] text-[#8A97AB]">{filaDe(sel) === "pared" ? "Va colgado en la pared" : "Va en el piso"}</p>
            {alEditarSolo && puedeEditarSolo(sel) && (() => { const pierde = [...perdidasAlEditarSolo(sel), ...(doc.materialFrentes && !sel.material ? ["el material aparte de los frentes"] : [])]; return (
              <div className="mt-2">
                <button type="button" data-testid="editar-solo" onClick={() => alEditarSolo(sel, doc.material)} className="rounded-[8px] border border-[#2A3546] px-2.5 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] hover:text-white">
                  Editar solo este mueble
                </button>
                <p className="mt-1 text-[11px] text-[#8A97AB]">
                  Abre una copia en «Un mueble» (con sus medidas, frente y material); esta pieza se queda en el cuarto.
                  {pierde.length > 0 && ` No viaja: ${pierde.join(", ")}.`}
                </p>
              </div>
            ) })()}
          </div>
          {paredes.length > 1 && (
            <div>
              <span className={SUBTITULO}>Pared</span>
              {chipsPared(paredDe(sel), (p) => { editar({ pared: p === "A" ? undefined : p, separacion: undefined }); setParedActiva(p); setParedFrente(p) }, "Pared del mueble", filaDe(sel) === "pared")}
            </div>
          )}
          <div className="grid grid-cols-1 gap-2">
            <Medida etiqueta="Ancho" valor={sel.ancho} min={esRelleno(sel.modelo) ? ANCHO_MIN_RELLENO : 150} max={maxAncho(sel.modelo)} cambiar={(n) => editar({ ancho: n })} />
            <Medida etiqueta="Alto" valor={sel.alto} min={200} max={2600} cambiar={(n) => editar({ alto: n })} />
            <Medida etiqueta="Fondo" valor={sel.fondo} min={150} max={900} cambiar={(n) => editar({ fondo: n })} />
            <Medida etiqueta={paredDe(sel) === "izq" ? "Espacio a su derecha" : "Espacio a su izquierda"} valor={sel.separacion || 0} min={0} max={3000} cambiar={(n) => editar({ separacion: n || undefined })} />
            <p className="text-[11px] leading-snug text-[#8A97AB]">En la Planta o el Frente arrastra el mueble a lo largo de su pared: se pega solo a sus vecinos y a la esquina.</p>
          </div>
          {sel.oferta && <CompraAccesorio oferta={sel.oferta} locale={locale || "mx"} />}
          {esAccesorio(sel.modelo) && (
            <div>
              <span className={SUBTITULO}>Color</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {COLORES_ACC.map((x) => (
                  <button key={x.id} type="button" onClick={() => editar({ color: x.hex })} aria-pressed={hexValido(sel.color)?.toLowerCase() === x.hex.toLowerCase()} title={x.nombre} aria-label={x.nombre} className={`h-7 w-7 rounded-full border-2 ${hexValido(sel.color)?.toLowerCase() === x.hex.toLowerCase() ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.hex }} />
                ))}
                {sel.color && <button type="button" onClick={() => editar({ color: undefined })} className="rounded-[8px] px-2 py-1 text-[11px] text-[#C9D2E0] underline hover:text-white">Color de inicio</button>}
              </div>
              <p className="mt-1 text-[11px] text-[#8A97AB]">{sel.oferta ? "El diseño no lo cobra: se compra aparte con el botón de arriba. No se fabrica ni lleva piezas." : "Accesorio: sólo para ver el cuarto amueblado. No se fabrica, no lleva piezas y no se cobra."}</p>
            </div>
          )}
          {!sinCaja(sel.modelo) && (
            <div>
              <span className={SUBTITULO}>Color de este mueble</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {coloresGrosor.map((x) => (
                  <button key={x.id} type="button" onClick={() => editar({ material: x.id })} aria-pressed={sel.material === x.id} title={x.nombre} aria-label={`${x.nombre} para este mueble`} className={`h-7 w-7 ${esIdPropio(x.id) ? "rounded-[7px]" : "rounded-full"} border-2 ${sel.material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
                ))}
                {sel.material && (
                  <button type="button" onClick={() => editar({ material: undefined })} className="rounded-[8px] px-2 py-1 text-[11px] text-[#C9D2E0] underline hover:text-white">
                    Como el proyecto
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#8A97AB]">{doc.materialFrentes ? "Pinta todo el mueble, también sus frentes. " : ""}Para cambiarle el color a una sola pieza o quitarla: «Cambiar una pieza» o doble clic en el 3D.</p>
              {(() => {
                const quitadas = Object.entries(sel.piezas || {}).filter(([, a]) => a.quitar).map(([n]) => n)
                return quitadas.length ? (
                  <div className="mt-2 rounded-[8px] border border-[#2A3546] p-2">
                    <p className="text-[11px] text-[#C9D2E0]">Piezas quitadas: {quitadas.join(", ")}</p>
                    <button type="button" onClick={() => {
                        const quedan = Object.fromEntries(Object.entries(sel.piezas || {}).flatMap(([n, a]) => (a.material ? [[n, { material: a.material }]] : [])))
                        editar({ piezas: Object.keys(quedan).length ? quedan : undefined })
                      }} className="mt-1 text-[11px] font-semibold text-[#FF8A3D] underline">
                      Regresarlas
                    </button>
                  </div>
                ) : null
              })()}
            </div>
          )}
          {!sinCaja(sel.modelo) && (
            <>
              <div>
                <span className={SUBTITULO}>Frente</span>
                <div className="flex flex-wrap gap-1.5">
                  {(selModelo.receta.frente === "esquinero" ? [{ id: "esquinero" as Frente, nombre: "Esquinero" }, ...FRENTES] : FRENTES).map((f) => (
                    <Chip key={f.id} activo={efectivo!.frente === f.id} onClick={() => editar({ frente: f.id })}>
                      {f.nombre}
                    </Chip>
                  ))}
                </div>
              </div>
              {efectivo!.frente === "cajones" ? (
                <Contador etiqueta="Cajones" valor={efectivo!.cajones} min={1} max={8} cambiar={(n) => editar({ cajones: n })} />
              ) : (
                <>
                  <Contador etiqueta="Repisas" valor={sel.repisasEn ? sel.repisasEn.length : efectivo!.repisas} min={0} max={8} cambiar={(n) => editar({ repisas: n, repisasEn: undefined })} />
                  <RepisasAMano alto={sel.alto} zs={sel.repisasEn} reparto={Array.from({ length: efectivo!.repisas }, (_, k) => Math.round(((k + 1) * sel.alto) / (efectivo!.repisas + 1)))} cambiar={(zs) => editar(zs ? { repisasEn: zs, repisas: zs.length } : { repisasEn: undefined })} />
                  {["puerta", "puertas", "nada"].includes(efectivo!.frente) && !efectivo!.cajonesInt && !opcionesModelo(selModelo, sel, grosor).colgador && (
                    <>
                    <DivisionesAMano ancho={sel.ancho} xs={sel.divisionesX} cambiar={(xs) => editar({ divisionesX: xs ?? undefined })}  />
                    {!!sel.divisionesX?.length && <label className="mt-1.5 flex min-h-[36px] items-center gap-2 text-[12px] text-[#C9D2E0]" title="La repisa va entera; repisa y división se cruzan con una ranura a medio fondo. Las repisas quedan fijas."><input type="checkbox" checked={sel.peine !== undefined} onChange={(e) => editar({ peine: e.target.checked ? 0.3 : undefined })} className="h-4 w-4 accent-[#FF6A1A]" data-testid="division-peine" />Entrelazada con las repisas (tipo peine)</label>}
                    </>
                  )}
                  {efectivo!.repisas > 0 && (
                    <label className="flex items-center gap-2 text-[12px] text-[#C9D2E0]">
                      <input type="checkbox" checked={efectivo!.movibles} onChange={(e) => editar({ movibles: e.target.checked })} className="h-4 w-4 accent-[#FF6A1A]" />
                      Repisas movibles (se suben o bajan sobre pijas)
                    </label>
                  )}
                </>
              )}
              {selModelo.grupo === "Closet" && selModelo.base === "columna" && ["puerta", "puertas", "nada"].includes(efectivo!.frente) && (
                <Contador etiqueta="Cajones por dentro" valor={efectivo!.cajonesInt} min={0} max={4} cambiar={(n) => editar({ cajonesInt: n })} />
              )}
              <RecorteCostados sel={sel} items={doc.items} editar={editar} cambiarDoc={cambiarDoc} />
              <label className="block">
                <span className={SUBTITULO}>Herraje de este mueble</span>
                <select
                  value={sel?.herraje || ""}
                  onChange={(e) => {
                    const id = e.target.value
                    const h = herrajesDoc.find((x) => x.id === id)
                    // los herrajes del cliente se guardan en el proyecto (para abrirlo en otro equipo)
                    cambiarDoc((d) => ({
                      items: d.items.map((it) => (it.id === sel?.id ? { ...it, herraje: id || undefined } : it)),
                      ...(h && herrajesLista.esMio(h.id) ? { herrajes: [h, ...(d.herrajes || []).filter((x) => x.id !== h.id)].slice(0, 12) } : {}),
                    }))
                  }}
                  className={CAMPO}
                  aria-label="Herraje de este mueble"
                >
                  <option value="">Como el proyecto ({herrajeProyecto.nombre})</option>
                  {sel?.herraje && !herrajesDoc.some((h) => h.id === sel.herraje) && <option value={sel.herraje}>Herraje que ya no está (se usa el del proyecto)</option>}
                  {herrajesDoc.map((h) => (
                    <option key={h.id} value={h.id}>{h.nombre}{h.precio ? ` · $${h.precio}` : ""}</option>
                  ))}
                </select>
              </label>
            </>
          )}
        </section>
      ) : (
        <p className="mb-5 rounded-[10px] border border-dashed border-[#2A3546] p-3 text-[12px] leading-snug text-[#8A97AB]">
          Toca un mueble en el 3D o en los planos para cambiar sus medidas, su frente, sus repisas y su pared.
        </p>
      )}
      </HojaPestana>

      <HojaPestana id="cuarto" activa={pestana}>
      <section className="space-y-3" aria-label="El cuarto">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#C9D2E0] max-lg:hidden">El cuarto</h2>
        <div>
          <span className={SUBTITULO}>Forma del cuarto</span>
          <div className="flex flex-wrap gap-1.5">
            {([["recta", "En línea"], ["L", "En L"], ["U", "En U"]] as const).map(([f, t]) => (
              <Chip key={f} activo={cuarto.forma === f} onClick={() => cambiarCuarto({ forma: f })}>{t}</Chip>
            ))}
          </div>
        </div>
        {cuarto.forma === "L" && (
          <div>
            <span className={SUBTITULO}>La segunda pared va</span>
            <div className="flex flex-wrap gap-1.5">
              <Chip activo={cuarto.ladoL === "izq"} onClick={() => cambiarCuarto({ ladoL: "izq" })}>A la izquierda</Chip>
              <Chip activo={cuarto.ladoL === "der"} onClick={() => cambiarCuarto({ ladoL: "der" })}>A la derecha</Chip>
            </div>
          </div>
        )}
        <label className="flex items-center gap-2 text-[13px] text-[#C9D2E0]">
          <input type="checkbox" checked={cuarto.isla} onChange={(e) => cambiarCuarto({ isla: e.target.checked })} className="h-4 w-4 accent-[#FF6A1A]" />
          Con isla al centro
        </label>
        <Medida etiqueta="Pared del fondo" valor={cuarto.ancho} min={1200} max={12000} cambiar={(n) => cambiarCuarto({ ancho: n })} />
        {paredes.includes("izq") && <Medida etiqueta="Pared izquierda" valor={cuarto.izq} min={600} max={12000} cambiar={(n) => cambiarCuarto({ izq: n })} />}
        {paredes.includes("der") && <Medida etiqueta="Pared derecha" valor={cuarto.der} min={600} max={12000} cambiar={(n) => cambiarCuarto({ der: n })} />}
        <Medida etiqueta="Alto del techo" valor={cuarto.alto} min={2100} max={4000} cambiar={(n) => cambiarCuarto({ alto: n })} />
        {cuarto.isla && <Medida etiqueta="Pasillo hasta la isla" valor={cuarto.pasilloIsla} min={700} max={3000} cambiar={(n) => cambiarCuarto({ pasilloIsla: n })} />}
        <div>
          <span className={SUBTITULO}>Zoclo de la pared (rodapié)</span>
          <label className="mb-1.5 flex items-center gap-2 text-[13px] text-[#C9D2E0]">
            <input type="checkbox" checked={!!cuarto.zoclo} onChange={(e) => cambiarCuarto({ zoclo: e.target.checked ? { alto: 80, grueso: 12, solucion: "separar" } : undefined })} className="h-4 w-4 accent-[#FF6A1A]" />
            Las paredes tienen zoclo en el piso
          </label>
          {cuarto.zoclo && (
            <div className="space-y-1.5 rounded-[10px] border border-[#1F2937] bg-[#121923] p-2">
              <div className="grid grid-cols-2 gap-1.5">
                <Num etiqueta="Alto" valor={cuarto.zoclo.alto} min={10} max={300} cambiar={(n) => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, alto: n } })} />
                <Num etiqueta="Grueso" valor={cuarto.zoclo.grueso} min={1} max={60} cambiar={(n) => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, grueso: n } })} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Chip activo={cuarto.zoclo.solucion === "separar"} onClick={() => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, solucion: "separar" } })}>Separar de la pared</Chip>
                <Chip activo={cuarto.zoclo.solucion === "muesca"} onClick={() => cambiarCuarto({ zoclo: { ...cuarto.zoclo!, solucion: "muesca" } })}>Muesca en costados</Chip>
              </div>
              <p className="text-[11px] leading-snug text-[#8A97AB]">
                {cuarto.zoclo.solucion === "separar"
                  ? "Los muebles de piso quedan separados de la pared lo que mide el zoclo de grueso; la cubierta llega hasta la pared y tapa el hueco."
                  : "Los costados de los muebles de piso llevan una muesca atrás, abajo (3 mm más grande que el zoclo), y quedan pegados a la pared."}
              </p>
            </div>
          )}
        </div>
        <div>
          <button type="button" onClick={() => setVerReales((v) => !v)} aria-expanded={verReales} className="flex w-full items-center justify-between text-left">
            <span className={SUBTITULO}>Medidas reales (paredes chuecas)</span>
            <span className="text-[12px] text-[#8A97AB]">{verReales ? "▲" : "▼"}</span>
          </button>
          {verReales && (
            <div className="space-y-2">
              <p className="text-[11px] leading-snug text-[#8A97AB]">
                Mide cada pared en tres alturas y anota cuánto se sale de plomo. Se diseña con la medida más chica y te dice qué rellenos poner. Deja en 0 lo que no midas.
              </p>
              {(["A", "izq", "der"] as ParedReal[]).filter((p) => paredes.includes(p)).map((p) => {
                const r = cuarto.reales?.[p] || {}
                const v = variacionPared(r)
                return (
                  <div key={p} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2">
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <span className="text-[12px] font-bold text-white">{NOMBRE_PARED[p]}</span>
                      {v > 0 && <span className={`text-[11px] ${v >= 5 ? "text-[#F5A524]" : "text-[#8A97AB]"}`}>varía {v} mm</span>}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <Num etiqueta="Abajo" valor={r.abajo || 0} min={0} max={12000} cambiar={(n) => cambiarReal(p, "abajo", n)} />
                      <Num etiqueta="A 90 cm" valor={r.medio || 0} min={0} max={12000} cambiar={(n) => cambiarReal(p, "medio", n)} />
                      <Num etiqueta="A 2 m" valor={r.arriba || 0} min={0} max={12000} cambiar={(n) => cambiarReal(p, "arriba", n)} />
                      <Num etiqueta="Desplome" valor={r.desplome || 0} min={-100} max={100} cambiar={(n) => cambiarReal(p, "desplome", n)} />
                      <Num etiqueta="Desnivel piso" valor={r.desnivel || 0} min={-100} max={100} cambiar={(n) => cambiarReal(p, "desnivel", n)} />
                      <Num etiqueta="Techo" valor={r.techo || 0} min={0} max={4000} cambiar={(n) => cambiarReal(p, "techo", n)} />
                    </div>
                  </div>
                )
              })}
              <p className="text-[11px] leading-snug text-[#8A97AB]">
                {paredes.length > 1 ? "Ancho: la del fondo de muro a muro; las de los lados, de la esquina al final. " : "Ancho: de muro a muro. "}
                Desplome: cuántos mm se viene la pared hacia ti de abajo a arriba (negativo si se va hacia atrás). Desnivel: diferencia del piso de un extremo al otro. Techo: su punto más bajo en esa pared.
              </p>
            </div>
          )}
        </div>
        <div>
          <span className={SUBTITULO}>Ventanas y puertas</span>
          <div className="space-y-2">
            {cuarto.aberturas.map((a) => (
              <div key={a.id} className="rounded-[10px] border border-[#1F2937] bg-[#121923] p-2">
                <div className="mb-1.5 flex items-center gap-1.5">
                  <span className="text-[12px] font-bold text-white">{a.tipo === "ventana" ? "Ventana" : "Puerta"}</span>
                  <select value={a.pared} onChange={(e) => editarAbertura(a.id, { pared: e.target.value as Abertura["pared"] })} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1 py-0.5 text-[12px] text-white" aria-label="Pared de la abertura">
                    {(["A", "izq", "der"] as const).filter((p) => paredes.includes(p) || p === a.pared).map((p) => (
                      <option key={p} value={p}>{CORTO_PARED[p]}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => cambiarCuarto({ aberturas: cuarto.aberturas.filter((x) => x.id !== a.id) })} className="ml-auto rounded-[6px] px-1.5 py-0.5 text-[12px] text-[#FF8A80] hover:bg-[#1C2431]" aria-label={`Quitar ${a.tipo}`}>Quitar</button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Num etiqueta={a.pared === "A" ? "Desde la izquierda" : "Desde el fondo"} valor={a.desde} min={0} max={12000} cambiar={(n) => editarAbertura(a.id, { desde: n })} />
                  <Num etiqueta="Ancho" valor={a.ancho} min={200} max={6000} cambiar={(n) => editarAbertura(a.id, { ancho: n })} />
                  <Num etiqueta="Alto" valor={a.alto} min={200} max={3000} cambiar={(n) => editarAbertura(a.id, { alto: n })} />
                  {a.tipo === "ventana" && <Num etiqueta="Sobre el piso" valor={a.sobrePiso} min={0} max={3000} cambiar={(n) => editarAbertura(a.id, { sobrePiso: n })} />}
                </div>
              </div>
            ))}
            <div className="flex gap-1.5">
              <button type="button" onClick={() => agregarAbertura("ventana")} className="flex-1 rounded-[8px] border border-dashed border-[#2A3546] px-2 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">+ Ventana</button>
              <button type="button" onClick={() => agregarAbertura("puerta")} className="flex-1 rounded-[8px] border border-dashed border-[#2A3546] px-2 py-1.5 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">+ Puerta</button>
            </div>
          </div>
        </div>
      </section>
      </HojaPestana>

      <HojaPestana id="material" activa={pestana}>
      <section className="space-y-3" aria-label="Todo el proyecto">
        <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#C9D2E0] max-lg:hidden">Todo el proyecto</h2>
        <TarjetasMaterial {...{ m, material, grosor, grosoresMat, cambiarDoc, locale, precio, precios, calculando, gruesoCanto }} materialFrentes={doc.materialFrentes} conCambios={doc.items.some((it) => it.material || Object.values(it.piezas || {}).some((x) => x.material))} aviso={avisosGrosor.find((x) => x.startsWith("Frentes:"))} separacion={separacion} sinCubierta={sinCubierta} />
        {(conCanto || conVeta) && (
          <div className="space-y-1 rounded-[8px] border border-[#2A3546] p-2 text-[11.5px] leading-snug text-[#8A97AB]" data-testid="corte-cuarto">
            <span className={SUBTITULO}>Al cortar</span>
            {conCanto && <p className="m-0">{gruesoCanto > 0 ? `Canto: las piezas se cortan ${gruesoCanto} mm más chicas en cada orilla con canto (regla de tu taller).` : "Canto: los archivos van a medida final. Si usas canto de 1 o 2 mm, pon «Descontar el grueso del canto» en Un mueble → Reglas de mi taller."}</p>}
            {conVeta && <p className="m-0">Veta: las piezas no se giran, y las puertas y cajones vecinos se cortan juntos para que el dibujo siga de uno a otro (si no cuesta otra hoja).</p>}
          </div>
        )}
        {!materialDe(material).canto && <p className="text-[11px] leading-snug text-[#8A97AB]">{materialDe(material).nombre}: sin canto de PVC. Las orillas se lijan y se pintan o barnizan.</p>}
        <div>
          <span className={SUBTITULO}>Para abrir</span>
          <div className="flex flex-wrap gap-1.5">
            {TIRADORES.map((x) => (
              <Chip key={x.id} activo={tirador === x.id} onClick={() => cambiarDoc(() => ({ tirador: x.id }))} title={x.nota}>
                {x.nombre}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <span className={SUBTITULO}>Diseño de puertas</span>
          <div className="flex flex-wrap gap-1.5">
            {DISENOS_FRENTE.map((x) => (
              <Chip key={x.id} activo={disenoFrente === x.id} onClick={() => cambiarDoc(() => ({ disenoFrente: x.id }))} title={x.nota}>
                {x.nombre}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <span className={SUBTITULO}>Herrajes y barrenos de las uniones</span>
          <BibliotecaHerrajes valor={herrajeProyecto} lista={herrajesLista} cambiar={(h) => cambiarDoc(() => ({ herraje: h }))} />
          <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">Los barrenos salen en el 3D y en el archivo; el herraje va en la lista de compra y en el precio. Cada mueble puede llevar otro.</p>
        </div>
        <ReglasCuarto delTaller={reglasTaller} delProyecto={doc.reglas} cambiar={(reglas) => cambiarDoc(() => ({ reglas }))} />
        <label className="flex items-center gap-2 text-[13px] text-[#C9D2E0]">
          <input type="checkbox" checked={cubierta} onChange={(e) => cambiarDoc(() => ({ cubierta: e.target.checked }))} className="h-4 w-4 accent-[#FF6A1A]" />
          Cubierta de madera sobre los bajos
        </label>
        <Medida etiqueta="Altura de los altos (desde el piso)" valor={alturaAltos} min={900} max={2200} cambiar={(n) => cambiarDoc(() => ({ alturaAltos: n }))} />
      </section>
      </HojaPestana>
      <HojaPestana id="costo" activa={pestana}>
        <section className="space-y-3" aria-label="Costo" data-testid="costo-cuarto">
          {nMuebles > 0 && (
            <QueFalta
              renglones={precio.renglones}
              material={precio.total}
              poner={ponerPrecio}
              base={baseCobro}
              cubiertas={tablerosDeCubierta(m.piezas)}
              problemas={[
                ...(m.errores.length ? [{ nombre: m.errores.length === 1 ? "1 aviso por corregir" : `${m.errores.length} avisos por corregir`, detalle: m.errores[0], ir: () => irA("[data-testid=avisos-proyecto]") }] : []),
                ...(precio.noCaben.length ? [{ nombre: precio.noCaben.length === 1 ? "1 pieza no cabe en su hoja" : `${precio.noCaben.length} piezas no caben en su hoja`, detalle: "Cambia la medida de la hoja o divide la pieza", ir: () => irA("[data-testid=no-caben-tablero]") }] : []),
              ]}
              bien={[
                ...(m.errores.length ? [] : [{ nombre: "Medidas y piezas", detalle: `${nMuebles} ${nMuebles === 1 ? "mueble" : "muebles"}, ${m.piezas.length} piezas` }]),
                ...(precio.noCaben.length ? [] : [{ nombre: "Todo cabe en las hojas", detalle: `${precio.hojas} ${precio.hojas === 1 ? "hoja" : "hojas"}` }]),
              ]}
              revisar={() => {
                setVerPrecios(true)
                irA("[data-testid=hojas-por-tablero]")
              }}
            />
          )}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]">Material: tableros, canto y herrajes, aprox.</p>
            <p className={`text-[26px] font-black leading-tight text-white ${calculando ? "opacity-60" : ""}`} data-testid="cuarto-material" aria-busy={calculando}>{pesos(precio.total)}{precio.faltan > 0 ? "+" : ""}</p>
          </div>
          <dl className="space-y-1.5 text-[13px] text-[#C9D2E0]">
            <div className="flex justify-between gap-2"><dt data-testid="cuarto-hojas">Tableros ({precio.hojas} {precio.hojas === 1 ? "hoja" : "hojas"})</dt><dd className="font-semibold text-white">{pesos(precio.tableros)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Herrajes y accesorios</dt><dd className="font-semibold text-white">{pesos(precio.herrajes)}</dd></div>
            {m.cantoMetros > 0 && <div className="flex justify-between gap-2"><dt>Canto de PVC ({Math.round(precio.renglones.reduce((t, r) => (r.unidad === "m" ? t + r.cantidad : t), 0) * 10) / 10 || m.cantoMetros} m, con 10% extra)</dt><dd className="font-semibold text-white">{precio.canto ? pesos(precio.canto) : "sin precio"}</dd></div>}
            <div className="flex justify-between gap-2"><dt>Muebles</dt><dd className="font-semibold text-white">{nMuebles}</dd></div>
            <div className="flex justify-between gap-2"><dt>Piezas</dt><dd className="font-semibold text-white">{m.piezas.length}</dd></div>
          </dl>
          <HojasPorTablero precio={precio} precios={precios} calculando={calculando} poner={ponerPrecio} />
          {precio.renglones.length > 0 && (
            <>
              {/* los tableros ya están arriba, cada uno con su hoja y su precio: aquí quedan el canto y los herrajes */}
              {otros.length > 0 && <button type="button" aria-expanded={verPrecios} onClick={() => setVerPrecios((v) => !v)} data-testid="cuarto-ver-precios" className="min-h-[44px] w-full rounded-[10px] border border-[#2A3546] px-3 text-[13px] font-semibold text-white">{verPrecios ? "Ocultar precios de canto y herrajes ▴" : "Precios de canto y herrajes ▾"}</button>}
              {verPrecios && <ListaPrecios renglones={otros} poner={ponerPrecio} />}
              <button type="button" onClick={() => abrirPreciosCuarto(m, locale)} data-testid="cuarto-costo-materiales" className="min-h-[44px] w-full rounded-[10px] border border-[#2A3546] px-3 text-[13px] font-semibold text-white hover:border-[#FF6A1A]">Mis materiales: tableros, hojas y canto</button>
            </>
          )}
          <PrecioCliente material={precio.total} faltan={precio.faltan} base={baseCobro} hayMadera={escena.cubiertas.length > 0} cotizar={{ locale, nombre: nombreProyecto, detalle: `${nMuebles} ${nMuebles === 1 ? "mueble" : "muebles"}, ${m.piezas.length} piezas.`, pendiente: !nMuebles ? "Agrega un mueble para cotizar." : m.errores.length ? "Corrige los avisos del proyecto antes de cotizar." : undefined, alFaltar: irAPrecioFaltante, alQuedar: alCotizar }} />
          <button type="button" onClick={alDescargar} disabled={!nMuebles} className="min-h-[44px] w-full rounded-[10px] bg-[#FF6A1A] px-3 max-sm:hidden text-[13px] font-bold text-black disabled:opacity-40">Piezas y descarga →</button>
        </section>
      </HojaPestana>
      {(escena.avisos.length > 0 || m.errores.length > 0 || avisosGrosor.length > 0) && (
        <section className="mt-4 space-y-1.5 border-t border-[#1F2937] pt-3" aria-label="Avisos" data-testid="avisos-proyecto">
          {[...m.errores, ...avisosGrosor, ...escena.avisos].map((a, i) => (
            <p key={i} className="rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]">{a}</p>
          ))}
        </section>
      )}
      </div>
    </aside>
  )
}

/** Repisas con la altura que se quiera (mm desde el piso del mueble): sin esto se reparten parejo. */
function RepisasAMano({ alto, zs, reparto, cambiar }: { alto: number; zs?: number[]; reparto: number[]; cambiar: (zs: number[] | null) => void }) {
  if (!zs)
    return (
      <button type="button" data-testid="repisas-a-mano" onClick={() => cambiar(reparto.length ? reparto : [Math.round(alto / 2)])} className="self-start rounded-md border border-[#2B3A55] px-2 py-1 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
        Poner cada repisa a la altura que quiera
      </button>
    )
  const poner = (i: number, v: number) => cambiar(zs.map((z, k) => (k === i ? Math.max(0, Math.min(alto, Math.round(v) || 0)) : z)).sort((a, b) => a - b))
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-[#2B3A55] p-2" data-testid="lista-repisas">
      <p className="text-[11px] leading-snug text-[#8A97AB]">Altura de cada repisa, en mm desde el piso del mueble. Si una no cabe o queda pegada a otra, al armar el mueble se mueve o se quita y sale un aviso.</p>
      {zs.map((z, i) => (
        <div key={i} className="flex items-center gap-2 text-[12px] text-[#C9D2E0]">
          <span className="w-16">Repisa {i + 1}</span>
          <input key={`${i}-${z}`} type="number" min={0} max={alto} step={10} defaultValue={z} aria-label={`Altura de la repisa ${i + 1} en mm`} onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== z && poner(i, Number(e.target.value))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-20 rounded bg-[#0F1829] px-2 py-1 text-right text-white" />
          <span>mm</span>
          <button type="button" aria-label={`Quitar la repisa ${i + 1}`} onClick={() => cambiar(zs.filter((_, k) => k !== i))} className="ml-auto text-[#FF6A1A]">
            Quitar
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        {zs.length < 8 && (
          <button type="button" onClick={() => cambiar([...zs, Math.round(alto / 2)].sort((a, b) => a - b))} className="rounded-md border border-[#2B3A55] px-2 py-1 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
            + Agregar repisa
          </button>
        )}
        <button type="button" onClick={() => cambiar(null)} className="rounded-md px-2 py-1 text-[11px] text-[#8A97AB] underline">
          Repartirlas parejo
        </button>
      </div>
    </div>
  )
}

/** Divisiones verticales dentro del mueble: posición del centro de cada una, en mm desde el costado izquierdo. */
function DivisionesAMano({ ancho, xs, cambiar }: { ancho: number; xs?: number[]; cambiar: (xs: number[] | null) => void }) {
  const lista = xs ?? []
  const poner = (i: number, v: number) => cambiar(lista.map((x, k) => (k === i ? Math.max(0, Math.min(ancho, Math.round(v) || 0)) : x)).sort((a, b) => a - b))
  return (
    <div className="flex flex-col gap-1.5" data-testid="divisiones">
      {lista.length > 0 && <p className="text-[11px] leading-snug text-[#8A97AB]">Posición de cada división, en mm desde el costado izquierdo. Cada hueco lleva sus propias repisas.</p>}
      {lista.map((x, i) => (
        <div key={`${i}-${x}`} className="flex items-center gap-2 text-[12px] text-[#C9D2E0]">
          <span className="w-20">División {i + 1}</span>
          <input type="number" min={0} max={ancho} step={10} defaultValue={x} aria-label={`Posición de la división ${i + 1} en mm`} onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== x && poner(i, Number(e.target.value))} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-20 rounded bg-[#0F1829] px-2 py-1 text-right text-white" />
          <span>mm</span>
          <button type="button" aria-label={`Quitar la división ${i + 1}`} onClick={() => cambiar(lista.filter((_, k) => k !== i).length ? lista.filter((_, k) => k !== i) : null)} className="ml-auto text-[#FF6A1A]">
            Quitar
          </button>
        </div>
      ))}
      {lista.length < 5 && (
        <button type="button" data-testid="agregar-division" onClick={() => cambiar([...lista, masLibre(ancho, lista)].sort((a, b) => a - b))} className="self-start rounded-md border border-[#2B3A55] px-2 py-1 text-[11px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A]">
          + Agregar división vertical
        </button>
      )}
    </div>
  )
}

/** Centro del hueco más ancho entre costados y divisiones (para que la nueva división no caiga sobre otra). */
function masLibre(ancho: number, xs: number[]): number {
  const p = [0, ...[...xs].sort((a, b) => a - b), ancho]
  let mejor = [0, ancho]
  for (let i = 0; i < p.length - 1; i++) if (p[i + 1] - p[i] > mejor[1] - mejor[0]) mejor = [p[i], p[i + 1]]
  return Math.round((mejor[0] + mejor[1]) / 2)
}
