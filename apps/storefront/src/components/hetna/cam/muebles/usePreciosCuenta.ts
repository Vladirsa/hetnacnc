"use client"

// Lleva los precios del material a la cuenta del cliente y los trae de regreso en cualquier
// equipo (lib/muebles/preciosCuenta.ts). Sin sesión no hace nada: siguen en este navegador.
//
// Hay uno solo por página: lo comparten «Costo del material» de Un mueble y el editor pieza por
// pieza (GeneradorTableros), que lee los precios al abrir y los guarda completos cada vez. Por
// eso, con el editor abierto sólo se sube lo que cambie; lo de la cuenta se trae antes de
// abrirlo (generador/GeneradorConPrecios.tsx) o después de cerrarlo.
import { useEffect, useSyncExternalStore } from "react"

import { PRECIOS_GUARDADOS, PRESUPUESTO_GUARDADO } from "@/lib/generador/presupuestoMueble"
import { guardarTallerEnCuenta } from "@/lib/muebles/accionesTaller"
import { LLAVE_NOTA_PRECIOS, type NotaPrecios, type Precios, aplicar, diferencia, notaPreciosValida, preciosValidos } from "@/lib/muebles/preciosCuenta"
import { juntarConVenta, separar, ventaACuenta, ventaDeCuenta } from "@/lib/muebles/ventaCuenta"

import { type EstadoCuenta, leerCuenta } from "./useTallerCuenta"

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
/** Los precios del material y, con claves «v:», la mano de obra y la ganancia (lib/muebles/ventaCuenta.ts). */
const leer = (): Precios => ({ ...separar(preciosValidos(leerDe(PRECIOS_GUARDADOS))).precios, ...ventaACuenta(leerDe(PRESUPUESTO_GUARDADO)) })
function escribirTodo(p: Precios): boolean {
  const { precios, venta } = separar(p)
  const presupuesto = leerDe(PRESUPUESTO_GUARDADO)
  // sólo se toca el presupuesto si cambia algo de lo que viaja
  if (Object.keys(diferencia(ventaACuenta(presupuesto), venta)).length && !escribir(PRESUPUESTO_GUARDADO, ventaDeCuenta(presupuesto, venta))) return false
  return escribir(PRECIOS_GUARDADOS, precios)
}
const leerNota = () => notaPreciosValida(leerDe(LLAVE_NOTA_PRECIOS))
const ponerNota = (n: NotaPrecios) => escribir(LLAVE_NOTA_PRECIOS, n)

let estado: EstadoCuenta = "leyendo"
const alEstado = new Set<() => void>()
const alPrecios = new Set<() => void>()
function ponerEstado(e: EstadoCuenta) {
  if (e === estado) return
  estado = e
  alEstado.forEach((f) => f())
}

let editores = 0
let ultima = 0

/** Pone aquí los precios de la cuenta. No hace nada si el editor está abierto (tiene su copia). */
function recibir(cuenta: string, alla: Precios) {
  const aqui = leer()
  const nuevos = juntarConVenta({ nota: leerNota(), cuenta, aqui, alla })
  if (Object.keys(diferencia(aqui, nuevos)).length) {
    if (!escribirTodo(nuevos)) return
    alPrecios.forEach((f) => f())
  }
  ponerNota({ cuenta, base: alla })
}

/** Manda lo que cambió aquí hasta que la cuenta quede igual. */
async function subir(): Promise<EstadoCuenta> {
  for (;;) {
    const nota = leerNota()
    if (!nota.cuenta) return "sin-cuenta"
    const cambios = diferencia(nota.base, leer())
    if (!Object.keys(cambios).length) return "guardado"
    ponerEstado("guardando")
    const r = await guardarTallerEnCuenta({ cuenta: nota.cuenta, precios: cambios })
    if (!r.ok) return r.sinCuenta ? "sin-cuenta" : "fallo"
    if (r.cuenta !== nota.cuenta || !r.precios) return "fallo"
    // sólo lo que se mandó: si otro equipo cambió algo más, se trae al volver a leer la cuenta
    if (!ponerNota({ cuenta: nota.cuenta, base: aplicar(nota.base, cambios) })) return "guardado"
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
        if (conCuenta) {
          ultima = Date.now()
          const r = await leerCuenta()
          if (!r.ok) return ponerEstado(r.sinCuenta ? "sin-cuenta" : "fallo")
          // el servidor todavía no guarda precios (versión anterior): siguen en el navegador
          if (!r.precios) return ponerEstado("sin-cuenta")
          if (!editores) recibir(r.cuenta, preciosValidos(r.precios))
          // con el editor abierto y precios de otra cuenta no se sube nada
          else if (leerNota().cuenta !== r.cuenta) return ponerEstado("fallo")
          conCuenta = false
        }
        ponerEstado(await subir())
      } while (otraVez)
    } catch {
      ponerEstado("fallo")
    } finally {
      andando = null
    }
  })()
  return andando
}

/** Al volver a la pestaña se revisa si en otro equipo cambiaron los precios, a lo más cada tanto. */
const REVISAR_CADA = 20_000

let primera: Promise<void> | null = null
/** La cuenta ya leída. Si pasó un rato, o no había sesión y pudo haber entrado, se lee otra vez. */
export function preciosListos(): Promise<void> {
  const hace = Date.now() - ultima
  const vieja = !editores && !andando && hace > (estado === "sin-cuenta" || estado === "fallo" ? 3000 : REVISAR_CADA)
  if (!primera || vieja) primera = ponerAlDia(true)
  return primera
}

/** Espera a que dejen de teclear antes de mandar. */
const PAUSA = 900
let espera: ReturnType<typeof setTimeout> | null = null
/** Avisar después de guardar en el navegador: se manda a la cuenta en un momento. */
export function preciosCambiaron() {
  if (espera) clearTimeout(espera)
  espera = setTimeout(() => {
    espera = null
    // sin sesión no se pregunta otra vez por cada tecla; lo cambiado se sube al entrar
    if (estado !== "sin-cuenta") void preciosListos().then(() => ponerAlDia(false))
  }, PAUSA)
}

/** Otra pantalla de esta misma pestaña cambió los precios («Mis materiales»): las demás los vuelven a leer y se mandan a la cuenta. */
export function preciosCambiadosAqui() {
  alPrecios.forEach((f) => f())
  preciosCambiaron()
}

/** El editor pieza por pieza se abrió: mientras, no se le cambian los precios por debajo. */
export function editorAbierto(): () => void {
  editores++
  // también la mano de obra y la ganancia, que el editor guarda en su presupuesto
  const foto = () => JSON.stringify(leer())
  let visto = foto()
  const revisar = () => {
    // el editor guarda después de su propio evento
    setTimeout(() => {
      const ahora = foto()
      if (ahora === visto) return
      visto = ahora
      preciosCambiaron()
    }, 0)
  }
  document.addEventListener("input", revisar)
  document.addEventListener("click", revisar)
  return () => {
    document.removeEventListener("input", revisar)
    document.removeEventListener("click", revisar)
    editores--
    if (estado !== "sin-cuenta") void ponerAlDia(true)
  }
}

export function alCambiarPrecios(f: () => void): () => void {
  alPrecios.add(f)
  void preciosListos()
  const otraPestana = (e: StorageEvent) => {
    if (e.key === PRECIOS_GUARDADOS) f()
  }
  const alVolver = () => {
    if (document.visibilityState === "visible" && !editores && Date.now() - ultima > REVISAR_CADA) void ponerAlDia(true)
  }
  window.addEventListener("storage", otraPestana)
  document.addEventListener("visibilitychange", alVolver)
  return () => {
    alPrecios.delete(f)
    window.removeEventListener("storage", otraPestana)
    document.removeEventListener("visibilitychange", alVolver)
  }
}

const oir = (f: () => void) => {
  alEstado.add(f)
  return () => void alEstado.delete(f)
}
export function useCuentaPrecios(): EstadoCuenta {
  useEffect(() => void preciosListos(), [])
  return useSyncExternalStore(oir, () => estado, () => "leyendo")
}
