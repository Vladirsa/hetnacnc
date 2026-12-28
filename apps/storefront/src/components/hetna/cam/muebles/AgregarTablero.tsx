"use client"

// «Agregar tablero» de Mis materiales: uno de la lista del programa (con el grosor que usa el
// taller) o uno que no está, con su nombre, grosor medido, veta, color, medidas de hoja y precios.
// También corrige un tablero propio que ya existe.
import { useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { HOJA_BASE, claveCanto, claveHoja, medidaHoja } from "@/lib/generador/presupuestoMueble"
import { type CambiosPrecios, FAMILIAS, type FamiliaTablero, type FilaTablero, GROSOR_PROPIO, MAX_PROPIOS, TIPOS_TABLERO, type TableroPropio, type TipoTablero, agregarDeLista, baseDe, idPropioNuevo, mudarPrecios, ponerCanto, precioEscrito, propioValido, tablerosDeLista } from "@/lib/muebles/misMateriales"

import { cambiarPrecios, cerrarMisMateriales, guardarPropio } from "./useMisMateriales"

const BOTON = "inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[#2A3546] px-3 text-[13px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] max-lg:min-h-[44px]"
const PRIMARIO = "inline-flex min-h-[44px] items-center justify-center rounded-[10px] bg-[#FF6A1A] px-4 text-[14px] font-bold text-black hover:brightness-110"
const CAMPO = "min-h-[44px] w-full rounded-[10px] border border-[#2A3546] bg-[#121822] px-3 text-[16px] text-white outline-none placeholder:text-[#8A97AB] focus:border-[#FF6A1A] lg:text-[14px]"
const ETIQUETA = "mb-1 mt-3 block text-[11px] font-semibold uppercase tracking-wide text-[#8A97AB]"
const chip = (activo: boolean) => `min-h-[40px] rounded-[9px] border px-3 text-[13px] font-semibold max-lg:min-h-[44px] ${activo ? "border-[#FF6A1A] bg-[#2A1A0E] text-[#FFB27A]" : "border-[#2A3546] text-[#C9D2E0] hover:border-[#FF6A1A]"}`
const lado = (activo: boolean) => `min-h-[44px] flex-1 px-3 text-[13.5px] font-bold ${activo ? "bg-[#FF6A1A] text-black" : "text-[#C9D2E0] hover:bg-[#1C2431]"}`

// tonos comunes de tablero, del más claro al más oscuro; «Otro» abre el selector de color del equipo
const TONOS = ["#F2F1EC", "#E4DCCD", "#D8C8AE", "#C9A26E", "#A9713D", "#96643A", "#7A5236", "#3E2C22", "#B9BCBF", "#5B6068", "#26272A", "#8E9F88"]
const MEDIDAS = HOJAS_TABLERO.filter((h) => h.id !== "1300x900")
const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
const hoy = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

type Props = {
  filas: FilaTablero[]
  precios: Record<string, unknown>
  /** corregir un tablero propio que ya existe */
  editar?: { id: string; tablero: TableroPropio; fila: FilaTablero }
  alTerminar: () => void
}

function DosLados({ valor, alCambiar, si, no, etiqueta }: { valor: boolean; alCambiar: (v: boolean) => void; si: string; no: string; etiqueta: string }) {
  const t = useT()
  return (
    <div className="flex overflow-hidden rounded-[10px] border border-[#2A3546]" role="group" aria-label={t(etiqueta)}>
      <button type="button" aria-pressed={valor} onClick={() => alCambiar(true)} className={lado(valor)}><T>{si}</T></button>
      <button type="button" aria-pressed={!valor} onClick={() => alCambiar(false)} className={lado(!valor)}><T>{no}</T></button>
    </div>
  )
}

/** Los tableros que ya conoce el programa: se toca el grosor que usa el taller y entra a su lista. */
function DeLaLista({ filas, alTerminar }: { filas: FilaTablero[]; alTerminar: () => void }) {
  const t = useT()
  const [buscar, setBuscar] = useState("")
  const [familia, setFamilia] = useState<FamiliaTablero | "todos">("todos")
  const [agregado, setAgregado] = useState<string | null>(null)
  const grupos = useMemo(() => {
    const q = sinAcentos(buscar.trim())
    const m = new Map<string, { nombre: string; color: string; grosores: { base: string; grosor: number }[] }>()
    for (const x of tablerosDeLista(filas)) {
      if ((familia !== "todos" && x.familia !== familia) || (q && !sinAcentos(t(x.nombre)).includes(q))) continue
      if (!m.has(x.material)) m.set(x.material, { nombre: x.nombre, color: x.color, grosores: [] })
      m.get(x.material)!.grosores.push({ base: x.base, grosor: x.grosor })
    }
    return [...m.values()]
  }, [filas, buscar, familia, t])
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 lg:px-5">
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder={t("Buscar en la lista…")} aria-label={t("Buscar en la lista")} className={`${CAMPO} mt-3`} />
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label={t("Tipo de tablero")}>
          {FAMILIAS.map((x) => (
            <button key={x.id} type="button" aria-pressed={familia === x.id} onClick={() => setFamilia(x.id)} className={`min-h-[36px] shrink-0 rounded-full border px-3 text-[13px] font-semibold max-lg:min-h-[40px] ${familia === x.id ? "border-[#FF6A1A] bg-[#2A1A0E] text-[#FFB27A]" : "border-[#2A3546] text-[#C9D2E0] hover:border-[#FF6A1A]"}`}><T>{x.nombre}</T></button>
          ))}
        </div>
        <p className="m-0 mt-2 text-[12.5px] leading-snug text-[#8A97AB]"><T>Toca el grosor que usas: el tablero entra a tu lista y ahí le pones su precio.</T></p>
        <ul className="m-0 mt-2 list-none p-0">
          {grupos.map((g) => (
            <li key={g.nombre} className="flex items-center gap-2.5 border-t border-[#2A3546] py-2 first:border-t-0">
              <span aria-hidden className="h-9 w-9 shrink-0 rounded-[9px] border border-white/20" style={{ background: g.color }} />
              <span className="min-w-0 flex-1 text-[14px] font-semibold text-white"><T>{g.nombre}</T></span>
              <span className="flex flex-wrap justify-end gap-1.5">
                {g.grosores.map((x) => (
                  <button key={x.base} type="button" onClick={() => { cambiarPrecios(agregarDeLista(x.base)); setAgregado(`${t(g.nombre)} ${x.grosor} mm`) }} aria-label={`${t("Agregar")} ${t(g.nombre)} ${x.grosor} mm`} className={chip(false)}>+ {x.grosor} mm</button>
                ))}
              </span>
            </li>
          ))}
        </ul>
        {!grupos.length && <p className="m-0 mt-3 text-[13px] text-[#8A97AB]"><T>No hay más tableros con ese nombre en la lista. Dalo de alta en «Uno que no está».</T></p>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#2A3546] px-4 py-3 lg:px-5">
        <p role="status" className="m-0 min-w-0 flex-1 text-[12.5px] leading-snug text-[#7BD6A0]">{agregado ? <><T>Agregado</T>: {agregado}</> : null}</p>
        <button type="button" onClick={alTerminar} className={`${PRIMARIO} min-w-[120px] max-lg:w-full`}><T>Ver mi lista</T></button>
      </div>
    </>
  )
}

export function AgregarTablero({ filas, precios, editar, alTerminar }: Props) {
  const t = useT()
  const [deLista, setDeLista] = useState(false)
  const e = editar?.tablero
  const [nombre, setNombre] = useState(e?.nombre ?? "")
  const [tipo, setTipo] = useState<TipoTablero>(e?.tipo ?? "melamina")
  const [grosor, setGrosor] = useState(e ? String(e.grosor) : "")
  const [veta, setVeta] = useState(e?.veta ?? false)
  const [canto, setCanto] = useState(e?.canto ?? true)
  const [color, setColor] = useState(e?.color ?? TONOS[0])
  const [hojas, setHojas] = useState<{ hoja: string; precio: string }[]>(() => editar?.fila.hojas.map((h) => ({ hoja: h.hoja, precio: h.origen === "tuyo" ? String(h.precio) : "" })) ?? [{ hoja: HOJA_BASE, precio: "" }])
  const [precioCanto, setPrecioCanto] = useState(editar?.fila.canto?.precio ? String(editar.fila.canto.precio) : "")
  const [error, setError] = useState<string | null>(null)
  // el aviso se quita en cuanto corrigen el dato
  const escribir = (poner: (v: string) => void) => (x: { target: { value: string } }) => {
    setError(null)
    poner(x.target.value)
  }

  const libres = (propia: string) => MEDIDAS.filter((h) => h.id === propia || !hojas.some((x) => x.hoja === h.id))
  const otraMedida = MEDIDAS.find((h) => !hojas.some((x) => x.hoja === h.id))
  const cambiarHoja = (i: number, c: Partial<{ hoja: string; precio: string }>) => setHojas((x) => x.map((h, j) => (j === i ? { ...h, ...c } : h)))

  const guardar = () => {
    const g = Number.parseFloat(grosor.replace(",", "."))
    if (!nombre.trim()) return setError("Escribe el nombre del tablero.")
    if (!(g >= GROSOR_PROPIO.min && g <= GROSOR_PROPIO.max)) return setError(`El grosor va de ${GROSOR_PROPIO.min} a ${GROSOR_PROPIO.max} mm: son los tableros con los que hoy se arma un mueble.`)
    const tablero = propioValido({ nombre, tipo, grosor: g, veta, canto, color, creado: e?.creado ?? hoy() })
    if (!tablero) return setError("Revisa los datos del tablero.")
    const id = editar?.id ?? idPropioNuevo()
    if (!guardarPropio(id, tablero)) return setError(`Ya tienes ${MAX_PROPIOS} tableros propios: quita uno para agregar otro.`)
    const base = baseDe(id, tablero.grosor)
    // al corregir el grosor los precios se mudan a su clave nueva; después mandan los del formulario
    const c: CambiosPrecios = editar ? mudarPrecios(precios, id, editar.tablero.grosor, tablero.grosor) : {}
    for (const h of editar?.fila.hojas ?? []) if (h.hoja !== HOJA_BASE && !hojas.some((x) => x.hoja === h.hoja)) c[claveHoja(base, h.hoja)] = null
    for (const h of hojas) {
      const v = precioEscrito(h.precio), k = claveHoja(base, h.hoja)
      if (Number(v) > 0) c[k] = v
      else if (h.hoja !== HOJA_BASE) c[k] = ""
      else if (editar) c[k] = null
    }
    if (tablero.canto) Object.assign(c, ponerCanto(id, precioCanto))
    else if (editar) c[claveCanto(id)] = null
    cambiarPrecios(c)
    alTerminar()
  }

  return (
    <>
      <div className="shrink-0 px-4 pt-4 lg:px-5">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={alTerminar} className={BOTON} aria-label={t("Regresar a Mis materiales")}>← <T>Mis materiales</T></button>
          <button type="button" onClick={cerrarMisMateriales} className={BOTON}><T>Cerrar</T> ✕</button>
        </div>
        <h2 className="m-0 mt-3 text-[21px] font-black leading-tight text-white"><T>{editar ? "Editar tablero" : "Agregar tablero"}</T></h2>
        {!editar && (
          <div className="mt-3 flex overflow-hidden rounded-[10px] border border-[#2A3546]" role="group" aria-label={t("De dónde sale el tablero")}>
            <button type="button" aria-pressed={deLista} onClick={() => setDeLista(true)} className={lado(deLista)} data-testid="de-la-lista"><T>De la lista</T></button>
            <button type="button" aria-pressed={!deLista} onClick={() => setDeLista(false)} className={lado(!deLista)} data-testid="uno-que-no-esta"><T>Uno que no está</T></button>
          </div>
        )}
      </div>

      {deLista && !editar ? (
        <DeLaLista filas={filas} alTerminar={alTerminar} />
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 lg:px-5">
            <label className={ETIQUETA} htmlFor="tablero-nombre"><T>Nombre</T></label>
            <input id="tablero-nombre" value={nombre} onChange={escribir(setNombre)} maxLength={60} placeholder={t("Como lo pides en la maderería")} className={CAMPO} />

            <span className={ETIQUETA}><T>Tipo de tablero</T></span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("Tipo de tablero")}>
              {TIPOS_TABLERO.map((x) => (
                <button key={x.id} type="button" aria-pressed={tipo === x.id} onClick={() => { setTipo(x.id); setCanto(x.canto) }} className={chip(tipo === x.id)}><T>{x.nombre}</T></button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={ETIQUETA} htmlFor="tablero-grosor"><T>Grosor real</T></label>
                <div className="relative">
                  <input id="tablero-grosor" value={grosor} onChange={escribir(setGrosor)} inputMode="decimal" placeholder="18.3" className={`${CAMPO} pr-11`} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#8A97AB]">mm</span>
                </div>
              </div>
              <div>
                <span className={ETIQUETA}><T>¿Tiene veta?</T></span>
                <DosLados valor={veta} alCambiar={setVeta} si="Sí" no="No" etiqueta="¿Tiene veta?" />
              </div>
            </div>
            <p className="m-0 mt-1.5 text-[12px] leading-snug text-[#8A97AB]"><T>Mide el grosor con vernier: casi nunca es el número cerrado.</T></p>

            <span className={ETIQUETA}><T>Color</T></span>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Color")}>
              {TONOS.map((c) => (
                <button key={c} type="button" aria-pressed={color.toUpperCase() === c} onClick={() => setColor(c)} aria-label={`${t("Color")} ${c}`} className={`h-9 w-9 rounded-full border-2 max-lg:h-10 max-lg:w-10 ${color.toUpperCase() === c ? "border-[#FF6A1A]" : "border-white/20"}`} style={{ background: c }} />
              ))}
              <label className="flex min-h-[40px] cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-[#FFB27A]">
                <input type="color" value={color} onChange={(x) => setColor(x.target.value)} aria-label={t("Otro color")} className={`h-9 w-9 cursor-pointer rounded-full border-2 bg-transparent p-0 ${TONOS.includes(color.toUpperCase()) ? "border-white/20" : "border-[#FF6A1A]"}`} />
                <T>Otro</T>
              </label>
            </div>

            {hojas.map((h, i) => (
              <div key={h.hoja} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] items-end gap-2">
                <div>
                  <label className={ETIQUETA} htmlFor={`tablero-hoja-${i}`}><T>Medida de la hoja</T></label>
                  <select id={`tablero-hoja-${i}`} value={h.hoja} onChange={(x) => cambiarHoja(i, { hoja: x.target.value })} className={`${CAMPO} cursor-pointer`}>
                    {libres(h.hoja).map((m) => <option key={m.id} value={m.id}>{medidaHoja(m.id)}</option>)}
                  </select>
                </div>
                <div>
                  <label className={ETIQUETA} htmlFor={`tablero-precio-${i}`}><T>Precio por hoja</T></label>
                  <input id={`tablero-precio-${i}`} value={h.precio} onChange={(x) => cambiarHoja(i, { precio: x.target.value })} inputMode="decimal" placeholder="$" className={`${CAMPO} text-right font-mono font-bold`} />
                </div>
                {hojas.length > 1 ? (
                  <button type="button" onClick={() => setHojas((x) => x.filter((_, j) => j !== i))} aria-label={`${t("Quitar la medida")} ${medidaHoja(h.hoja)}`} className="grid h-11 w-9 place-items-center rounded-[8px] text-[14px] text-[#8A97AB] hover:bg-[#1C2431]">✕</button>
                ) : <span />}
              </div>
            ))}
            {otraMedida && <button type="button" onClick={() => setHojas((x) => [...x, { hoja: otraMedida.id, precio: "" }])} className="mt-1.5 min-h-[40px] text-[13px] font-semibold text-[#FFB27A] underline underline-offset-2">+ <T>Otra medida de hoja</T></button>}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className={ETIQUETA}><T>¿Lleva canto?</T></span>
                <DosLados valor={canto} alCambiar={setCanto} si="Sí" no="No" etiqueta="¿Lleva canto?" />
              </div>
              {canto && (
                <div>
                  <label className={ETIQUETA} htmlFor="tablero-canto"><T>Canto por metro (opcional)</T></label>
                  <input id="tablero-canto" value={precioCanto} onChange={(x) => setPrecioCanto(x.target.value)} inputMode="decimal" placeholder="$" className={`${CAMPO} text-right font-mono font-bold`} />
                </div>
              )}
            </div>
            {canto && <p className="m-0 mt-1.5 text-[12px] leading-snug text-[#8A97AB]"><T>Si dejas vacío el precio del canto, se usa el precio general del canto.</T></p>}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[#2A3546] px-4 py-3 lg:px-5">
            {error && <p role="alert" className="m-0 w-full text-[13px] leading-snug text-[#F6B8AE] lg:w-auto lg:flex-1"><T>{error}</T></p>}
            <button type="button" onClick={alTerminar} className={`${BOTON} max-lg:flex-1`}><T>Cancelar</T></button>
            <button type="button" onClick={guardar} className={`${PRIMARIO} max-lg:flex-1`} data-testid="guardar-tablero"><T>Guardar tablero</T></button>
          </div>
        </>
      )}
    </>
  )
}
