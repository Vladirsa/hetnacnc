"use client"

// Pestaña Material de Cuarto completo: de qué tablero va el cuerpo y de cuál los frentes, cada uno
// en su tarjeta, con las hojas que pide cada tablero y el costo. Sin escoger frentes, van como el cuerpo.
import { useEffect, useMemo, useState } from "react"

import { useMisMateriales } from "@/components/hetna/cam/muebles/useMisMateriales"
import { MATERIALES, type MuebleCompleto, esIdPropio, materialDe, materialesPropios } from "@/lib/generador/componentes"
import { esDeFrentes } from "@/lib/generador/escenaMuebles"
import { type PrecioCuarto, precioUnSoloMaterial } from "@/lib/muebles/precioCuarto"

import { Chip, SUBTITULO } from "./controles"
import { grosorPara } from "./docEstudio"
import { MisTablerosCuarto } from "./MisTablerosCuarto"
import type { CambiarDoc } from "./panelesTipos"

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`
const hojasTxt = (n: number) => `${n} ${n === 1 ? "hoja" : "hojas"}`

// tipos de tablero para el cuerpo (la melamina escoge además su color)
const TIPOS_TABLERO: { id: string; nombre: string; nota: string; es: (m: string) => boolean }[] = [
  { id: "melamina-blanca", nombre: "Melamina", nota: "Con canto de PVC; muchos colores", es: (m) => m.startsWith("melamina") },
  { id: "mdf-brillo", nombre: "MDF alto brillo", nota: "Blanco brillante, con canto", es: (m) => m === "mdf-brillo" },
  { id: "mdf", nombre: "MDF para pintar", nota: "Crudo: se pinta o laquea", es: (m) => m === "mdf" },
  { id: "triplay-pino", nombre: "Triplay", nota: "De pino: barniz o pintura", es: (m) => m.startsWith("triplay") },
  { id: "encino", nombre: "Madera de encino", nota: "Maciza: el taller la cotiza aparte", es: (m) => m === "encino" },
]
// frentes sin canto: van con su nombre, no como un color más
const FRENTES_SIN_CANTO = [
  { id: "mdf", nombre: "MDF para pintar" },
  { id: "triplay-pino", nombre: "Triplay" },
  { id: "encino", nombre: "Madera de encino" },
]

function Tarjeta({ id, titulo, nota, color, material, abierta, abrir, children }: { id: string; titulo: string; nota: string; color: string; material: string; abierta: boolean; abrir: () => void; children: React.ReactNode }) {
  return (
    <div className={`rounded-[12px] border ${abierta ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} data-testid={`tarjeta-${id}`}>
      <button type="button" onClick={abrir} aria-expanded={abierta} aria-controls={`material-${id}`} className="flex min-h-[64px] w-full items-center gap-3 p-2.5 text-left">
        <span className="h-10 w-10 shrink-0 rounded-[8px] border border-[#2A3546]" style={{ background: color }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <b className="text-[14px] text-white">{titulo}</b>
            <span className="shrink-0 text-[12px] font-semibold text-[#FF8A3D]" aria-hidden>{abierta ? "Cerrar ▴" : "Cambiar ▾"}</span>
          </span>
          <span className="block text-[12px] leading-snug text-[#C9D2E0]" data-testid={`material-de-${id}`}>{material}</span>
          <span className="block text-[11px] leading-snug text-[#8A97AB]">{nota}</span>
        </span>
      </button>
      <div id={`material-${id}`} hidden={!abierta} className="space-y-3 border-t border-[#1F2937] p-2.5">{children}</div>
    </div>
  )
}

export function TarjetasMaterial({ m, material, materialFrentes, grosor, grosoresMat, cambiarDoc, locale, precio, precios, calculando, gruesoCanto, separacion, sinCubierta, conCambios, aviso }: {
  m: MuebleCompleto
  material: string
  materialFrentes?: string
  grosor: number
  grosoresMat: number[]
  cambiarDoc: CambiarDoc
  locale: string
  precio: PrecioCuarto
  precios: Record<string, unknown>
  calculando: boolean
  gruesoCanto: number
  separacion?: number
  /** se cobra otra cubierta: la de madera no se cuenta en la comparación */
  sinCubierta?: boolean
  /** hay muebles o piezas con su propio color: la comparación con un solo material no saldría pareja */
  conCambios: boolean
  /** el material de los frentes no viene en el grosor del proyecto */
  aviso?: string
}) {
  const { propios } = useMisMateriales()
  const [abierta, setAbierta] = useState<"cuerpo" | "frentes" | null>("cuerpo")
  const cuerpo = materialDe(material)
  const deFrentes = materialDe(materialFrentes || material)
  const [nCuerpo, nFrentes] = useMemo(() => {
    const f = m.piezas.filter(esDeFrentes).length
    return [m.piezas.filter((p) => !esDeFrentes(p) && (p.rol === "estructura" || p.rol === "repisa")).length, f]
  }, [m])
  // colores con canto que vienen en el grosor del proyecto: los de la lista y los del taller
  // eslint-disable-next-line react-hooks/exhaustive-deps -- materialesPropios cambia con `propios`
  const colores = useMemo(() => [...MATERIALES, ...materialesPropios()].filter((x) => (x.canto || esIdPropio(x.id)) && x.grosores.includes(grosor)), [grosor, propios])
  const sinCanto = FRENTES_SIN_CANTO.map((x) => ({ ...x, viene: materialDe(x.id).grosores.includes(grosor) }))
  const faltan = sinCanto.filter((x) => !x.viene && x.id !== "encino")
  const ponerFrentes = (id: string) => (materialFrentes || material) !== id && cambiarDoc(() => ({ materialFrentes: id }))

  // cuánto sale en un solo material: otra vuelta al acomodo, así que sólo con el diseño quieto
  const comparable = !!materialFrentes && !conCambios && cuerpo.canto === deFrentes.canto
  const [unSolo, setUnSolo] = useState<PrecioCuarto | null>(null)
  useEffect(() => {
    setUnSolo(null)
    if (!comparable || calculando) return
    const t = setTimeout(() => setUnSolo(precioUnSoloMaterial(m, material, precios, { gruesoCanto, separacion, sinCubierta })), 60)
    return () => clearTimeout(t)
  }, [comparable, calculando, m, material, precios, gruesoCanto, separacion, sinCubierta])
  const menosHojas = unSolo ? precio.hojas - unSolo.hojas : 0

  return (
    <div className="space-y-2" data-testid="tarjetas-material">
      <Tarjeta id="cuerpo" titulo="Cuerpo" nota={`Costados, piso, techo y repisas · ${nCuerpo} piezas`} color={cuerpo.color} material={`${cuerpo.nombre} · ${grosor} mm`} abierta={abierta === "cuerpo"} abrir={() => setAbierta((a) => (a === "cuerpo" ? null : "cuerpo"))}>
        <div>
          <span className={SUBTITULO}>Tablero</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de tablero">
            {TIPOS_TABLERO.map((t) => {
              const activo = t.es(material)
              return (
                <Chip key={t.id} activo={activo} onClick={() => !activo && cambiarDoc(() => ({ material: t.id, grosor: grosorPara(t.id, grosor) }))} title={t.nota}>
                  {t.nombre}
                </Chip>
              )
            })}
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">{TIPOS_TABLERO.find((t) => t.es(material))?.nota}</p>
        </div>
        {cuerpo.canto && (
          <div>
            <span className={SUBTITULO}>Color</span>
            <div className="flex flex-wrap gap-1.5">
              {MATERIALES.filter((x) => x.canto).map((x) => (
                <button key={x.id} type="button" onClick={() => cambiarDoc(() => ({ material: x.id, grosor: grosorPara(x.id, grosor) }))} aria-pressed={material === x.id} title={x.nombre} aria-label={x.nombre} className={`h-8 w-8 rounded-full border-2 max-lg:h-11 max-lg:w-11 ${material === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
              ))}
            </div>
          </div>
        )}
        <MisTablerosCuarto m={m} material={material} grosor={grosor} cambiarDoc={cambiarDoc} locale={locale} />
        <div>
          <span className={SUBTITULO}>Grosor de la estructura</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Grosor de la estructura">
            {(grosoresMat.length ? grosoresMat : [grosor]).map((g) => (
              <Chip key={g} activo={grosor === g} onClick={() => grosor !== g && cambiarDoc(() => ({ grosor: g }))} title={`${g} mm`}>
                {g} mm
              </Chip>
            ))}
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[#8A97AB]">Los frentes van del mismo grosor. El fondo va en HDF de 3 mm.</p>
        </div>
      </Tarjeta>

      <Tarjeta id="frentes" titulo="Frentes" nota={`Puertas y frentes de cajón · ${nFrentes} ${nFrentes === 1 ? "pieza" : "piezas"}`} color={deFrentes.color} material={materialFrentes ? `${deFrentes.nombre} · ${grosor} mm` : "Igual que el cuerpo"} abierta={abierta === "frentes"} abrir={() => setAbierta((a) => (a === "frentes" ? null : "frentes"))}>
        <div>
          <span className={SUBTITULO}>Color</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Color de los frentes">
            {colores.map((x) => (
              <button key={x.id} type="button" onClick={() => ponerFrentes(x.id)} aria-pressed={deFrentes.id === x.id} title={x.nombre} aria-label={`${x.nombre} para los frentes`} className={`h-8 w-8 border-2 max-lg:h-11 max-lg:w-11 ${esIdPropio(x.id) ? "rounded-[8px]" : "rounded-full"} ${deFrentes.id === x.id ? "border-[#FF6A1A]" : "border-[#2A3546]"}`} style={{ background: x.color }} />
            ))}
          </div>
        </div>
        {sinCanto.some((x) => x.viene) && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Otros materiales para los frentes">
            {sinCanto.filter((x) => x.viene).map((x) => (
              <Chip key={x.id} activo={deFrentes.id === x.id} onClick={() => ponerFrentes(x.id)}>{x.nombre}</Chip>
            ))}
          </div>
        )}
        {faltan.length > 0 && <p className="text-[11px] leading-snug text-[#8A97AB]">{faltan.map((x) => x.nombre).join(" y ")} no {faltan.length === 1 ? "viene" : "vienen"} en {grosor} mm. {faltan.length === 1 ? "Para usarlo" : "Para usarlos"} en los frentes, cambia el grosor del cuerpo.</p>}
        {!deFrentes.canto && materialFrentes && <p className="text-[11px] leading-snug text-[#8A97AB]">Sin canto de PVC: las orillas se lijan y se pintan o barnizan.</p>}
        {materialFrentes && (
          <button type="button" onClick={() => cambiarDoc(() => ({ materialFrentes: undefined }))} className="min-h-[44px] w-full rounded-[10px] border border-[#2A3546] px-3 text-[13px] font-semibold text-white hover:border-[#FF6A1A]" data-testid="mismo-en-todo">
            Usar el mismo en todo
          </button>
        )}
      </Tarjeta>
      {aviso && <p role="alert" className="rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]" data-testid="aviso-frentes">{aviso}</p>}

      {precio.porTablero.length > 0 && (
        <div className={`space-y-1 rounded-[10px] border border-[#1F2937] p-2.5 text-[12px] text-[#C9D2E0] ${calculando ? "opacity-60" : ""}`} aria-busy={calculando} data-testid="resumen-material">
          {precio.porTablero.map((t) => (
            <div key={t.base} className="flex justify-between gap-2"><span className="min-w-0">{t.nombre}</span><b className="shrink-0 font-semibold text-white">{hojasTxt(t.hojas)}</b></div>
          ))}
          <div className="flex justify-between gap-2 border-t border-[#1F2937] pt-1 text-[14px] font-bold text-white"><span>Material, aprox.</span><span data-testid="total-material">{pesos(precio.total)}{precio.faltan ? "+" : ""}</span></div>
          {unSolo && (
            <p className="text-[11px] leading-snug text-[#8A97AB]" data-testid="un-solo-material">
              Todo en {cuerpo.nombre.toLowerCase()}: {pesos(unSolo.total)}{unSolo.faltan ? "+" : ""}{menosHojas ? ` (${hojasTxt(Math.abs(menosHojas))} ${menosHojas > 0 ? "menos" : "más"})` : " (las mismas hojas)"}
            </p>
          )}
          {precio.faltan > 0 && <p className="text-[11px] leading-snug text-[#8A97AB]">El + es porque hay cosas sin precio: están en la pestaña Costo.</p>}
        </div>
      )}
    </div>
  )
}
