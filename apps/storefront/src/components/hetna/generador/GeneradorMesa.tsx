"use client"

// Mesa y casa (2D Studio): posavasos con nombre, cruz con nombre, laberinto,
// soporte de celular, calendario perpetuo (GeneradorCalendario), marcalugares (GeneradorMarcalugares), número de centro de mesa (GeneradorNumeroMesa) y
// número de casa, maceta de lámina y tabla de quesos (GeneradorArmado). Cada uno sirve para láser CO₂, láser de fibra, router,
// plasma (por calibre) o impresión 3D (SVG → STL). Motor: lib/generador/mesa.ts;
// reglas por proceso: lib/generador/procesoCorte.ts.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
import { useDeferredValue, useMemo, useState } from "react"

import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { FUENTES } from "@/lib/generador/fuentes"
import {
  CRUZ_INICIO,
  FORMAS_POSAVASOS,
  LABERINTO_INICIO,
  MAX_POSAVASOS,
  POSAVASOS_INICIO,
  SOPORTE_INICIO,
  type FormaPosavasos,
  hacerCruz,
  hacerLaberinto,
  hacerPosavasos,
  hacerSoporte,
} from "@/lib/generador/mesa"
import { REGLAS_PROCESO, type ProcesoCorte, ajustarAProceso } from "@/lib/generador/procesoCorte"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { SelectorModos, type Modo } from "./SelectorModos"
import { useFuente } from "./useFuente"

const GeneradorCalendario = dynamic(() => import("./GeneradorCalendario").then((x) => x.GeneradorCalendario))
const GeneradorMarcalugares = dynamic(() => import("./GeneradorMarcalugares").then((x) => x.GeneradorMarcalugares))
const GeneradorNumeroMesa = dynamic(() => import("./GeneradorNumeroMesa").then((x) => x.GeneradorNumeroMesa))
const GeneradorArmado = dynamic(() => import("./GeneradorArmado").then((x) => x.GeneradorArmado))

export type ModoMesa = "placa-casa" | "maceta-lamina" | "tabla-quesos" | "posavasos" | "marcalugar" | "servilletero" | "numero" | "cruz" | "laberinto" | "soporte" | "calendario"
type ModoSimple = Exclude<ModoMesa, "placa-casa" | "maceta-lamina" | "tabla-quesos" | "calendario" | "marcalugar" | "servilletero" | "numero">

const MODOS: Modo<ModoMesa>[] = [
  { id: "posavasos", slug: "posavasos-nombre", nombre: "Posavasos", nota: "Uno por invitado, con su nombre", icono: <><circle cx="20" cy="20" r="13" /><circle cx="20" cy="20" r="9" /></> },
  { id: "marcalugar", slug: "marcalugares", nombre: "Marcalugares", nota: "Placa de mesa, servilletero o marcacopas por invitado", icono: <path d="M7 10h26v17H7zM12 18h16M4 31h32" /> },
  { id: "servilletero", slug: "servilleteros", nombre: "Servilleteros", nota: "Con la imagen de tu temática y el nombre", icono: <path d="M20 22a7 7 0 1 0 .01 0M9 8h22v14H9zM14 15h12" /> },
  { id: "numero", slug: "numero-centro-mesa", nombre: "Número 15", nota: "Número de centro de mesa: 15, XV, 50… con nombre", icono: <path d="M8 13l5-3v18M31 10h-9v8c7-2 10 1 10 5s-5 7-11 4M5 34h30" /> },
  { id: "cruz", slug: "cruz-nombre", nombre: "Cruz con nombre", nota: "Bautizo, comunión o recuerdo, con base", icono: <path d="M17 5h6v10h10v6H23v14h-6V21H7v-6h10z" /> },
  { id: "placa-casa", slug: "numero-casa", nombre: "Número de casa", nota: "Placa con calle o apellido, por calibre", icono: <path d="M5 18L20 7l15 11M9 16v17h22V16M15 25h10" /> },
  { id: "maceta-lamina", slug: "maceta-lamina", nombre: "Maceta de lámina", nota: "Jardinera a tu medida, para doblar o soldar", icono: <path d="M7 15h26l-4 19H11zM20 15V6M20 10c3-5 8-3 8-3s0 5-8 5" /> },
  { id: "tabla-quesos", slug: "tabla-quesos", nombre: "Tabla de quesos", nota: "Con nombre, ranura y mango", icono: <path d="M17 13V6h6v7h6v21H11V13zM16 24h8" /> },
  { id: "laberinto", slug: "laberinto", nombre: "Laberinto", nota: "Distinto cada vez, con entrada y salida", icono: <path d="M6 6h28v28H6zM6 14h16M14 14v12M22 22h12M22 22v12M30 14v8" /> },
  { id: "soporte", slug: "soporte-celular", nombre: "Soporte de celular", nota: "Capas que se pegan, a tu ángulo", icono: <path d="M10 34h22M14 34L24 8l6 3-8 23" /> },
  { id: "calendario", slug: "calendario-perpetuo", nombre: "Calendario perpetuo", nota: "Sirve todos los años: cubos, ventana o fichas", icono: <path d="M6 9h28v25H6zM6 16h28M13 5v7M27 5v7M13 22h5v6h-5zM23 22h5v6h-5z" /> },
]

const campo = "rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const LETRAS = FUENTES.filter((f) => f.grupo !== "Esténcil")
const num = (t: string, d: number) => {
  const v = numero(t)
  return Number.isFinite(v) && t.trim() !== "" ? v : d
}
const TITULO: Record<ModoSimple, string> = { posavasos: "Posavasos con nombre", cruz: "Cruz con nombre", laberinto: "Laberinto", soporte: "Soporte de celular" }

export function GeneradorMesa({ modoInicial = "posavasos" }: { modoInicial?: ModoMesa }) {
  const [modo, setModo] = useState<ModoMesa>(modoInicial)
  const cabecera = <SelectorModos titulo="Mesa y casa" modos={MODOS} modo={modo} cambiar={setModo} />
  if (modo === "calendario") return <GeneradorCalendario cabecera={cabecera} />
  if (modo === "marcalugar") return <GeneradorMarcalugares key="marcalugar" cabecera={cabecera} />
  if (modo === "servilletero") return <GeneradorMarcalugares key="servilletero" cabecera={cabecera} inicial="servilletero" />
  if (modo === "numero") return <GeneradorNumeroMesa cabecera={cabecera} />
  if (modo === "placa-casa" || modo === "maceta-lamina" || modo === "tabla-quesos") return <GeneradorArmado key={modo} que={modo} cabecera={cabecera} />
  return <MesaSimple modo={modo} cabecera={cabecera} />
}

function MesaSimple({ modo, cabecera }: { modo: ModoSimple; cabecera: React.ReactNode }) {
  const t = useT()
  const maquina = useMaquina(modo)
  const { proceso: procesoOk, espesor, reglas } = maquina
  const [letra, setLetra] = useState("pacifico")
  // posavasos
  const [nombresP, setNombresP] = useState(POSAVASOS_INICIO.nombres.join("\n"))
  const [formaP, setFormaP] = useState<FormaPosavasos>(POSAVASOS_INICIO.forma)
  const [tamP, setTamP] = useState(String(POSAVASOS_INICIO.tam))
  const [bordeP, setBordeP] = useState(POSAVASOS_INICIO.borde)
  // cruz
  const [nombreC, setNombreC] = useState(CRUZ_INICIO.nombre)
  const [altoC, setAltoC] = useState(String(CRUZ_INICIO.alto))
  const [gruesoC, setGruesoC] = useState(String(CRUZ_INICIO.grueso))
  const [baseC, setBaseC] = useState(CRUZ_INICIO.base)
  // laberinto
  const [ladoL, setLadoL] = useState(String(LABERINTO_INICIO.lado))
  const [celdasL, setCeldasL] = useState(String(LABERINTO_INICIO.celdas))
  const [semillaL, setSemillaL] = useState(LABERINTO_INICIO.semilla)
  // soporte
  const [anchoS, setAnchoS] = useState(String(SOPORTE_INICIO.ancho))
  const [grosorS, setGrosorS] = useState(String(SOPORTE_INICIO.grosorTel))
  const [anguloS, setAnguloS] = useState(String(SOPORTE_INICIO.angulo))
  const [altoS, setAltoS] = useState(String(SOPORTE_INICIO.alto))

  const usaTexto = modo === "posavasos" || modo === "cruz"
  const { fuente, error } = useFuente(letra, usaTexto)

  const clave = useDeferredValue(JSON.stringify({ modo, procesoOk, espesor, nombresP, formaP, tamP, bordeP, nombreC, altoC, gruesoC, baseC, ladoL, celdasL, semillaL, anchoS, grosorS, anguloS, altoS }))
  const r = useMemo(() => {
    const o = JSON.parse(clave)
    const holgura = REGLAS_PROCESO[o.procesoOk as ProcesoCorte].holgura
    let res
    if (o.modo === "laberinto") res = hacerLaberinto({ lado: num(o.ladoL, LABERINTO_INICIO.lado), celdas: Math.round(num(o.celdasL, LABERINTO_INICIO.celdas)), semilla: o.semillaL })
    else if (o.modo === "soporte") res = hacerSoporte({ espesor: o.espesor, ancho: num(o.anchoS, SOPORTE_INICIO.ancho), grosorTel: num(o.grosorS, SOPORTE_INICIO.grosorTel), angulo: num(o.anguloS, SOPORTE_INICIO.angulo), alto: num(o.altoS, SOPORTE_INICIO.alto) })
    else if (!fuente) return null
    else if (o.modo === "cruz") res = hacerCruz(fuente, { nombre: o.nombreC, alto: num(o.altoC, CRUZ_INICIO.alto), grueso: num(o.gruesoC, CRUZ_INICIO.grueso), base: o.baseC, espesor: o.espesor, holgura })
    else res = hacerPosavasos(fuente, { nombres: String(o.nombresP).split("\n"), forma: o.formaP, tam: num(o.tamP, POSAVASOS_INICIO.tam), borde: o.bordeP })
    if (res.errores.length) return res
    const aj = ajustarAProceso(res.dibujo, res.avisos, o.procesoOk)
    return { ...res, dibujo: aj.dibujo, avisos: aj.avisos }
  }, [fuente, clave])
  const listo = !!r && !r.errores.length && r.piezas.length > 0

  const proc = (
    <SelectorMaquina m={maquina} sinGrueso={modo === "laberinto"}>
      <span className="text-[12px] text-[#8A97AB]"><T>Detalle mínimo</T>: {reglas.minimoMm(espesor).toFixed(1)} mm</span>
    </SelectorMaquina>
  )
  const Letra = (
    <Seccion titulo="Letra">
      <select value={letra} onChange={(e) => setLetra(e.target.value)} className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
        {(["Cursiva", "Molde"] as const).map((g) => (
          <optgroup key={g} label={g === "Molde" ? "De molde" : "Cursiva"}>
            {LETRAS.filter((f) => f.grupo === g).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </optgroup>
        ))}
      </select>
      {error && <span className="text-[12px] text-[#F6B8AE]"><T>No se pudo cargar la letra. Revisa tu conexión o elige otra.</T></span>}
    </Seccion>
  )

  const panel =
    modo === "posavasos" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo={`Nombres (uno por renglón, hasta ${MAX_POSAVASOS})`} nota="Un posavasos por nombre. Con / el nombre sale en dos renglones (Ana / Luis).">
          <textarea value={nombresP} onChange={(e) => setNombresP(e.target.value)} rows={5} maxLength={1200} aria-label={t("Nombres")} className={`${campo} w-full resize-y`} />
        </Seccion>
        <Seccion titulo="Forma">
          <Opciones opciones={FORMAS_POSAVASOS} valor={formaP} cambiar={setFormaP} columnas={2} />
          <CampoNum etiqueta="Tamaño" valor={tamP} cambiar={setTamP} />
          <Opciones opciones={[{ id: "si", nombre: "Con aro grabado" }, { id: "no", nombre: "Sin aro" }]} valor={bordeP ? "si" : "no"} cambiar={(v) => setBordeP(v === "si")} />
        </Seccion>
        {proc}
        {Letra}
      </div>
    ) : modo === "cruz" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Nombre" nota="Se graba a lo largo del palo. Déjalo vacío si no lo quieres.">
          <input value={nombreC} onChange={(e) => setNombreC(e.target.value)} maxLength={24} aria-label={t("Nombre")} className={campo} />
        </Seccion>
        <Seccion titulo="Tamaño">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Alto" valor={altoC} cambiar={setAltoC} />
            <CampoNum etiqueta="Ancho del palo" valor={gruesoC} cambiar={setGruesoC} />
          </div>
          <Opciones opciones={[{ id: "si", nombre: "Con base" }, { id: "no", nombre: "Sin base" }]} valor={baseC ? "si" : "no"} cambiar={(v) => setBaseC(v === "si")} />
        </Seccion>
        {proc}
        {Letra}
      </div>
    ) : modo === "laberinto" ? (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Tamaño" nota="Más celdas, pasillos más angostos: en láser de 12 a 20; en router, menos.">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Lado" valor={ladoL} cambiar={setLadoL} />
            <CampoNum etiqueta="Celdas por lado" valor={celdasL} cambiar={setCeldasL} sufijo="" />
          </div>
          <button type="button" onClick={() => setSemillaL((s) => s + 1)} className="rounded-full bg-[#1C2431] px-3 py-1.5 text-[13px] text-[#C9D2E0] hover:bg-[#232D3D]"><T>Otro laberinto</T></button>
        </Seccion>
        {proc}
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        <Seccion titulo="Tu celular" nota="Mide el grueso del celular con su funda.">
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Grueso con funda" valor={grosorS} cambiar={setGrosorS} />
            <CampoNum etiqueta="Ancho del soporte" valor={anchoS} cambiar={setAnchoS} />
            <CampoNum etiqueta="Ángulo" valor={anguloS} cambiar={setAnguloS} sufijo="°" />
            <CampoNum etiqueta="Alto" valor={altoS} cambiar={setAltoS} />
          </div>
        </Seccion>
        {proc}
      </div>
    )

  const nPiezas = r?.piezas.length || 0
  const archivo = modo === "posavasos" ? `posavasos-${formaP}-${Math.round(num(tamP, 100))}mm` : modo === "cruz" ? `cruz-${Math.round(num(altoC, 250))}mm` : modo === "laberinto" ? `laberinto-${Math.round(num(ladoL, 150))}mm` : `soporte-celular-${espesor}mm`
  const pieza = modo === "posavasos" ? `${nPiezas || 1} posavasos con nombre` : modo === "cruz" ? `Cruz con nombre${nombreC.trim() ? ` «${nombreC.trim()}»` : ""}` : modo === "laberinto" ? "Laberinto de madera" : "Soporte de celular"

  return (
    <Estudio2D
      titulo={TITULO[modo]}
      acento="2D"
      subtitulo="Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D"
      icono={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /></svg>}
      panel={<>{cabecera}{panel}</>}
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      archivo={archivo}
      pieza={pieza}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[["Piezas", String(nPiezas)], ["Máquina", maquina.nombre]]}
      vacio={usaTexto && !fuente && !error ? <span className="text-[13px] text-[#8A97AB]"><T>Cargando la letra…</T></span> : undefined}
    />
  )
}
