"use client"

// Número para centro de mesa (2D Studio › Mesa y casa): 15, XV, 50… de pie, en aro o
// con palitos para las flores. Motor: lib/generador/numeroMesa.ts.
import { useDeferredValue, useMemo, useState } from "react"

import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { FUENTES } from "@/lib/generador/fuentes"
import { MOTIVOS_MESA, type MotivoMesa } from "@/lib/generador/marcalugares"
import { MAX_CANTIDAD, type ModeloNumero, NUMERO_INICIO as I, type OpcionesNumero, TAM_NUMERO, hacerNumeroMesa, vistaNumeroMesa } from "@/lib/generador/numeroMesa"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useFuente } from "./useFuente"
import { VistaArmada } from "./VistaArmada"

const campo = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const lista = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"

const MODELOS: { id: ModeloNumero; nombre: string }[] = [
  { id: "pie", nombre: "De pie" },
  { id: "aro", nombre: "En aro" },
  { id: "pica", nombre: "Para flores" },
]
const NOTA: Record<ModeloNumero, string> = {
  pie: "El número recortado, parado en su base. El nombre se pega encima.",
  aro: "El número adentro de un aro, con el nombre en la cinta y su base.",
  pica: "El número con dos palitos para clavarlo en el arreglo de flores o en el pastel.",
}
const NUMEROS = ["15", "XV", "18", "50", "1"]
const TAMS = Object.fromEntries(Object.entries(TAM_NUMERO).map(([m, t]) => [m, String(t.inicio)])) as Record<ModeloNumero, string>

export function GeneradorNumeroMesa({ cabecera }: { cabecera?: React.ReactNode }) {
  const t = useT()
  const [modelo, setModelo] = useState<ModeloNumero>(I.modelo)
  const maquina = useMaquina("numero-mesa")
  const { proceso, espesor, reglas, metal } = maquina
  const [cifras, setCifras] = useState(I.numero)
  const [nombre, setNombre] = useState(I.nombre)
  const [motivo, setMotivo] = useState<MotivoMesa>(I.motivo)
  const [tams, setTams] = useState(TAMS)
  const [palito, setPalito] = useState(String(I.palito))
  const [cantidad, setCantidad] = useState(String(I.cantidad))
  const [quiereCalado, setCalado] = useState(I.calado)
  const [fresa, setFresa] = useState("3.175")
  const [letra, setLetra] = useState("anton")
  const [letraNombre, setLetraNombre] = useState("lobster")
  const num = useFuente(letra), nom = useFuente(letraNombre)
  const error = num.error || nom.error

  const opciones: OpcionesNumero = {
    modelo, numero: cifras, nombre, motivo, tam: numero(tams[modelo]), palito: numero(palito), cantidad: Math.round(numero(cantidad)),
    calado: quiereCalado || !reglas.graba, espesor, holgura: reglas.holgura, minimo: reglas.minimoMm(espesor),
    fresa: proceso === "router" ? Math.min(12, Math.max(0.5, numero(fresa) || 3.175)) : 0,
  }
  const clave = useDeferredValue(JSON.stringify(opciones))
  const r = useMemo(() => (num.fuente && nom.fuente ? hacerNumeroMesa(num.fuente, JSON.parse(clave), nom.fuente) : null), [num.fuente, nom.fuente, clave])
  const vista = useMemo(() => (r ? vistaNumeroMesa(r, JSON.parse(clave)) : null), [r, clave])
  const listo = !!r && !r.errores.length

  const vacio = <span className="text-center text-[13px] text-[#8A97AB]"><T>{error ? "No se pudo cargar la letra. Revisa tu conexión o elige otra." : !r ? "Cargando la letra…" : "Ajusta los valores del panel."}</T></span>
  const letras = (valor: string, cambiar: (v: string) => void, etiqueta: string, grupos: readonly ("Cursiva" | "Molde")[]) => (
    <label className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
      <T>{etiqueta}</T>
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className={lista}>
        {grupos.map((g) => (
          <optgroup key={g} label={t(g === "Molde" ? "De molde" : "Cursiva")}>
            {FUENTES.filter((f) => f.grupo === g).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  )

  const panel = (
    <div className="flex flex-col gap-4">
      {cabecera}
      <Seccion titulo="Modelo" nota={NOTA[modelo]}>
        <Opciones opciones={MODELOS.map((m) => ({ id: m.id, nombre: <T>{m.nombre}</T> }))} valor={modelo} cambiar={setModelo} columnas={3} />
      </Seccion>
      <Seccion titulo="Número" nota="XV años, 18, bodas de oro, primer año, aniversarios o generación: hasta 4 cifras o letras.">
        <Opciones opciones={NUMEROS.map((n) => ({ id: n, nombre: n }))} valor={cifras} cambiar={setCifras} columnas={5} />
        <input value={cifras} onChange={(e) => setCifras(e.target.value)} maxLength={4} aria-label={t("Número")} className={campo} />
      </Seccion>
      <Seccion titulo="Nombre (opcional)">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={24} aria-label={t("Nombre (opcional)")} className={campo} />
        {modelo === "aro" && nombre.trim() && reglas.graba && <Opciones opciones={[{ id: "no", nombre: <T>Grabado</T> }, { id: "si", nombre: <T>Calado</T> }]} valor={quiereCalado ? "si" : "no"} cambiar={(v) => setCalado(v === "si")} />}
      </Seccion>
      <Seccion titulo="Tamaño y cantidad">
        <CampoNum etiqueta={modelo === "aro" ? "Diámetro del aro" : "Alto del número"} valor={tams[modelo]} cambiar={(v) => setTams((x) => ({ ...x, [modelo]: v }))} />
        {modelo === "pica" && <CampoNum etiqueta="Largo de los palitos" valor={palito} cambiar={setPalito} />}
        <CampoNum etiqueta={`¿Cuántos? (hasta ${MAX_CANTIDAD})`} valor={cantidad} cambiar={setCantidad} sufijo="" />
      </Seccion>
      <Seccion titulo="Adorno">
        <select value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoMesa)} aria-label={t("Adorno")} className={lista}>
          {MOTIVOS_MESA.map((m) => <option key={m.id} value={m.id}>{t(m.nombre)}</option>)}
        </select>
      </Seccion>
      <SelectorMaquina m={maquina}>
        {proceso === "router" && <CampoNum etiqueta="Diámetro de la fresa" valor={fresa} cambiar={setFresa} />}
      </SelectorMaquina>
      <Seccion titulo="Letra">
        {letras(letra, setLetra, "Letra del número", ["Molde", "Cursiva"])}
        {nombre.trim() && letras(letraNombre, setLetraNombre, "Letra del nombre", ["Cursiva", "Molde"])}
      </Seccion>
    </div>
  )

  return (
    <Estudio2D
      titulo="Número de centro de mesa"
      acento="2D"
      subtitulo="15, XV, 18, 50… con nombre y adorno"
      icono={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8l3-2v11M18 6h-5v5c4-1.5 6 .5 6 3s-3 4-6 2.5M3 21h18" /></svg>}
      panel={panel}
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      vista3D={vista ? <VistaArmada v={vista} metal={metal} etiqueta="El número armado" /> : <div className="flex flex-1 items-center justify-center p-6">{vacio}</div>}
      nombre3D="Armado"
      archivo={`numero-${cifras.trim() || "mesa"}-${modelo}-${opciones.cantidad}`}
      pieza={`${opciones.cantidad} número ${cifras.trim()} de centro de mesa`}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[["Piezas", String(r?.piezas.length ?? 0)], ["Máquina", maquina.nombre]]}
      vacio={vacio}
    />
  )
}
