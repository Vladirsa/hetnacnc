"use client"

// Los tableros propios del taller («Mis materiales») en este navegador y, con sesión, en su cuenta.
// Hay uno solo por página: lo comparten la ventana «Mis materiales», Un mueble y el cuarto completo.
//
// Al cargar este archivo se leen los del navegador y se registran en el motor
// (lib/generador/componentes.ts), para que un diseño guardado con un tablero propio se dibuje con
// su nombre y su color desde el primer momento. Los de la cuenta llegan después y se juntan igual
// que los precios (lib/muebles/preciosCuenta.ts): cada equipo sube sólo lo que cambió.
import { useEffect, useSyncExternalStore } from "react"

import { alCambiarMateriales, registrarMaterialesPropios, versionMateriales } from "@/lib/generador/componentes"
import { PRECIOS_GUARDADOS, leerGuardado } from "@/lib/generador/presupuestoMueble"
import { guardarTallerEnCuenta } from "@/lib/muebles/accionesTaller"
import { type CambiosPrecios, LLAVE_PROPIOS, MAX_PROPIOS, type Propios, type TableroPropio, aMateriales, aTexto, aplicarCambios, deTexto, propioValido, propiosValidos, usarHoja } from "@/lib/muebles/misMateriales"
import { aplicar, diferencia, juntarPrecios } from "@/lib/muebles/preciosCuenta"

import { preciosCambiadosAqui } from "./usePreciosCuenta"
import { type EstadoCuenta, leerCuenta } from "./useTallerCuenta"

const LLAVE_NOTA = "hetna_materiales_cuenta_v1"
/** De qué cuenta son los tableros de este navegador (null: de nadie todavía) y cómo estaban ahí la última vez. */
type Nota = { cuenta: string | null; base: Record<string, string> }

const leerDe = (llave: string): unknown => {
  try {
    return JSON.parse(window.localStorage.getItem(llave) || "null")
  } catch {
    return null
  }
}
function escribir(llave: string, x: unknown): boolean {
  try {
    window.localStorage.setItem(llave, JSON.stringify(x))
    return true
  } catch {
    return false
  }
}
function leerNota(): Nota {
  const n = (leerDe(LLAVE_NOTA) || {}) as Partial<Nota>
  // se revisa igual que lo que llega de la cuenta: un renglón dañado no cuenta
  return { cuenta: typeof n.cuenta === "string" && n.cuenta ? n.cuenta : null, base: aTexto(deTexto(n.base && typeof n.base === "object" ? (n.base as Record<string, string>) : {})) }
}

const VACIO: Propios = {}
let propios: Propios = VACIO
let estado: EstadoCuenta = "leyendo"
const oyentes = new Set<() => void>()
const oir = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
function ponerEstado(e: EstadoCuenta) {
  if (e === estado) return
  estado = e
  oyentes.forEach((f) => f())
}
/** Deja estos tableros como los del taller: el motor los conoce y las pantallas se vuelven a dibujar. */
function poner(p: Propios, guardar: boolean) {
  propios = p
  if (guardar) escribir(LLAVE_PROPIOS, p)
  registrarMaterialesPropios(aMateriales(p))
  oyentes.forEach((f) => f())
}

if (typeof window !== "undefined") {
  poner(propiosValidos(leerDe(LLAVE_PROPIOS)), false)
  // otra pestaña dio de alta o quitó un tablero
  window.addEventListener("storage", (e) => {
    if (e.key === LLAVE_PROPIOS) poner(propiosValidos(leerDe(LLAVE_PROPIOS)), false)
  })
}

/** Trae los de la cuenta (si se pide) y manda lo que cambió aquí hasta que quede igual. */
async function alDia(traer: boolean): Promise<EstadoCuenta> {
  if (traer) {
    const r = await leerCuenta()
    if (!r.ok) return r.sinCuenta ? "sin-cuenta" : "fallo"
    // el servidor todavía no guarda tableros (versión anterior): siguen en el navegador
    if (!r.materiales) return "sin-cuenta"
    const alla = aTexto(propiosValidos(r.materiales)), aqui = aTexto(propios)
    const nuevos = juntarPrecios({ nota: leerNota(), cuenta: r.cuenta, aqui, alla })
    if (Object.keys(diferencia(aqui, nuevos)).length) poner(deTexto(nuevos), true)
    escribir(LLAVE_NOTA, { cuenta: r.cuenta, base: alla } satisfies Nota)
  }
  for (;;) {
    const nota = leerNota()
    if (!nota.cuenta) return "sin-cuenta"
    const cambios = diferencia(nota.base, aTexto(propios))
    if (!Object.keys(cambios).length) return "guardado"
    ponerEstado("guardando")
    const r = await guardarTallerEnCuenta({ cuenta: nota.cuenta, materiales: Object.fromEntries(Object.entries(cambios).map(([id, v]) => [id, v === null ? null : JSON.parse(v)])) })
    if (!r.ok) return r.sinCuenta ? "sin-cuenta" : "fallo"
    if (r.cuenta !== nota.cuenta || !r.materiales) return "fallo"
    // sólo lo que se mandó: si otro equipo cambió algo más, se trae al volver a leer la cuenta
    if (!escribir(LLAVE_NOTA, { cuenta: nota.cuenta, base: aplicar(nota.base, cambios) } satisfies Nota)) return "guardado"
  }
}

// de uno en uno: si algo cambia mientras se habla con la cuenta, se da otra vuelta al terminar
let andando: Promise<void> | null = null
let otraVez = false, otraVezTraer = false
function ponerAlDia(traer: boolean): Promise<void> {
  if (andando) {
    otraVez = true
    otraVezTraer ||= traer
    return andando
  }
  andando = (async () => {
    try {
      let conCuenta = traer
      do {
        conCuenta ||= otraVezTraer
        otraVez = otraVezTraer = false
        ponerEstado(await alDia(conCuenta))
        conCuenta = false
      } while (otraVez)
    } catch {
      ponerEstado("fallo")
    } finally {
      andando = null
    }
  })()
  return andando
}

let primera: Promise<void> | null = null
/** La cuenta ya leída (una vez por página; si no había sesión y pudo haber entrado, se lee otra vez). */
function listos(): Promise<void> {
  if (!primera || (!andando && (estado === "sin-cuenta" || estado === "fallo"))) primera = ponerAlDia(true)
  return primera
}

/** Espera a que terminen de escribir antes de mandar. */
const PAUSA = 900
let espera: ReturnType<typeof setTimeout> | null = null
function cambiaron() {
  if (espera) clearTimeout(espera)
  espera = setTimeout(() => {
    espera = null
    // sin sesión no se pregunta otra vez por cada cambio; lo de aquí se sube al entrar
    if (estado !== "sin-cuenta") void listos().then(() => ponerAlDia(false))
  }, PAUSA)
}

/** Da de alta o corrige un tablero propio. false: no es un tablero válido o ya se llegó al máximo. */
export function guardarPropio(id: string, tablero: TableroPropio): boolean {
  const t = propioValido(tablero)
  if (!t || (!propios[id] && Object.keys(propios).length >= MAX_PROPIOS)) return false
  poner({ ...propios, [id]: t }, true)
  cambiaron()
  return true
}
export function quitarPropio(id: string) {
  if (!propios[id]) return
  const { [id]: _fuera, ...resto } = propios
  poner(resto, true)
  cambiaron()
}

/** Cambia precios desde «Mis materiales»: se guardan donde siempre y las demás pantallas los vuelven a leer. */
export function cambiarPrecios(cambios: CambiosPrecios) {
  if (!Object.keys(cambios).length) return
  escribir(PRECIOS_GUARDADOS, aplicarCambios(leerGuardado<Record<string, unknown>>(PRECIOS_GUARDADOS, {}), cambios))
  preciosCambiadosAqui()
}

/** Marca la hoja de compra de un tablero (`base`: material y grosor). Vale desde ese momento en todas las pantallas. */
export const usarHojaDeCompra = (base: string, hoja: string) => cambiarPrecios(usarHoja(leerGuardado<Record<string, unknown>>(PRECIOS_GUARDADOS, {}), base, hoja))

// ---- la ventana «Mis materiales»: una sola por página, se abre desde cualquier pantalla ----
export type AbrirMateriales = {
  /** claves de precio (material|grosor) de los tableros que lleva el diseño abierto */
  enProyecto?: string[]
  /** pone ese tablero en el diseño; sin esto no sale «Usar en este proyecto» */
  alUsar?: (material: string, grosor: number) => void
  /** cuáles sirven para este diseño (por su grosor) */
  puedeUsar?: (material: string, grosor: number) => boolean
  /** a dónde regresar después de entrar a la cuenta */
  volver?: string
}
let ventana: AbrirMateriales | null = null
const oyentesVentana = new Set<() => void>()
const oirVentana = (f: () => void) => {
  oyentesVentana.add(f)
  return () => void oyentesVentana.delete(f)
}
export function abrirMisMateriales(o: AbrirMateriales = {}) {
  ventana = o
  oyentesVentana.forEach((f) => f())
}
export function cerrarMisMateriales() {
  if (!ventana) return
  ventana = null
  oyentesVentana.forEach((f) => f())
}
export const useVentanaMateriales = (): AbrirMateriales | null => useSyncExternalStore(oirVentana, () => ventana, () => null)

/** Los tableros propios y cómo va su guardado en la cuenta. */
export function useMisMateriales(): { propios: Propios; estado: EstadoCuenta } {
  useEffect(() => void listos(), [])
  return { propios: useSyncExternalStore(oir, () => propios, () => VACIO), estado: useSyncExternalStore(oir, () => estado, () => "leyendo" as EstadoCuenta) }
}

/** Cambia cuando se registran tableros propios: va en las dependencias de lo que se arma con materialDe. */
export function useVersionMateriales(): number {
  return useSyncExternalStore(alCambiarMateriales, versionMateriales, () => 0)
}
