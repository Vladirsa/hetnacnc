"use client"

// Pantalla de las herramientas de una pieza armada (placa de casa, maceta de lámina, tabla de
// quesos, calavera, altar de Muertos, adviento y nacimiento). Lo que cambia de una a otra está en
// su ficha (armados.ts): aquí sólo se dibujan las preguntas y el resultado.
import { useDeferredValue, useMemo, useState } from "react"

import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { CampoNum, Interruptor, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import type { Maquina } from "@/lib/generador/armada"
import { FUENTES } from "@/lib/generador/fuentes"

import { type Armado, type Campo, FICHAS, type Valores } from "./armados"
import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useFuente } from "./useFuente"
import { VistaArmada } from "./VistaArmada"

const campo = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const lista = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const rotulo = "flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]"

export function GeneradorArmado({ que, cabecera }: { que: Armado; cabecera?: React.ReactNode }) {
  const t = useT()
  const ficha = FICHAS[que]
  const [v, setV] = useState<Valores>(ficha.inicio)
  const pon = (x: Valores) => setV((a) => ({ ...a, ...x }))
  const maquina = useMaquina(ficha.maquina(v), ficha.inicioMaquina)
  const { proceso, espesor, reglas, metal } = maquina
  const [calado, setCalado] = useState(false)
  const [fresa, setFresa] = useState("3.175")
  const [letra, setLetra] = useState(ficha.letras[0].inicio)
  const [letra2, setLetra2] = useState((ficha.letras[1] || ficha.letras[0]).inicio)
  const f1 = useFuente(letra), f2 = useFuente(ficha.letras[1] ? letra2 : letra)
  const error = f1.error || f2.error
  const puedeEscoger = reglas.graba && !!ficha.caladoOpcional?.(v)

  const m: Maquina = {
    calado: !reglas.graba || (puedeEscoger && calado),
    espesor, holgura: reglas.holgura, minimo: reglas.minimoMm(espesor),
    fresa: proceso === "router" ? Math.min(12, Math.max(0.5, numero(fresa) || 3.175)) : 0,
  }
  const clave = useDeferredValue(JSON.stringify([v, m]))
  const r = useMemo(() => {
    if (!f1.fuente || !f2.fuente) return null
    const [val, maq] = JSON.parse(clave) as [Valores, Maquina]
    return FICHAS[que].hacer(val, maq, f1.fuente, f2.fuente)
  }, [que, f1.fuente, f2.fuente, clave])
  const listo = !!r && !r.errores.length

  const dibujarCampo = (c: Campo, i: number) => {
    if (c.si && !c.si(v)) return null
    if (c.tipo === "opciones")
      return <Opciones key={i} opciones={c.opciones.map((o) => ({ id: o.id, nombre: <T>{o.nombre}</T> }))} valor={String(v[c.clave])} cambiar={(x) => pon({ [c.clave]: x, ...c.pone?.[x] })} columnas={c.columnas ?? 2} />
    if (c.tipo === "interruptor") return <Interruptor key={i} etiqueta={c.etiqueta} activo={!!v[c.clave]} cambiar={(x) => pon({ [c.clave]: x })} />
    if (c.tipo === "numero") return <CampoNum key={i} etiqueta={c.etiqueta} valor={String(v[c.clave])} cambiar={(x) => pon({ [c.clave]: x })} sufijo={c.sufijo} />
    return (
      <label key={i} className={rotulo}>
        <T>{c.etiqueta}</T>
        <input value={String(v[c.clave])} onChange={(e) => pon({ [c.clave]: e.target.value })} maxLength={c.largo} className={campo} />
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
      <Seccion titulo="Letra">
        {ficha.letras.map((l, i) => (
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
    </div>
  )
  const vacio = <span className="text-center text-[13px] text-[#8A97AB]"><T>{error ? "No se pudo cargar la letra. Revisa tu conexión o elige otra." : !r ? "Cargando la letra…" : "Ajusta los valores del panel."}</T></span>

  return (
    <Estudio2D
      titulo={ficha.titulo}
      acento="2D"
      subtitulo={ficha.subtitulo}
      icono={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ficha.icono} /></svg>}
      panel={panel}
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      vista3D={listo && r!.vista ? <VistaArmada v={r!.vista} metal={metal} etiqueta={ficha.etiquetaVista} /> : <div className="flex flex-1 items-center justify-center p-6">{vacio}</div>}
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
