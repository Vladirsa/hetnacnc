"use client"

// Fiestas del año (2D Studio): letreros y toppers calados con texto de cada
// temporada, y corona de Reyes para niños. Motor: lib/generador/fiestas.ts.
import { T } from "@/components/hetna/i18n/Idioma"
import { useDeferredValue, useEffect, useMemo, useState } from "react"

import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import {
  ADORNOS_FIESTA,
  CORONA_INICIO,
  FORMAS_CORONA,
  LETRERO_FIESTA_INICIO,
  type AdornoFiesta,
  type FormaCorona,
  hacerCoronaReyes,
  hacerLetreroFiesta,
  temporadasEnOrden,
} from "@/lib/generador/fiestas"
import { FUENTES } from "@/lib/generador/fuentes"

import { SelectorModos, type Modo } from "./SelectorModos"
import { useFuente } from "./useFuente"

export type ModoFiestas = "letrero" | "corona"

const MODOS: Modo<ModoFiestas>[] = [
  {
    id: "letrero",
    slug: "letreros-fiesta",
    nombre: "Letrero o topper",
    nota: "Año Nuevo, Reyes, San Valentín, cumpleaños…",
    icono: (
      <>
        <path d="M6 12h28M6 24h28M10 12v12M30 12v12" />
        <path d="M14 24v12M26 24v12" />
      </>
    ),
  },
  {
    id: "corona",
    slug: "corona-reyes",
    nombre: "Corona de Reyes",
    nota: "A la medida de la cabeza, con nombre",
    icono: <path d="M6 30h28V14l-7 7-7-11-7 11-7-7z" />,
  },
]

const C = CORONA_INICIO, L = LETRERO_FIESTA_INICIO
const LETRAS = FUENTES.filter((f) => f.grupo !== "Esténcil")
const num = (t: string, d: number) => {
  const v = numero(t)
  return Number.isFinite(v) && t.trim() !== "" ? v : d
}

export function GeneradorFiestas({ modoInicial = "letrero" }: { modoInicial?: ModoFiestas }) {
  const [modo, setModo] = useState<ModoFiestas>(modoInicial)
  // el orden depende de la fecha y la zona del navegador: se calcula ya en el navegador (en el
  // servidor puede ser otro día y la página no coincidiría al cargar)
  const [temporadas, setTemporadas] = useState(() => temporadasEnOrden(new Date(2000, 11, 1)))
  const [temporada, setTemporada] = useState(temporadas[0].id)
  const [texto, setTexto] = useState(temporadas[0].texto)
  const [adorno, setAdorno] = useState<AdornoFiesta>(temporadas[0].adorno)
  useEffect(() => {
    const t = temporadasEnOrden(new Date())
    setTemporadas(t)
    setTemporada(t[0].id)
    setTexto(t[0].texto)
    setAdorno(t[0].adorno)
  }, [])
  const [ancho, setAncho] = useState(String(LETRERO_FIESTA_INICIO.ancho))
  const [palitos, setPalitos] = useState(String(LETRERO_FIESTA_INICIO.palitos))
  const [largo, setLargo] = useState(String(LETRERO_FIESTA_INICIO.largoPalito))
  // corona
  const [cabeza, setCabeza] = useState(String(CORONA_INICIO.cabeza / 10))
  const [alto, setAlto] = useState(String(CORONA_INICIO.alto))
  const [puntas, setPuntas] = useState(String(CORONA_INICIO.puntas))
  const [forma, setForma] = useState<FormaCorona>(CORONA_INICIO.forma)
  const [nombre, setNombre] = useState(CORONA_INICIO.nombre)
  const [hoja, setHoja] = useState(String(CORONA_INICIO.hoja / 10))
  const [letra, setLetra] = useState("pacifico")
  const { fuente, error } = useFuente(letra)

  const elegirTemporada = (id: string) => {
    const t = temporadas.find((x) => x.id === id)
    if (!t) return
    setTemporada(id)
    setTexto(t.texto)
    setAdorno(t.adorno)
  }

  // se difiere un texto (no un objeto nuevo en cada render): el cálculo corre sólo cuando algo cambió
  const clave = useDeferredValue(JSON.stringify({ modo, texto, adorno, ancho, palitos, largo, cabeza, alto, puntas, forma, nombre, hoja }))
  const r = useMemo(() => {
    if (!fuente) return null
    const o = JSON.parse(clave)
    if (o.modo === "corona")
      return hacerCoronaReyes(fuente, { ...C, cabeza: num(o.cabeza, C.cabeza / 10) * 10, alto: num(o.alto, C.alto), puntas: num(o.puntas, C.puntas), forma: o.forma, nombre: o.nombre, hoja: num(o.hoja, C.hoja / 10) * 10 })
    return hacerLetreroFiesta(fuente, { ...L, texto: o.texto, adorno: o.adorno, ancho: num(o.ancho, L.ancho), palitos: num(o.palitos, L.palitos), largoPalito: num(o.largo, L.largoPalito) })
  }, [fuente, clave])
  const listo = !!r && !r.errores.length && r.piezas.length > 0
  const cabecera = <SelectorModos titulo="Fiestas" modos={MODOS} modo={modo} cambiar={setModo} />

  const panel =
    modo === "letrero" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Fiesta" nota="Ordenadas por la que viene. Al elegir una se pone su texto y su adorno; cámbialos como quieras.">
          <Opciones opciones={temporadas.map((t) => ({ id: t.id, nombre: t.nombre }))} valor={temporada} cambiar={elegirTemporada} columnas={2} />
        </Seccion>
        <Seccion titulo="Texto" nota="Separa con / para dos renglones: el de arriba sale chico y el de abajo grande (Felices / Reyes).">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={40} className="rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]" />
        </Seccion>
        <Seccion titulo="Adorno">
          <Opciones opciones={ADORNOS_FIESTA} valor={adorno} cambiar={setAdorno} columnas={4} />
        </Seccion>
        <Seccion titulo="Tamaño y palitos" nota="Con 0 palitos queda de letrero para colgar o pegar.">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Ancho" valor={ancho} cambiar={setAncho} />
            <CampoNum etiqueta="Palitos (0, 1 o 2)" valor={palitos} cambiar={setPalitos} sufijo="" />
            <CampoNum etiqueta="Largo del palito" valor={largo} cambiar={setLargo} />
          </div>
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Medida de la cabeza" nota="Mide el contorno con una cinta, por la frente. Niño de 3 a 6 años: unos 50 cm; de 7 a 12: unos 53 cm.">
          <CampoNum etiqueta="Contorno de la cabeza" valor={cabeza} cambiar={setCabeza} sufijo="cm" />
        </Seccion>
        <Seccion titulo="Forma">
          <Opciones opciones={FORMAS_CORONA} valor={forma} cambiar={setForma} columnas={3} />
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Alto" valor={alto} cambiar={setAlto} />
            <CampoNum etiqueta="Puntas" valor={puntas} cambiar={setPuntas} sufijo="" />
          </div>
        </Seccion>
        <Seccion titulo="Nombre" nota="Se graba en la banda. Déjalo vacío si no lo quieres.">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={24} className="rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]" />
        </Seccion>
        <Seccion titulo="Hoja" nota="El largo de tu cartulina o foami. Si la corona no cabe, sale en dos partes.">
          <CampoNum etiqueta="Largo de la hoja" valor={hoja} cambiar={setHoja} sufijo="cm" />
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    )

  return (
    <Estudio2D
      titulo={modo === "letrero" ? "Letreros y toppers" : "Corona de Reyes"}
      acento="2D"
      subtitulo={modo === "letrero" ? "Escribe el texto: sale calado, de una pieza, con palitos" : "A la medida de la cabeza, con su nombre"}
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 18h16V8l-4 4-4-7-4 7-4-4z" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          {panel}
        </>
      }
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      archivo={modo === "letrero" ? `letrero-${temporada}-${Math.round(num(ancho, L.ancho))}mm` : `corona-reyes-${Math.round(num(cabeza, C.cabeza / 10))}cm`}
      pieza={modo === "letrero" ? `Letrero calado «${texto}»` : `Corona de Reyes de ${num(cabeza, C.cabeza / 10)} cm${nombre.trim() ? ` con el nombre ${nombre.trim()}` : ""}`}
      material={modo === "letrero" ? "MDF de 3 mm o acrílico" : "Cartulina o foami"}
      datos={[["Piezas", String(r?.piezas.length || 0)]]}
      vacio={!fuente && !error ? <span className="text-[13px] text-[#8A97AB]"><T>Cargando la letra…</T></span> : undefined}
    />
  )
}

function Letra({ letra, setLetra, error }: { letra: string; setLetra: (v: string) => void; error: boolean }) {
  return (
    <Seccion titulo="Letra" nota="En los calados van mejor las cursivas (letras unidas).">
      <select value={letra} onChange={(e) => setLetra(e.target.value)} className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
        {(["Cursiva", "Molde"] as const).map((g) => (
          <optgroup key={g} label={g === "Molde" ? "De molde" : "Cursiva"}>
            {LETRAS.filter((f) => f.grupo === g).map((f) => (
              <option key={f.id} value={f.id}>
                {f.nombre}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {error && <span className="text-[12px] text-[#F6B8AE]"><T>No se pudo cargar la letra. Revisa tu conexión o elige otra.</T></span>}
    </Seccion>
  )
}
