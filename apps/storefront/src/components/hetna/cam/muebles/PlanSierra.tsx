"use client"

// «¿Con qué cortas?»: router (las hojas de siempre) o sierra. Con sierra se abre a pantalla completa el
// plan corte por corte: dónde va el tope y qué sale. Se va palomeando y el avance queda guardado en
// ese equipo. La primera hoja se ve gratis; las demás y el PDF van con la descarga o el plan.
import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { abrirDocumento } from "@/lib/generador/planosTaller"
import { type AjustesSierra, type DatosSierra, ajustesSierra, htmlPlanSierra, planDeMueble, svgHoja, textoPaso } from "@/lib/muebles/planSierra"

const AJUSTES = "hetna-sierra", AVANCE = "hetna-sierra-avance"
const leer = (k: string): unknown => {
  try { return JSON.parse(window.localStorage.getItem(k) || "null") } catch { return null }
}
const guardar = (k: string, v: unknown) => {
  try { window.localStorage.setItem(k, JSON.stringify(v)) } catch { /* sin espacio o en privado: sólo no se recuerda */ }
}
/** Una huella corta del plan: si cambia una pieza o el disco, el avance empieza de nuevo. */
const huella = (s: string) => {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36)
}
type Avance = Record<string, number[]>
const avanceDe = (clave: string): number[] => {
  const a = leer(AVANCE) as Avance | null, l = a && typeof a === "object" ? a[clave] : null
  return Array.isArray(l) ? l.map((n) => (typeof n === "number" && n > 0 ? Math.floor(n) : 0)) : []
}

const CHIP = "min-h-[44px] shrink-0 rounded-[9px] px-3 py-2 text-[13px] font-semibold"

export function ConQueCortas({ datos, pagado }: { /** se pide al abrir */ datos: () => DatosSierra; pagado: boolean }) {
  const t = useT()
  const [abierto, setAbierto] = useState<DatosSierra | null>(null)
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="con-que-cortas">
      <span className="text-[12.5px] font-semibold text-white"><T>¿Con qué cortas?</T></span>
      <div role="group" aria-label={t("¿Con qué cortas?")} className="flex rounded-[10px] bg-[#111821] p-1">
        <button type="button" aria-pressed={!abierto} onClick={() => setAbierto(null)} className="min-h-[40px] rounded-[8px] bg-[#C2560A] px-3 text-[13px] font-semibold text-white"><T>Router CNC</T></button>
        <button type="button" aria-pressed={!!abierto} onClick={() => setAbierto(datos())} className="min-h-[40px] rounded-[8px] px-3 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#243045]" data-testid="cortar-con-sierra"><T>Sierra</T></button>
      </div>
      {abierto && (createPortal(<Plan datos={abierto} pagado={pagado} cerrar={() => setAbierto(null)} />, document.querySelector(".zona-estudio") ?? document.body) as unknown as React.ReactNode)}
    </div>
  )
}

function Plan({ datos, pagado, cerrar }: { datos: DatosSierra; pagado: boolean; cerrar: () => void }) {
  const t = useT()
  const [txt, setTxt] = useState(() => { const a = ajustesSierra(leer(AJUSTES)); return { disco: String(a.disco), canteo: String(a.canteo) } })
  const a: AjustesSierra = useMemo(() => {
    const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")))
    return ajustesSierra({ disco: n(txt.disco), canteo: n(txt.canteo) })
  }, [txt])
  const plan = useMemo(() => planDeMueble(datos, a), [datos, a])
  const clave = useMemo(() => huella(JSON.stringify([a, plan.hojas.map((h) => [h.o.largo, h.o.ancho, h.hoja.tiras.map((x) => [x.h, x.tramos.map((r) => [r.w, r.piezas.map((q) => [q.p.n, q.h])])])])])), [plan, a])
  const [hechos, setHechos] = useState<number[]>([])
  const [i, setI] = useState(0)
  const [verTodos, setVerTodos] = useState(false)
  const [aviso, setAviso] = useState("")
  const caja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const g = avanceDe(clave)
    setHechos(g)
    // regresa a la hoja en que se quedó
    const falta = plan.hojas.findIndex((h, k) => (g[k] ?? 0) < h.pasos.length)
    setI(pagado && falta > 0 ? falta : 0)
  }, [clave, plan, pagado])
  useEffect(() => guardar(AJUSTES, a), [a])
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    caja.current?.focus()
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar() }
    window.addEventListener("keydown", tecla)
    return () => { window.removeEventListener("keydown", tecla); if (antes?.isConnected) antes.focus({ preventScroll: true }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const marcar = (hoja: number, n: number) => {
    const l = plan.hojas.map((_, k) => (k === hoja ? n : hechos[k] ?? 0))
    setHechos(l)
    const viejo = leer(AVANCE), otros = Object.entries(viejo && typeof viejo === "object" ? (viejo as Avance) : {}).filter(([k]) => k !== clave).slice(-9)
    guardar(AVANCE, Object.fromEntries([...otros, [clave, l]]))
  }
  const h = plan.hojas[i], cerrada = !pagado && i > 0
  const n = h ? Math.min(hechos[i] ?? 0, h.pasos.length) : 0, paso = h?.pasos[n], texto = paso ? textoPaso(paso, t) : null
  const imprimir = () => setAviso(abrirDocumento(htmlPlanSierra(datos, plan, a)) ? "" : "Permite las ventanas emergentes para ver el documento.")
  const aprovecha = useMemo(() => {
    let usada = 0, total = 0
    for (const x of plan.hojas) { total += x.o.largo * x.o.ancho; for (const y of x.hoja.tiras) for (const r of y.tramos) for (const q of r.piezas) usada += r.w * q.h }
    return total ? Math.round((usada / total) * 100) : 0
  }, [plan])
  const campo = (k: "disco" | "canteo", nombre: string) => (
    <label className="flex min-h-[44px] items-center gap-1.5 rounded-[9px] border border-[#2A3546] px-2.5 text-[12.5px] text-[#C9D2E0]">
      <T>{nombre}</T>
      <input value={txt[k]} inputMode="decimal" onChange={(e) => setTxt((x) => ({ ...x, [k]: e.target.value.slice(0, 5) }))} onBlur={() => setTxt((x) => ({ ...x, [k]: String(a[k]) }))} className="w-11 rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-[13px] font-semibold text-white" data-testid={`sierra-${k}`} />
      mm
    </label>
  )
  const listaPasos = h && !cerrada && (
    <ol className="m-0 flex list-none flex-col gap-1 p-0" data-testid="sierra-lista">
      {h.pasos.map((s, k) => { const x = textoPaso(s, t); return (
        <li key={k}>
          <button type="button" aria-current={k === n ? "step" : undefined} onClick={() => { marcar(i, k); setVerTodos(false) }} className={`flex w-full items-start gap-2.5 rounded-[10px] border px-2.5 py-2 text-left text-[13px] ${k === n ? "border-[#C2560A] bg-[#C2560A]/10 text-white" : "border-transparent text-[#C9D2E0] hover:bg-[#1C2431]"}`}>
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold" style={k < n ? { background: "#1E7B3A", color: "#fff" } : k === n ? { background: "#B34D07", color: "#fff" } : { background: "#E9E3D6", color: "#1B1B18" }}>{k < n ? "✓" : k + 1}</span>
            <span className="min-w-0"><b>{s.tipo === "canteo" ? x.titulo : <><T>Tope en</T> {s.tope} mm</>}</b><span className="block text-[12px] text-[#8A97AB]">{x.detalle}</span></span>
          </button>
        </li>
      ) })}
    </ol>
  )
  return (
    <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Plan de corte para sierra")} className="fixed inset-0 z-[90] flex flex-col bg-[#0B0F15] text-[#C9D2E0] outline-none" data-testid="plan-sierra">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#1F2937] px-3 py-2 lg:px-5">
        <div className="mr-auto min-w-0">
          <h2 className="m-0 text-[17px] font-black leading-tight text-white"><T>Plan de corte para sierra</T></h2>
          <p className="m-0 text-[12.5px] text-[#8A97AB]" data-testid="sierra-resumen">{plan.hojas.length} <T>{plan.hojas.length === 1 ? "hoja" : "hojas"}</T> · {plan.cortes} <T>cortes</T> · {aprovecha} %</p>
        </div>
        <button type="button" onClick={cerrar} className={`${CHIP} order-2 bg-[#1C2431] text-white hover:bg-[#243045] lg:order-3`} data-testid="sierra-cerrar"><T>Volver</T> ✕</button>
        <div className="order-3 flex w-full gap-2 lg:order-2 lg:w-auto">{campo("disco", "Disco")}{campo("canteo", "Orilla de fábrica")}</div>
      </div>
      {!h ? <p className="p-5 text-[14px]"><T>Este mueble no tiene piezas que quepan en su hoja.</T></p> : (
        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:overflow-hidden">
          <div className="min-h-0 px-3 py-3 lg:overflow-y-auto lg:px-5">
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t("Hojas")}>
              {plan.hojas.map((x, k) => { const lista = (hechos[k] ?? 0) >= x.pasos.length; return (
                <button key={k} type="button" aria-pressed={k === i} onClick={() => setI(k)} className={`${CHIP} ${k === i ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
                  <T>Hoja</T> {k + 1}{lista ? " ✓" : !pagado && k > 0 ? " 🔒" : ""}
                </button>
              ) })}
            </div>
            <p className="m-0 mb-2 text-[13px]"><b className="text-white"><T>{h.grupo}</T></b> · {h.o.largo} × {h.o.ancho} mm{h.de > 1 && <> · <T>hoja</T> {h.n} <T>de</T> {h.de}</>}</p>
            {cerrada ? (
              <div className="rounded-[12px] border border-[#2A3546] bg-[#111821] p-4 text-[14px]" data-testid="sierra-candado">
                <b className="text-white"><T>La primera hoja es gratis.</T></b> <T>Las demás hojas y el plano para imprimir se activan al descargar los archivos de corte, sin otro cobro.</T>
                <button type="button" onClick={cerrar} className="mt-3 block min-h-[48px] w-full rounded-[10px] bg-[#C2560A] px-4 text-[14px] font-bold text-white sm:w-auto"><T>Volver a descargar</T></button>
              </div>
            ) : (
              <>
                <div className="mx-auto overflow-hidden rounded-[6px]" style={{ maxWidth: `min(100%, calc(56dvh * ${h.o.largo / h.o.ancho}))` }} data-testid="sierra-dibujo" dangerouslySetInnerHTML={{ __html: svgHoja(h, paso) }} />
                {paso && texto ? (
                  <div className="mt-4 text-center lg:flex lg:items-center lg:gap-5 lg:text-left">
                    <div className="min-w-0 flex-1" aria-live="polite">
                      <div className="text-[13px] text-[#8A97AB]"><T>Corte</T> {n + 1} <T>de</T> {h.pasos.length} · {texto.titulo}</div>
                      <div className="text-[44px] font-black leading-tight text-white lg:text-[36px]" data-testid="sierra-tope">{paso.tipo === "canteo" ? <><T>Quita</T> {paso.tope} mm</> : <><span className="text-[17px] font-semibold lg:text-[36px] lg:font-black"><T>Tope en</T> </span><span className="block lg:inline">{paso.tope} mm</span></>}</div>
                      <div className="text-[14px]">{texto.detalle}</div>
                      {paso.tipo === "largo" && a.canteo > 0 && <div className="text-[13px] text-[#8A97AB]"><T>Empareja primero la punta de la tira.</T></div>}
                    </div>
                    <button type="button" onClick={() => marcar(i, n + 1)} className="mt-4 min-h-[60px] w-full rounded-[12px] bg-[#C2560A] px-6 text-[18px] font-bold text-white lg:mt-0 lg:w-auto" data-testid="sierra-listo"><T>Listo, siguiente</T> →</button>
                  </div>
                ) : (
                  <div className="mt-4 text-center" data-testid="sierra-terminada">
                    <div className="text-[24px] font-black text-white">✓ <T>Hoja terminada</T></div>
                    {i + 1 < plan.hojas.length && <button type="button" onClick={() => setI(i + 1)} className="mt-3 min-h-[56px] w-full rounded-[12px] bg-[#C2560A] px-6 text-[17px] font-bold text-white sm:w-auto"><T>Seguir con la hoja</T> {i + 2} →</button>}
                  </div>
                )}
                <div className="mt-3 flex justify-between gap-2 text-[13px]">
                  <button type="button" disabled={!n} onClick={() => marcar(i, n - 1)} className="min-h-[44px] font-semibold text-[#C9D2E0] disabled:opacity-40" data-testid="sierra-anterior">← <T>Corte anterior</T></button>
                  <button type="button" aria-expanded={verTodos} onClick={() => setVerTodos(!verTodos)} className="min-h-[44px] font-semibold text-[#C9D2E0] lg:hidden"><T>Ver todos los cortes</T></button>
                </div>
                {verTodos && <div className="lg:hidden">{listaPasos}</div>}
              </>
            )}
            {plan.noCaben.length > 0 && <p className="mt-3 rounded-[8px] bg-[#3A1F12] px-3 py-2 text-[12.5px] text-[#FBD3B5]"><T>No caben en su hoja:</T> {[...new Set(plan.noCaben)].join(", ")}</p>}
            <div className="mt-3 rounded-[10px] border border-[#2A3546] bg-[#111821] px-3 py-2.5 text-[12.5px] leading-snug">
              <b className="text-white"><T>La sierra sólo corta los tableros.</T></b> <T>Los barrenos y las ranuras los haces tú: sus medidas están en «Planos de taller».</T>
              {plan.aMano.length > 0 && <span className="mt-1 block" data-testid="sierra-a-mano"><T>Estas piezas llevan además un recorte a mano:</T> {[...new Set(plan.aMano.map((p) => p.n))].sort((x, y) => x - y).join(", ")}</span>}
              <span className="mt-1 block"><T>Escribe su número en cada pieza al cortarla.</T></span>
            </div>
          </div>
          <aside className="border-[#1F2937] px-3 pb-6 lg:overflow-y-auto lg:border-l lg:py-4">
            <div className="hidden lg:block"><h3 className="m-0 mb-2 text-[14px] font-bold text-white"><T>Cortes de esta hoja</T></h3>{listaPasos}</div>
            <button type="button" onClick={imprimir} disabled={!pagado} className="mt-3 min-h-[48px] w-full rounded-[10px] border border-[#C2560A] px-3 text-[14px] font-bold text-white disabled:opacity-40" data-testid="sierra-pdf"><T>Imprimir o guardar PDF</T></button>
            <span role="status" className="mt-1 block text-[12px] text-[#8A97AB]"><T>{aviso || (pagado ? "" : "Se activa al descargar los archivos de corte.")}</T></span>
          </aside>
        </div>
      )}
    </div>
  )
}
