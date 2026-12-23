"use client"

// Fiestas del año (2D Studio): letreros y toppers calados con texto de cada
// temporada, corona de Reyes para niños, lámpara LED con nombres, y calavera, altar de Muertos, corazón con nombres, caja para rosas y portarretrato de pareja (GeneradorArmado).
// Motores: lib/generador/fiestas.ts y lib/generador/lamparaLed.ts.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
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
  type ResultadoFiesta,
  hacerCoronaReyes,
  hacerLetreroFiesta,
  temporadasEnOrden,
} from "@/lib/generador/fiestas"
import { FUENTES } from "@/lib/generador/fuentes"
import { MAX_REGLAS, REGLA_INICIO, hacerReglas } from "@/lib/generador/regla"
import { MOTIVOS_PICADO, ORILLAS_PICADO, PICADO_INICIO, type MotivoPicado, type OrillaPicado, hacerPapelPicado } from "@/lib/generador/papelPicado"
import { ADORNOS_SEPARADOR, FORMAS_SEPARADOR, MAX_SEPARADORES, SEPARADOR_INICIO, type AdornoSeparador, type FormaSeparador, hacerSeparadores } from "@/lib/generador/separador"
import { FORMAS_LAMPARA, LAMPARA_INICIO, SEPARADORES_LAMPARA, type FormaLampara, type SeparadorLampara, hacerLampara } from "@/lib/generador/lamparaLed"

import { avisoMinimos, avisosDeMaterial } from "@/lib/generador/ajusteMaquina"
import type { Fuente } from "@/lib/generador/letreros"
import type { ProcesoCorte } from "@/lib/generador/procesoCorte"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { SelectorModos, type Modo } from "./SelectorModos"
import { useFuente } from "./useFuente"

const GeneradorArmado = dynamic(() => import("./GeneradorArmado").then((x) => x.GeneradorArmado))

type ModoArmado = "calavera" | "altar" | "corazon-nombres" | "caja-rosas" | "portarretrato-pareja"
export type ModoFiestas = ModoArmado | ModoFiestaSimple
type ModoFiestaSimple = "letrero" | "corona" | "lampara" | "separador" | "picado" | "regla"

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
  {
    id: "lampara",
    slug: "lampara-led",
    nombre: "Lámpara LED",
    nota: "Dos nombres en acrílico que se ilumina",
    icono: (
      <>
        <path d="M20 28c-8-5-12-9-12-14a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5-4 9-12 14z" />
        <path d="M10 34h20" />
      </>
    ),
  },
  {
    id: "corazon-nombres",
    slug: "corazon-nombres",
    nombre: "Corazón con nombres",
    nota: "Partido en dos, de pie o cruzado",
    icono: <path d="M20 34C10 27 5 21 5 14a7.5 7.5 0 0 1 15-1 7.5 7.5 0 0 1 15 1c0 7-5 13-15 20zM20 13v6l4 3-4 3v9" />,
  },
  {
    id: "caja-rosas",
    slug: "caja-rosas",
    nombre: "Caja para rosas",
    nota: "O chocolates: con charola y tapa de corazón",
    icono: <path d="M6 15h28v19H6zM4 8h32v7H4zM20 30c-4-2.5-6-4.5-6-7a3 3 0 0 1 6 0 3 3 0 0 1 6 0c0 2.5-2 4.5-6 7z" />,
  },
  {
    id: "portarretrato-pareja",
    slug: "portarretrato-pareja",
    nombre: "Portarretrato de pareja",
    nota: "Con ventana de corazón, nombres y fecha",
    icono: <path d="M8 4h24v28H8zM5 36h30M20 25c-5-3.5-8-6-8-10a4 4 0 0 1 8 0 4 4 0 0 1 8 0c0 4-3 6.5-8 10z" />,
  },
  {
    id: "separador",
    slug: "separador-libro",
    nombre: "Separador de libro",
    nota: "Uno por alumno, con su nombre",
    icono: <path d="M14 6h12v28l-6-5-6 5z" />,
  },
  {
    id: "picado",
    slug: "papel-picado",
    nombre: "Papel picado",
    nota: "Día de Muertos, Fiestas Patrias…",
    icono: (
      <>
        <path d="M6 8h28v20l-3.5 4-3.5-4-3.5 4-3.5-4-3.5 4-3.5-4-3.5 4L6 28z" />
        <circle cx="14" cy="18" r="3" />
        <circle cx="26" cy="18" r="3" />
      </>
    ),
  },
  {
    id: "calavera",
    slug: "calavera-catrina",
    nombre: "Calavera o catrina",
    nota: "De pie con base o cruzada",
    icono: (
      <>
        <path d="M20 5c8 0 13 5 13 12 0 5-2 7-5 9v8H12v-8c-3-2-5-4-5-9C7 10 12 5 20 5z" />
        <circle cx="15" cy="18" r="3" />
        <circle cx="25" cy="18" r="3" />
        <path d="M17 29v5M23 29v5" />
      </>
    ),
  },
  {
    id: "altar",
    slug: "altar-muertos",
    nombre: "Altar de Muertos",
    nota: "En miniatura, de 2, 3 o 7 niveles",
    icono: <path d="M4 34h32v-8h-6v-8h-6v-8h-8v8h-6v8H4zM20 10V5" />,
  },
  {
    id: "regla",
    slug: "regla-nombre",
    nombre: "Regla con nombre",
    nota: "Regreso a clases: una por alumno",
    icono: (
      <>
        <path d="M4 14h32v12H4z" />
        <path d="M9 14v5M14 14v3M19 14v5M24 14v3M29 14v5" />
      </>
    ),
  },
]

const C = CORONA_INICIO, L = LETRERO_FIESTA_INICIO, LA = LAMPARA_INICIO, SE = SEPARADOR_INICIO, PI = PICADO_INICIO, RE = REGLA_INICIO
const campo = "rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const LETRAS = FUENTES.filter((f) => f.grupo !== "Esténcil")
const num = (t: string, d: number) => {
  const v = numero(t)
  return Number.isFinite(v) && t.trim() !== "" ? v : d
}

const ARMADOS: ModoFiestas[] = ["calavera", "altar", "corazon-nombres", "caja-rosas", "portarretrato-pareja"]
const esArmado = (m: ModoFiestas): m is ModoArmado => ARMADOS.includes(m)

export function GeneradorFiestas({ modoInicial = "letrero" }: { modoInicial?: ModoFiestas }) {
  const [modo, setModo] = useState<ModoFiestas>(modoInicial)
  const cabecera = <SelectorModos titulo="Fiestas" modos={MODOS} modo={modo} cambiar={setModo} />
  if (esArmado(modo)) return <GeneradorArmado key={modo} que={modo} cabecera={cabecera} />
  return <FiestaSimple modo={modo} cabecera={cabecera} />
}

/** `o`: lo que se escribió en el panel, tal cual (ver `clave`). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function hacerFiesta(fuente: Fuente, o: any): ResultadoFiesta {
  if (o.modo === "regla")
    return hacerReglas(fuente, { ...RE, nombres: String(o.nombresR).split("\n"), largo: num(o.largoR, RE.largo), ancho: num(o.anchoR, RE.ancho), barreno: o.barrenoR })
  if (o.modo === "picado")
    return hacerPapelPicado(fuente, { ...PI, texto: o.textoP, motivo: o.motivo, orilla: o.orilla, ancho: num(o.anchoP, PI.ancho), alto: num(o.altoP, PI.alto), figura: num(o.figura, PI.figura), puente: Math.min(8, Math.max(o.minimo, num(o.puenteP, PI.puente))) })
  if (o.modo === "separador")
    return hacerSeparadores(fuente, { ...SE, nombres: String(o.nombresSep).split("\n"), frase: o.frase, forma: o.formaS, adorno: o.adornoS, ancho: num(o.anchoS, SE.ancho), largo: num(o.largoS, SE.largo), barreno: num(o.barreno, SE.barreno) })
  if (o.modo === "lampara")
    return hacerLampara(fuente, { ...LA, forma: o.formaL, nombre1: o.nombre1, nombre2: o.nombre2, separador: o.separador, fecha: o.fecha, ancho: num(o.anchoL, LA.ancho), alto: num(o.altoL, LA.alto), largoRanura: num(o.largoRanura, LA.largoRanura), fondoRanura: num(o.fondoRanura, LA.fondoRanura), espejo: o.espejo })
  if (o.modo === "corona")
    return hacerCoronaReyes(fuente, { ...C, cabeza: num(o.cabeza, C.cabeza / 10) * 10, alto: num(o.alto, C.alto), puntas: num(o.puntas, C.puntas), forma: o.forma, nombre: o.nombre, hoja: num(o.hoja, C.hoja / 10) * 10 })
  return hacerLetreroFiesta(fuente, { ...L, texto: o.texto, adorno: o.adorno, ancho: num(o.ancho, L.ancho), palitos: num(o.palitos, L.palitos), largoPalito: num(o.largo, L.largoPalito), puente: Math.min(8, Math.max(L.puente, o.minimo)) })
}

function FiestaSimple({ modo, cabecera }: { modo: ModoFiestaSimple; cabecera: React.ReactNode }) {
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
  // lámpara
  const [formaL, setFormaL] = useState<FormaLampara>(LA.forma)
  const [nombre1, setNombre1] = useState(LA.nombre1)
  const [nombre2, setNombre2] = useState(LA.nombre2)
  const [separador, setSeparador] = useState<SeparadorLampara>(LA.separador)
  const [fecha, setFecha] = useState(LA.fecha)
  const [anchoL, setAnchoL] = useState(String(LA.ancho))
  const [altoL, setAltoL] = useState(String(LA.alto))
  const [largoRanura, setLargoRanura] = useState(String(LA.largoRanura))
  const [fondoRanura, setFondoRanura] = useState(String(LA.fondoRanura))
  const [espejo, setEspejo] = useState(false)
  // separador
  const [nombresSep, setNombresSep] = useState(SE.nombres.join("\n"))
  const [frase, setFrase] = useState(SE.frase)
  const [formaS, setFormaS] = useState<FormaSeparador>(SE.forma)
  const [adornoS, setAdornoS] = useState<AdornoSeparador>(SE.adorno)
  const [anchoS, setAnchoS] = useState(String(SE.ancho))
  const [largoS, setLargoS] = useState(String(SE.largo))
  const [barreno, setBarreno] = useState(String(SE.barreno))
  // papel picado
  const [textoP, setTextoP] = useState(PI.texto)
  const [motivo, setMotivo] = useState<MotivoPicado>(PI.motivo)
  const [orilla, setOrilla] = useState<OrillaPicado>(PI.orilla)
  const [anchoP, setAnchoP] = useState(String(PI.ancho))
  const [altoP, setAltoP] = useState(String(PI.alto))
  const [figura, setFigura] = useState(String(PI.figura))
  const [puenteP, setPuenteP] = useState(String(PI.puente))
  // regla
  const [nombresR, setNombresR] = useState(RE.nombres.join("\n"))
  const [largoR, setLargoR] = useState(String(RE.largo))
  const [anchoR, setAnchoR] = useState(String(RE.ancho))
  const [barrenoR, setBarrenoR] = useState(RE.barreno)
  const [letra, setLetra] = useState("pacifico")
  const t = useT()
  const { fuente, error } = useFuente(letra)
  // la corona va en cartulina y la lámpara en acrílico: ahí no se elige máquina
  const conMaquina = modo !== "corona" && modo !== "lampara"
  const maquina = useMaquina(conMaquina ? modo : "letrero")
  const proceso: ProcesoCorte = conMaquina ? maquina.proceso : "co2"
  const minimo = conMaquina ? maquina.reglas.minimoMm(maquina.espesor) : 0

  const elegirTemporada = (id: string) => {
    const t = temporadas.find((x) => x.id === id)
    if (!t) return
    setTemporada(id)
    setTexto(t.texto)
    setAdorno(t.adorno)
  }

  // se difiere un texto (no un objeto nuevo en cada render): el cálculo corre sólo cuando algo cambió
  const clave = useDeferredValue(JSON.stringify({ modo, texto, adorno, ancho, palitos, largo, cabeza, alto, puntas, forma, nombre, hoja, formaL, nombre1, nombre2, separador, fecha, anchoL, altoL, largoRanura, fondoRanura, espejo, nombresSep, frase, formaS, adornoS, anchoS, largoS, barreno, textoP, motivo, orilla, anchoP, altoP, figura, puenteP, nombresR, largoR, anchoR, barrenoR, proceso, minimo }))
  const r = useMemo(() => {
    if (!fuente) return null
    const o = JSON.parse(clave)
    const res = hacerFiesta(fuente, o)
    if (res.errores.length || o.modo === "corona" || o.modo === "lampara") return res
    return { ...res, avisos: [...avisosDeMaterial(res.avisos, o.proceso), ...(o.modo === "letrero" || o.modo === "picado" ? avisoMinimos(res.piezas.map((p) => p.corte), o.minimo, o.proceso) : [])] }
  }, [fuente, clave])
  const listo = !!r && !r.errores.length && r.piezas.length > 0

  const panel =
    modo === "regla" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo={`Nombres (uno por renglón, hasta ${MAX_REGLAS})`} nota="Sale una regla por cada nombre, todas en el mismo archivo.">
          <textarea value={nombresR} onChange={(e) => setNombresR(e.target.value)} rows={5} maxLength={1200} aria-label={t("Nombres")} className={`${campo} w-full resize-y`} />
        </Seccion>
        <Seccion titulo="Tamaño" nota="Largo de la escala en centímetros enteros (15, 20, 30…).">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Largo de la escala" valor={largoR} cambiar={setLargoR} sufijo="cm" />
            <CampoNum etiqueta="Ancho" valor={anchoR} cambiar={setAnchoR} sufijo="mm" />
          </div>
          <Opciones opciones={[{ id: "si", nombre: "Con barreno" }, { id: "no", nombre: "Sin barreno" }]} valor={barrenoR ? "si" : "no"} cambiar={(v) => setBarrenoR(v === "si")} />
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    ) : modo === "picado" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Texto" nota="Va calado en una ventana al centro. Déjalo vacío para que sean puras figuras.">
          <input value={textoP} onChange={(e) => setTextoP(e.target.value)} maxLength={30} aria-label={t("Texto")} className={campo} />
        </Seccion>
        <Seccion titulo="Figuras">
          <Opciones opciones={MOTIVOS_PICADO} valor={motivo} cambiar={setMotivo} columnas={3} />
        </Seccion>
        <Seccion titulo="Orilla de abajo">
          <Opciones opciones={ORILLAS_PICADO} valor={orilla} cambiar={setOrilla} columnas={3} />
        </Seccion>
        <Seccion titulo="Tamaño" nota="Puente: el material mínimo entre calado y calado. En MDF de 3 mm, 2.5 mm o más.">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Ancho" valor={anchoP} cambiar={setAnchoP} />
            <CampoNum etiqueta="Alto" valor={altoP} cambiar={setAltoP} />
            <CampoNum etiqueta="Tamaño de cada figura" valor={figura} cambiar={setFigura} />
            <CampoNum etiqueta="Puente mínimo" valor={puenteP} cambiar={setPuenteP} />
          </div>
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    ) : modo === "separador" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo={`Nombres (uno por renglón, hasta ${MAX_SEPARADORES})`} nota="Sale un separador por cada nombre, todos en el mismo archivo.">
          <textarea value={nombresSep} onChange={(e) => setNombresSep(e.target.value)} rows={5} maxLength={1200} aria-label={t("Nombres")} className={`${campo} w-full resize-y`} />
        </Seccion>
        <Seccion titulo="Frase" nota="Renglón chico junto al nombre. Déjalo vacío si no la quieres.">
          <input value={frase} onChange={(e) => setFrase(e.target.value)} maxLength={30} aria-label={t("Frase")} className={campo} />
        </Seccion>
        <Seccion titulo="Forma">
          <Opciones opciones={FORMAS_SEPARADOR} valor={formaS} cambiar={setFormaS} columnas={3} />
          <Opciones opciones={ADORNOS_SEPARADOR} valor={adornoS} cambiar={setAdornoS} columnas={4} />
        </Seccion>
        <Seccion titulo="Tamaño" nota="Barreno: para el listón (0 = sin barreno).">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Ancho" valor={anchoS} cambiar={setAnchoS} />
            <CampoNum etiqueta="Largo" valor={largoS} cambiar={setLargoS} />
            <CampoNum etiqueta="Barreno" valor={barreno} cambiar={setBarreno} />
          </div>
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    ) : modo === "lampara" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Nombres" nota="Lo grabado es lo que se ilumina.">
          <input value={nombre1} onChange={(e) => setNombre1(e.target.value)} maxLength={24} aria-label={t("Primer nombre")} className={campo} />
          <Opciones opciones={SEPARADORES_LAMPARA} valor={separador} cambiar={setSeparador} columnas={3} />
          <input value={nombre2} onChange={(e) => setNombre2(e.target.value)} maxLength={24} aria-label={t("Segundo nombre")} className={campo} />
        </Seccion>
        <Seccion titulo="Fecha" nota="Renglón chico abajo. Déjalo vacío si no la quieres.">
          <input value={fecha} onChange={(e) => setFecha(e.target.value)} maxLength={24} aria-label={t("Fecha")} className={campo} />
        </Seccion>
        <Seccion titulo="Forma">
          <Opciones opciones={FORMAS_LAMPARA} valor={formaL} cambiar={setFormaL} columnas={3} />
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Ancho" valor={anchoL} cambiar={setAnchoL} />
            <CampoNum etiqueta="Alto" valor={altoL} cambiar={setAltoL} />
          </div>
        </Seccion>
        <Seccion titulo="Ranura de tu base" nota="Mide la ranura de tu base de luz: la pestaña sale de ese largo (un poco más corta, para que entre) y de ese fondo. El acrílico debe ser del grueso de la ranura.">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Largo de la ranura" valor={largoRanura} cambiar={setLargoRanura} />
            <CampoNum etiqueta="Fondo de la ranura" valor={fondoRanura} cambiar={setFondoRanura} />
          </div>
        </Seccion>
        <Seccion titulo="Grabado" nota="Al revés si vas a grabar por detrás de la placa (así se ve derecho por el frente). Tú decides.">
          <Opciones opciones={[{ id: "frente", nombre: "Por el frente" }, { id: "detras", nombre: "Por detrás (al revés)" }]} valor={espejo ? "detras" : "frente"} cambiar={(v) => setEspejo(v === "detras")} />
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    ) : modo === "letrero" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Fiesta" nota="Ordenadas por la que viene. Al elegir una se pone su texto y su adorno; cámbialos como quieras.">
          <Opciones opciones={temporadas.map((t) => ({ id: t.id, nombre: t.nombre }))} valor={temporada} cambiar={elegirTemporada} columnas={2} />
        </Seccion>
        <Seccion titulo="Texto" nota="Separa con / para dos renglones: el de arriba sale chico y el de abajo grande (Felices / Reyes).">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={40} className={campo} />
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
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={24} className={campo} />
        </Seccion>
        <Seccion titulo="Hoja" nota="El largo de tu cartulina o foami. Si la corona no cabe, sale en dos partes.">
          <CampoNum etiqueta="Largo de la hoja" valor={hoja} cambiar={setHoja} sufijo="cm" />
        </Seccion>
        <Letra letra={letra} setLetra={setLetra} error={error} />
      </div>
    )

  return (
    <Estudio2D
      titulo={modo === "regla" ? "Reglas con nombre" : modo === "picado" ? "Papel picado" : modo === "letrero" ? "Letreros y toppers" : modo === "lampara" ? "Lámpara LED con nombres" : modo === "separador" ? "Separadores de libro" : "Corona de Reyes"}
      acento="2D"
      subtitulo={modo === "regla" ? "Las marcas de milímetros y el nombre grabados, una por alumno" : modo === "picado" ? "Figuras caladas y tu texto al centro, de una sola pieza" : modo === "letrero" ? "Escribe el texto: sale calado, de una pieza, con palitos" : modo === "separador" ? "Escribe los nombres: un separador por cada uno, con el nombre grabado" : modo === "lampara" ? "Los nombres grabados en acrílico, con la pestaña a la medida de tu base" : "A la medida de la cabeza, con su nombre"}
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 18h16V8l-4 4-4-7-4 7-4-4z" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          {panel}
          {conMaquina && <SelectorMaquina m={maquina} />}
        </>
      }
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      archivo={modo === "regla" ? `reglas-${Math.round(num(largoR, RE.largo))}cm` : modo === "picado" ? `papel-picado-${motivo}-${Math.round(num(anchoP, PI.ancho))}x${Math.round(num(altoP, PI.alto))}mm` : modo === "letrero" ? `letrero-${temporada}-${Math.round(num(ancho, L.ancho))}mm` : modo === "separador" ? `separadores-${formaS}-${Math.round(num(anchoS, SE.ancho))}x${Math.round(num(largoS, SE.largo))}mm` : modo === "lampara" ? `lampara-led-${formaL}-${Math.round(num(anchoL, LA.ancho))}mm` : `corona-reyes-${Math.round(num(cabeza, C.cabeza / 10))}cm`}
      pieza={modo === "regla" ? `${r?.piezas.length || 1} regla${(r?.piezas.length || 1) === 1 ? "" : "s"} de ${Math.round(num(largoR, RE.largo))} cm con nombre` : modo === "picado" ? (textoP.trim() ? `Papel picado «${textoP.trim()}»` : "Papel picado") : modo === "letrero" ? `Letrero calado «${texto}»` : modo === "separador" ? `${r?.piezas.length || 1} separador${(r?.piezas.length || 1) === 1 ? "" : "es"} de libro con nombre` : modo === "lampara" ? `Lámpara LED «${[nombre1.trim(), nombre2.trim()].filter(Boolean).join(" y ")}»` : `Corona de Reyes de ${num(cabeza, C.cabeza / 10)} cm${nombre.trim() ? ` con el nombre ${nombre.trim()}` : ""}`}
      material={conMaquina ? maquina.material : modo === "lampara" ? "Acrílico transparente del grueso de la ranura" : "Cartulina o foami"}
      cotizar={conMaquina ? maquina.cotizar : undefined}
      precio={conMaquina ? maquina.precio : undefined}
      datos={[["Piezas", String(r?.piezas.length || 0)], ...(conMaquina ? ([["Máquina", maquina.nombre]] as [string, string][]) : [])]}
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
