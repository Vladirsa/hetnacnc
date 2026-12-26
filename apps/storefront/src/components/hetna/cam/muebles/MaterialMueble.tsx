"use client"

// «Material» de Un mueble: el tablero con el que se arma (los de la lista y los que dio de alta el
// taller en Mis materiales), su grosor y, si lo midieron, el grosor real. Se separó de EstudioMuebles.tsx.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { MATERIALES, esIdPropio, esMaterialQuitado, materialDe } from "@/lib/generador/componentes"
import { type EstadoMueble, GROSORES_NOMINALES, grosorDe } from "@/lib/muebles/estudio"
import { grosorEnMueble } from "@/lib/muebles/misMateriales"

import { GrosorReal } from "./GrosorReal"
import { Opcion, Titulo } from "./PiezasUi"
import { abrirMisMateriales, useMisMateriales } from "./useMisMateriales"

// los tableros de la lista con los que se arma un mueble: los que vienen en 18 mm (la madera maciza no)
const DE_LISTA = MATERIALES.filter((m) => m.grosores.includes(18) && m.id !== "encino")
const muestra = (activo: boolean) => `h-8 w-8 border-2 transition max-lg:h-10 max-lg:w-10 ${activo ? "border-[#F07A1A] shadow-[0_0_0_3px_rgba(240,122,26,.2)]" : "border-white/15 hover:border-white/45"}`

type Props = {
  estado: Pick<EstadoMueble, "material" | "grosor" | "grosorReal">
  cambiar: (parcial: Partial<EstadoMueble>, etiqueta: string) => void
  /** claves de precio de los tableros que lleva el mueble (para «En este proyecto») */
  enProyecto: string[]
  /** a dónde regresar después de entrar a la cuenta */
  volver: string
  /** lo que el mueble avisa de su tablero (las cajas de cajón van en otro) */
  aviso?: string
}

export function MaterialMueble({ estado, cambiar, enProyecto, volver, aviso }: Props) {
  const t = useT()
  const { propios } = useMisMateriales()
  const actual = materialDe(estado.material)
  const propio = esIdPropio(estado.material)
  // si corrigieron el grosor del tablero después de armar el mueble, se dice y se actualiza con un toque
  const mio = propios[estado.material]
  const debe = mio ? grosorEnMueble(mio.grosor) : null
  const otroGrosor = !!debe && (debe.grosor !== estado.grosor || debe.grosorReal !== estado.grosorReal)
  // La ventana «Mis materiales» se queda con estas dos funciones mientras está abierta, y ahí mismo se
  // dan de alta tableros: por eso preguntan al motor (siempre al día) y no a los `propios` de este dibujo.
  // De un tablero propio llega su grosor medido: entra con el nominal más cercano y ese medido.
  const usar = (material: string, grosor: number) => cambiar(esIdPropio(material) ? { material, ...grosorEnMueble(grosor) } : { material, grosor, grosorReal: undefined }, materialDe(material).nombre)
  const puedeUsar = (material: string, grosor: number) => esIdPropio(material) || (DE_LISTA.some((x) => x.id === material) && GROSORES_NOMINALES.includes(grosor))
  return (
    <section className="flex flex-col gap-2" data-testid="material-mueble">
      <Titulo>Material</Titulo>
      <div className="flex flex-wrap gap-2">
        {DE_LISTA.map((x) => (
          <button key={x.id} type="button" title={t(x.nombre)} aria-label={t(x.nombre)} aria-pressed={estado.material === x.id} onClick={() => (propio ? cambiar({ material: x.id, grosorReal: undefined }, x.nombre) : cambiar({ material: x.id }, x.nombre))} className={`rounded-full ${muestra(estado.material === x.id)}`} style={{ background: x.color }} />
        ))}
        {/* los del taller van cuadrados, para distinguirlos de los de la lista */}
        {Object.entries(propios).map(([id, x]) => (
          <button key={id} type="button" title={`${x.nombre} · ${x.grosor} mm`} aria-label={`${x.nombre}, ${x.grosor} mm, ${t("tu tablero")}`} aria-pressed={estado.material === id} onClick={() => usar(id, x.grosor)} className={`rounded-[8px] ${muestra(estado.material === id)}`} style={{ background: x.color }} data-testid="tablero-propio" />
        ))}
      </div>
      <span className="text-[12.5px] text-white/65">
        <T>{actual.nombre}</T> · {grosorDe(estado)} mm{propio && !esMaterialQuitado(actual) && <> · <T>tu tablero</T></>}
      </span>
      {aviso && <p className="m-0 text-[12px] leading-snug text-white/60" data-testid="aviso-cajas"><T>{aviso}</T></p>}
      {esMaterialQuitado(actual) && <p className="m-0 rounded-[8px] bg-[#3A1F12] px-3 py-2 text-[12.5px] leading-snug text-[#FBD3B5]"><T>Este mueble usa un tablero que ya no está en tus materiales. Escoge otro.</T></p>}
      {otroGrosor && mio && debe && (
        <p className="m-0 rounded-[8px] bg-[#3A1F12] px-3 py-2 text-[12.5px] leading-snug text-[#FBD3B5]" data-testid="grosor-desfasado">
          <T>Tu tablero ahora mide</T> {mio.grosor} mm; <T>este mueble está calculado con</T> {grosorDe(estado)} mm.{" "}
          <button type="button" onClick={() => cambiar(debe, `Grosor real ${mio.grosor}`)} className="min-h-[32px] font-semibold underline underline-offset-2">
            <T>Calcularlo con</T> {mio.grosor} mm
          </button>
        </p>
      )}
      {!propio && (
        <>
          <div className="flex gap-1.5">
            {GROSORES_NOMINALES.map((g) => (
              <Opcion key={g} activo={estado.grosor === g} onClick={() => cambiar({ grosor: g, grosorReal: undefined }, `Grosor ${g}`)}>
                {`${g} mm`}
              </Opcion>
            ))}
          </div>
          <GrosorReal nominal={estado.grosor} real={estado.grosorReal} alCambiar={(real) => cambiar({ grosorReal: real }, real === undefined ? `Grosor ${estado.grosor}` : `Grosor real ${real}`)} />
        </>
      )}
      <button
        type="button"
        onClick={() => abrirMisMateriales({ enProyecto, alUsar: usar, puedeUsar, volver })}
        className="min-h-[40px] rounded-[9px] border border-white/15 px-3 text-[12px] font-semibold text-white/85 transition hover:border-white/40 lg:min-h-[34px]"
        data-testid="abrir-materiales"
      >
        <T>Mis materiales y precios</T>
      </button>
    </section>
  )
}
