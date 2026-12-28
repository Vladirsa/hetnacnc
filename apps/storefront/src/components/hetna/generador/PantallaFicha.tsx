"use client"

// Pantalla de cualquier herramienta descrita con una ficha (lib/generador/fichas.ts): los diseños
// 2D del catálogo y las piezas armadas. Lo que cambia de una a otra está en su ficha: aquí sólo se
// dibujan las preguntas y el resultado.
import dynamic from "next/dynamic"
import { startTransition, useEffect, useMemo, useRef, useState } from "react"

import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { Aviso, CampoNum, Interruptor, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { Maquina } from "@/lib/generador/armada"
import type { Campo, Ficha, Valores } from "@/lib/generador/fichas"
import { LADO_FIGURA, hacerFigura } from "@/lib/generador/figuraImagen"
import { FUENTES } from "@/lib/generador/fuentes"

import { CampoAudio } from "./CampoAudio"
import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useFuente } from "./useFuente"
import { useImagenSubida } from "./useImagenSubida"
import { VistaArmada } from "./VistaArmada"

const Cargando = () => <div className="grid min-h-[320px] flex-1 place-items-center text-[14px] text-[#8A97AB]"><T>Armando el modelo…</T></div>
const VistaSolida = dynamic(() => import("./VistaSolida"), { ssr: false, loading: Cargando })

const campo = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const lista = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const rotulo = "flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]"

/** Lo que venga en la dirección (?texto=Rivera&ancho=300) para abrir el diseño ya lleno; sólo lo que la ficha conoce. */
function deLaLiga(ficha: Ficha): Valores {
  const q = new URLSearchParams(window.location.search), out: Valores = {}
  for (const c of ficha.secciones.flatMap((s) => s.campos)) {
    const x = q.get(c.clave)
    if (x === null || c.tipo === "imagen" || c.tipo === "audio") continue
    if (c.tipo === "opciones") { if (c.opciones.some((o) => o.id === x)) Object.assign(out, c.pone?.[x], { [c.clave]: x }) }
    else if (c.tipo === "interruptor") out[c.clave] = x === "1" || x === "true"
    else if (c.tipo === "numero") { if (Number.isFinite(numero(x))) out[c.clave] = x }
    else out[c.clave] = x.slice(0, c.largo)
  }
  return out
}

export function PantallaFicha({ ficha, cabecera }: { ficha: Ficha; cabecera?: React.ReactNode }) {
  const t = useT()
  const [v, setV] = useState<Valores>(ficha.inicio)
  const pon = (x: Valores) => setV((a) => ({ ...a, ...x }))
  useEffect(() => { const x = deLaLiga(ficha); if (Object.keys(x).length) setV((a) => ({ ...a, ...x })) }, [ficha])
  const maquina = useMaquina(ficha.maquina(v), ficha.inicioMaquina)
  const { proceso, espesor, reglas, metal } = maquina
  const [calado, setCalado] = useState(false)
  const [fresa, setFresa] = useState("3.175")
  const letras = ficha.letras, conTexto = letras.length > 0
  const [letra, setLetra] = useState(letras[0]?.inicio ?? "")
  const [letra2, setLetra2] = useState((letras[1] || letras[0])?.inicio ?? "")
  const f1 = useFuente(letra, conTexto), f2 = useFuente(letras[1] ? letra2 : letra, conTexto)
  const error = f1.error || f2.error
  const puedeEscoger = reglas.graba && !!ficha.caladoOpcional?.(v)
  const { subida, error: errorImagen, abrir } = useImagenSubida(LADO_FIGURA)
  const trazada = useMemo(() => (subida ? hacerFigura(subida.im, { umbral: null }) : null), [subida])
  const figura = trazada?.figura ?? null

  const m: Maquina = {
    calado: !reglas.graba || (puedeEscoger && calado),
    espesor, holgura: reglas.holgura, minimo: reglas.minimoMm(espesor),
    fresa: proceso === "router" ? Math.min(12, Math.max(0.5, numero(fresa) || 3.175)) : 0,
  }
  // Hay diseños que tardan medio segundo (letra calada con plasma): si el último tardó, se espera a
  // que dejen de escribir en vez de calcular con cada tecla.
  const pedido = JSON.stringify([v, m]), [clave, setClave] = useState(pedido), tardo = useRef(0)
  useEffect(() => {
    if (pedido === clave) return
    const id = setTimeout(() => startTransition(() => setClave(pedido)), tardo.current > 40 ? 250 : 0)
    return () => clearTimeout(id)
  }, [pedido, clave])
  const r = useMemo(() => {
    if (conTexto && (!f1.fuente || !f2.fuente)) return null
    const [val, maq] = JSON.parse(clave) as [Valores, Maquina]
    const t0 = performance.now(), hecho = ficha.hacer(val, maq, f1.fuente!, f2.fuente!, figura)
    tardo.current = performance.now() - t0
    return hecho
  }, [ficha, conTexto, f1.fuente, f2.fuente, clave, figura])
  const listo = !!r && !r.errores.length

  const dibujarCampo = (c: Campo, i: number) => {
    if (c.si && !c.si(v)) return null
    if (c.tipo === "opciones") {
      const o = <Opciones key={i} opciones={c.opciones.map((x) => ({ id: x.id, nombre: <T>{x.nombre}</T> }))} valor={String(v[c.clave])} cambiar={(x) => pon({ [c.clave]: x, ...c.pone?.[x] })} columnas={c.columnas ?? 2} />
      return c.etiqueta ? <div key={i} className={rotulo}><T>{c.etiqueta}</T>{o}</div> : o
    }
    if (c.tipo === "interruptor") return <Interruptor key={i} etiqueta={c.etiqueta} activo={!!v[c.clave]} cambiar={(x) => pon({ [c.clave]: x })} />
    if (c.tipo === "numero") return <CampoNum key={i} etiqueta={c.etiqueta} valor={String(v[c.clave])} cambiar={(x) => pon({ [c.clave]: x })} sufijo={c.sufijo} />
    if (c.tipo === "audio") return <CampoAudio key={i} etiqueta={c.etiqueta} valor={String(v[c.clave] ?? "")} cambiar={(x) => pon({ [c.clave]: x })} />
    if (c.tipo === "imagen")
      return (
        <div key={i} className="flex flex-col gap-2">
          <label className="cursor-pointer rounded-[8px] border border-dashed border-[#46536A] px-3 py-3 text-center text-[13px] font-semibold text-white hover:border-[#F28A3C] focus-within:ring-1 focus-within:ring-[#C2560A]">
            <T>{subida ? "Cambiar imagen" : c.etiqueta}</T>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { abrir(e.target.files?.[0]); e.target.value = "" }} />
          </label>
          {(errorImagen || trazada?.error) && <Aviso tipo="error"><T>{errorImagen || trazada!.error!}</T></Aviso>}
        </div>
      )
    return (
      <label key={i} className={rotulo}>
        <T>{c.etiqueta}</T>
        {c.tipo === "lista"
          ? <textarea value={String(v[c.clave])} onChange={(e) => pon({ [c.clave]: e.target.value })} maxLength={c.largo} rows={5} className={lista} />
          : <input value={String(v[c.clave])} onChange={(e) => pon({ [c.clave]: e.target.value })} maxLength={c.largo} className={campo} />}
      </label>
    )
  }

  const panel = (
    <div className="flex flex-col gap-4">
      {cabecera}
      {ficha.secciones.map((x, i) => (x.si && !x.si(v) ? null : (
        <Seccion key={i} titulo={x.titulo} nota={typeof x.nota === "function" ? x.nota(v) : x.nota}>
          {x.campos.map(dibujarCampo)}
        </Seccion>
      )))}
      <SelectorMaquina m={maquina}>
        {proceso === "router" && <CampoNum etiqueta="Diámetro de la fresa" valor={fresa} cambiar={setFresa} />}
        {puedeEscoger && <Opciones opciones={[{ id: "no", nombre: <T>Grabado</T> }, { id: "si", nombre: <T>Calado</T> }]} valor={calado ? "si" : "no"} cambiar={(x) => setCalado(x === "si")} />}
      </SelectorMaquina>
      {conTexto && (
        <Seccion titulo="Letra">
          {letras.map((l, i) => (
            <label key={l.etiqueta} className={rotulo}>
              <T>{l.etiqueta}</T>
              <select value={i ? letra2 : letra} onChange={(e) => (i ? setLetra2 : setLetra)(e.target.value)} className={lista}>
                {(l.primero === "Molde" ? (["Molde", "Cursiva"] as const) : (["Cursiva", "Molde"] as const)).map((g) => (
                  <optgroup key={g} label={t(g === "Molde" ? "De molde" : "Cursiva")}>
                    {FUENTES.filter((f) => f.grupo === g).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          ))}
        </Seccion>
      )}
    </div>
  )
  const vacio = <span className="text-center text-[13px] text-[#8A97AB]"><T>{error ? "No se pudo cargar la letra. Revisa tu conexión o elige otra." : !r ? "Cargando la letra…" : "Ajusta los valores del panel."}</T></span>
  const hueco = <div className="flex flex-1 items-center justify-center p-6">{vacio}</div>
  const armado = listo && r!.solido ? <VistaSolida solido={r!.solido} metal={metal} /> : listo && r!.vista ? <VistaArmada v={r!.vista} metal={metal} etiqueta={ficha.etiquetaVista} /> : hueco

  return (
    <Estudio2D
      titulo={ficha.titulo}
      acento="2D"
      subtitulo={ficha.subtitulo}
      icono={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ficha.icono} /></svg>}
      panel={panel}
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      vista3D={ficha.plana ? undefined : armado}
      nombre3D="Armado"
      archivo={ficha.archivo(v)}
      pieza={ficha.pieza}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[["Piezas", String(r?.piezas.length ?? 0)], ...(r?.datos || []), ["Máquina", maquina.nombre]]}
      vacio={vacio}
    />
  )
}
