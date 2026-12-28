"use client"

// «Costo del material» de Un mueble: cuánto cuesta lo que hay que comprar, con las hojas reales
// del acomodo, y el precio de cada cosa a la mano para cambiarlo. Son las mismas cuentas y los
// mismos precios guardados que usa el Presupuesto PDF (lib/generador/presupuestoMueble.ts).
import Link from "next/link"
import { useParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import { materialReferencia } from "@/lib/generador/hojasFabricar"
import { PRECIOS_GUARDADOS, type RenglonCosto, leerGuardado } from "@/lib/generador/presupuestoMueble"

import { Titulo } from "./PiezasUi"
import { PrecioCliente } from "./PrecioCliente"
import { QueFalta } from "./QueFalta"
import { abrirMisMateriales } from "./useMisMateriales"
import { alCambiarPrecios, preciosCambiadosAqui, useCuentaPrecios } from "./usePreciosCuenta"
import type { EstadoCuenta } from "./useTallerCuenta"

type Precios = Record<string, unknown>
export const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`

/** Los precios del taller: los de este navegador y, con sesión, los de su cuenta. `al` cambia cuando se regresa de otro modo: ahí también se pueden cambiar. */
export function usePrecios(al: string) {
  const [precios, setPrecios] = useState<Precios>({})
  useEffect(() => setPrecios(leerGuardado<Precios>(PRECIOS_GUARDADOS, {})), [al])
  // llegaron de la cuenta o los cambió otra pestaña
  useEffect(() => alCambiarPrecios(() => setPrecios(leerGuardado<Precios>(PRECIOS_GUARDADOS, {}))), [])
  const poner = useCallback((k: string, v: string) => {
    // se lee otra vez: el editor pieza por pieza guarda en el mismo lugar
    const x = { ...leerGuardado<Precios>(PRECIOS_GUARDADOS, {}) }
    if (v.trim()) x[k] = v
    else delete x[k]
    setPrecios(x)
    try {
      window.localStorage.setItem(PRECIOS_GUARDADOS, JSON.stringify(x))
    } catch {
      // sin permiso de guardar: vale mientras la página siga abierta
    }
    // las demás pantallas de esta pestaña (el otro modo, el editor del paso 2) los vuelven a leer: un solo precio en todas
    preciosCambiadosAqui()
  }, [])
  return { precios, poner }
}

export const totalCosto = (rs: RenglonCosto[]) => rs.reduce((s, r) => s + r.importe, 0)
export const sinPrecio = (rs: RenglonCosto[]) => rs.filter((r) => r.origen === "falta").length

/** El precio de HETNA para un tablero sin precio (MDF, fibracel y triplay), sólo como sugerencia. */
function sugerido(r: RenglonCosto): number {
  // la referencia es de la hoja de 1.22 × 2.44: en otra medida (clave con medida) no se sugiere
  if (r.unidad !== "hoja" || r.k.split("|").length > 2) return 0
  const grosor = Number(r.k.split("|")[1])
  const ref = materialReferencia(r.nombre, grosor)
  return ref && ref.unidad === "hoja" && Math.abs(ref.espesor - grosor) <= 1 ? ref.precio : 0
}

function Renglon({ r, poner }: { r: RenglonCosto; poner: (k: string, v: string) => void }) {
  const t = useT()
  const [texto, setTexto] = useState<string | null>(null)
  const ref = r.origen === "falta" ? sugerido(r) : 0
  const unidad = r.unidad === "hoja" ? t(r.cantidad === 1 ? "hoja" : "hojas") : r.unidad === "m" ? "m" : t(r.cantidad === 1 ? "pieza" : "piezas")
  const aplicar = () => {
    if (texto !== null) poner(r.k, texto.replace(/[^\d.,]/g, "").replace(/,(?=\d{3})/g, "").replace(",", "."))
    setTexto(null)
  }
  return (
    <li className="border-t border-white/[0.08] py-2 first:border-t-0">
      <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
        <span className="min-w-0 text-white/85"><T>{r.nombre}</T></span>
        <span className={`shrink-0 font-mono ${r.origen === "falta" ? "text-[#F6B8AE]" : "text-white/90"}`}>{r.origen === "falta" ? t("sin precio") : pesos(r.importe)}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-white/55">
        <span>{r.cantidad} {unidad} ×</span>
        {r.origen === "herraje" ? (
          <span className="font-mono text-white/75">${r.precio}</span>
        ) : (
          <label className="flex items-center gap-0.5">
            $
            <input
              value={texto ?? (r.precio ? String(r.precio) : "")}
              onChange={(e) => setTexto(e.target.value)}
              onBlur={aplicar}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              inputMode="decimal"
              placeholder="0"
              aria-label={`${t("Precio de")} ${t(r.nombre)}`}
              className={`min-h-[36px] w-[84px] rounded-[7px] border bg-white/[0.04] px-2 text-right font-mono text-[16px] text-white outline-none focus:border-[#F07A1A] lg:min-h-[28px] lg:text-[12px] ${r.origen === "falta" ? "border-[#F25C54]/60" : "border-white/15"}`}
            />
          </label>
        )}
        {r.origen === "inicio" && <span className="text-[#FFD98A]"><T>de referencia</T></span>}
        {ref > 0 && (
          <button type="button" onClick={() => poner(r.k, String(ref))} className="min-h-[36px] font-semibold text-[#F7A45C] underline underline-offset-2 lg:min-h-0">
            <T>Usar referencia</T> {pesos(ref)}
          </button>
        )}
      </div>
    </li>
  )
}

export function ListaPrecios({ renglones, poner }: { renglones: RenglonCosto[]; poner: (k: string, v: string) => void }) {
  // lo que no tenía precio al abrir va primero y ahí se queda: que no salte mientras se llenan los precios
  const [primero] = useState(() => new Set(renglones.filter((r) => r.origen === "falta").map((r) => r.k)))
  const orden = [...renglones.filter((r) => primero.has(r.k)), ...renglones.filter((r) => !primero.has(r.k))]
  return <ul className="m-0 list-none p-0">{orden.map((r) => <Renglon key={r.k} r={r} poner={poner} />)}</ul>
}

const NOTA_CUENTA: Record<EstadoCuenta, string> = {
  leyendo: "Sirven para todos tus muebles y para el presupuesto.",
  "sin-cuenta": "Se guardan en este navegador.",
  guardando: "Guardando en tu cuenta…",
  guardado: "Guardados en tu cuenta: salen en cualquier equipo donde entres.",
  fallo: "No se pudo llegar a tu cuenta. Quedaron en este navegador y se vuelve a intentar al abrir.",
}

export function CostoMueble({ renglones, poner, abierto, alAbrir, enProyecto, cotizar, metros = 0 }: { /** lo que mide el mueble de ancho, en metros */ metros?: number;  renglones: RenglonCosto[]; poner: (k: string, v: string) => void; abierto: boolean; alAbrir: (v: boolean) => void; /** los tableros del mueble (claves de precio), para «Mis materiales» */ enProyecto?: string[]; /** qué se cotiza en el Cotizador: con esto sale el botón «Cotizar» */ cotizar?: { nombre: string; detalle: string; pendiente?: string } }) {
  const cuenta = useCuentaPrecios()
  const { locale } = useParams<{ locale: string }>()
  if (!renglones.length) return null
  const faltan = sinPrecio(renglones)
  const base = { muebles: 1, metros, metrosCubierta: 0 }
  return (
    <section id="costo-material" className="flex scroll-mt-28 flex-col gap-1.5" data-testid="costo-mueble">
      <QueFalta renglones={renglones} material={totalCosto(renglones)} poner={poner} base={base} problemas={cotizar?.pendiente ? [{ nombre: "Avisos del mueble", detalle: cotizar.pendiente }] : []} bien={cotizar?.pendiente ? [] : [{ nombre: "Medidas y piezas", detalle: cotizar?.detalle }]} revisar={() => alAbrir(true)} />
      <div className="flex items-baseline justify-between gap-3 [&>h2]:mb-0">
        <Titulo>Costo del material</Titulo>
        <span className="font-mono text-[16px] font-bold text-[#F07A1A]">{pesos(totalCosto(renglones))}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-expanded={abierto} onClick={() => alAbrir(!abierto)} className="min-h-[40px] flex-1 whitespace-nowrap rounded-[9px] border border-white/15 px-3 text-[12px] font-semibold text-white/85 transition hover:border-white/40 lg:min-h-[34px]">
          <T>{abierto ? "Ocultar precios" : "Ver y cambiar precios"}</T> {abierto ? "▴" : "▾"}
        </button>
        <button type="button" onClick={() => abrirMisMateriales({ enProyecto, volver: `/${locale}/cam/muebles?modo=guiado` })} className="min-h-[40px] flex-1 whitespace-nowrap rounded-[9px] border border-white/15 px-3 text-[12px] font-semibold text-white/85 transition hover:border-white/40 lg:min-h-[34px]" data-testid="costo-mis-materiales">
          <T>Mis materiales</T>
        </button>
      </div>
      {abierto && (
        <>
          <ListaPrecios renglones={renglones} poner={poner} />
          <p role="status" data-testid="precios-cuenta" className={`m-0 text-[12px] leading-snug ${cuenta === "fallo" ? "text-[#F6B8AE]" : "text-white/75"}`}>
            <T>{NOTA_CUENTA[cuenta]}</T>{" "}
            {cuenta === "sin-cuenta" && <Link href={`/${locale}/login?volver=${encodeURIComponent(`/${locale}/cam/muebles?modo=guiado`)}`} className="font-semibold text-[#F7A45C] underline underline-offset-2"><T>Entra a tu cuenta para no perderlos</T></Link>}
          </p>
          <p className="m-0 text-[11px] leading-snug text-white/55"><T>Pon los precios una vez: sirven para todos tus muebles y para el presupuesto. No incluye corte, mano de obra ni IVA.</T> <T>{LEYENDA_REFERENCIA}</T></p>
        </>
      )}
      <PrecioCliente material={totalCosto(renglones)} faltan={faltan} base={base} cotizar={cotizar && { ...cotizar, locale, alFaltar: () => document.querySelector<HTMLInputElement>("[data-testid=costo-mueble] [data-testid=que-falta] [data-falta] input")?.focus() }} />
    </section>
  )
}
