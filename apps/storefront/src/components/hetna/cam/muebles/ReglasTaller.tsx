"use client"

// «Reglas de mi taller» (Un mueble → Herrajes): las medidas que cada taller ajusta a su
// forma de trabajar. Se guardan en este navegador y, con sesión, en su cuenta (useTallerCuenta.ts).
// Cada una tiene mínimo y máximo: fuera de ahí el mueble dejaría de armar bien.
import { useCallback, useEffect, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import Link from "next/link"

import { GRUESO_CANTO } from "@/lib/generador/descuentoCanto"
import { LIMITES_REGLAS, REGLAS_TALLER_INICIO, type ReglasTaller, reglasValidas } from "@/lib/generador/reglasTaller"

import { type EstadoCuenta, useReglasEnCuenta } from "./useTallerCuenta"

export const LLAVE_REGLAS = "hetna_reglas_taller_v1"
/** Separación de corte entre piezas en la hoja (fresa de 6.35 mm + 2 mm): es del acomodo, no del mueble. */
export const SEPARACION_CORTE = { inicio: 8.35, min: 5, max: 14, paso: 0.25 }

export type ReglasGuardadas = ReglasTaller & { separacionCorte: number; gruesoCanto: number }
const INICIO: ReglasGuardadas = { ...REGLAS_TALLER_INICIO, separacionCorte: SEPARACION_CORTE.inicio, gruesoCanto: GRUESO_CANTO.inicio }

// las dos son del corte, no del mueble: cambiarlas no cobra otra vez un diseño ya pagado
const enLimite = (x: unknown, l: { inicio: number; min: number; max: number }) => {
  const n = Number(x ?? NaN)
  return Number.isFinite(n) ? Math.round(Math.max(l.min, Math.min(l.max, n)) * 100) / 100 : l.inicio
}
const validas = (r: unknown): ReglasGuardadas => {
  const o = (r && typeof r === "object" ? r : {}) as Partial<ReglasGuardadas>
  return { ...reglasValidas(o), separacionCorte: enLimite(o.separacionCorte, SEPARACION_CORTE), gruesoCanto: enLimite(o.gruesoCanto, GRUESO_CANTO) }
}

function leer(): ReglasGuardadas {
  try {
    return validas(JSON.parse(window.localStorage.getItem(LLAVE_REGLAS) || "{}"))
  } catch {
    return INICIO
  }
}

/** Las reglas del taller: las de este navegador o, con sesión, las de su cuenta. Antes de leerlas (y en el servidor) valen las de inicio. */
export function useReglasTaller() {
  const [reglas, setReglas] = useState<ReglasGuardadas>(INICIO)
  useEffect(() => {
    setReglas(leer())
    const alCambiar = (e: StorageEvent) => {
      if (e.key === LLAVE_REGLAS) setReglas(leer())
    }
    window.addEventListener("storage", alCambiar)
    return () => window.removeEventListener("storage", alCambiar)
  }, [])
  const poner = useCallback((r: unknown) => {
    const ok = validas(r)
    setReglas(ok)
    try {
      window.localStorage.setItem(LLAVE_REGLAS, JSON.stringify(ok))
    } catch {
      // sin permiso de guardar: valen mientras la página siga abierta
    }
  }, [])
  const { estado, cambiaron } = useReglasEnCuenta({ leer, aplicar: poner, inicio: INICIO })
  const guardar = useCallback((r: ReglasGuardadas) => {
    poner(r)
    cambiaron()
  }, [poner, cambiaron])
  return { reglas, guardar, cuenta: estado }
}

const NOTA_CUENTA: Record<EstadoCuenta, string> = {
  leyendo: "Valen para todos tus muebles de «Un mueble».",
  "sin-cuenta": "Se guardan en este navegador y valen para todos tus muebles de «Un mueble».",
  guardando: "Guardando en tu cuenta…",
  guardado: "Guardadas en tu cuenta: valen en cualquier equipo donde entres.",
  fallo: "No se pudo llegar a tu cuenta. Quedaron en este navegador y se vuelve a intentar al abrir.",
}

const FILAS: { k: keyof ReglasGuardadas; nombre: string; nota: string }[] = [
  { k: "holguraFrentes", nombre: "Holgura de puertas y frentes", nota: "Luz a la orilla del mueble; entre dos frentes va 1 mm más." },
  { k: "holguraCorredera", nombre: "Holgura de corredera (por lado)", nota: "Lo que pide tu corredera entre el cajón y el costado." },
  { k: "orillaCazoleta", nombre: "Cazoleta a la orilla", nota: "Del centro del barreno de 35 mm a la orilla de la puerta." },
  { k: "holguraRepisa", nombre: "Juego de repisa movible (por lado)", nota: "Para que la repisa entre y salga sin forzar." },
  { k: "separacionCorte", nombre: "Separación entre piezas en la hoja", nota: "El diámetro de tu fresa más 2 mm." },
  { k: "gruesoCanto", nombre: "Descontar el grueso del canto", nota: "En 0 se corta a medida final. Con canto de 1 o 2 mm, la pieza se corta más chica en cada orilla que lo lleva." },
]

export function ReglasDelTaller({ reglas, guardar, cuenta, locale }: { reglas: ReglasGuardadas; guardar: (r: ReglasGuardadas) => void; cuenta: EstadoCuenta; locale: string }) {
  const t = useT()
  const [abierto, setAbierto] = useState(false)
  const cambiadas = FILAS.filter((f) => reglas[f.k] !== INICIO[f.k]).length
  const limite = (k: keyof ReglasGuardadas) => (k === "separacionCorte" ? SEPARACION_CORTE : k === "gruesoCanto" ? GRUESO_CANTO : LIMITES_REGLAS[k])
  const mover = (k: keyof ReglasGuardadas, d: number) => {
    const l = limite(k)
    guardar({ ...reglas, [k]: Math.round(Math.max(l.min, Math.min(l.max, reglas[k] + d * l.paso)) * 100) / 100 })
  }
  const boton = "grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[8px] border border-white/15 text-[18px] text-white/80 transition hover:border-[#F07A1A] hover:text-white disabled:opacity-30"
  return (
    <section>
      <button type="button" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
          <T>Reglas de mi taller</T>
        </span>
        <span className="font-mono text-[11px] text-white/50">
          {cambiadas > 0 ? `${cambiadas} ${t(cambiadas === 1 ? "cambiada" : "cambiadas")}` : t("de fábrica")} {abierto ? "▴" : "▾"}
        </span>
      </button>
      {abierto && (
        <div className="mt-1 flex flex-col gap-3">
          {FILAS.map((f) => {
            const l = limite(f.k), v = reglas[f.k]
            return (
              <div key={f.k}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] leading-snug text-white/75">
                    <T>{f.nombre}</T>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <button type="button" className={boton} onClick={() => mover(f.k, -1)} disabled={v <= l.min} aria-label={`${t("Bajar")} ${t(f.nombre)}`}>−</button>
                    <span className={`w-[58px] text-center font-mono text-[13px] ${v !== INICIO[f.k] ? "text-[#F07A1A]" : "text-white"}`}>{v} mm</span>
                    <button type="button" className={boton} onClick={() => mover(f.k, 1)} disabled={v >= l.max} aria-label={`${t("Subir")} ${t(f.nombre)}`}>+</button>
                  </span>
                </div>
                <p className="m-0 mt-0.5 text-[11px] leading-snug text-white/40">
                  <T>{f.nota}</T> <span className="font-mono">{l.min}–{l.max} mm</span>
                </p>
              </div>
            )
          })}
          <p className="m-0 text-[11px] leading-snug text-white/45" aria-live="polite" data-testid="reglas-cuenta">
            <T>{NOTA_CUENTA[cuenta]}</T>
            {cuenta === "sin-cuenta" && (
              <>
                {" "}
                <Link href={`/${locale}/login?volver=${encodeURIComponent(`/${locale}/cam/muebles?modo=guiado`)}`} className="underline">
                  <T>Entra a tu cuenta para no perderlas</T>
                </Link>
              </>
            )}
          </p>
          {cambiadas > 0 && (
            <button type="button" onClick={() => guardar(INICIO)} className="min-h-[36px] self-start rounded-[8px] border border-white/15 px-3 text-[12px] text-white/75 transition hover:border-white/40">
              <T>Volver a las de fábrica</T>
            </button>
          )}
        </div>
      )}
    </section>
  )
}
