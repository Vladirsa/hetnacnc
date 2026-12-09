"use client"
// Ventanas emergentes con una oferta (pedido de Vlado, 29 nov 2026). Cada
// sección de la tienda tiene la suya y todas son ofertas REALES de HETNA (sin
// cuentas regresivas inventadas):
//   bienvenida  tienda y productos   $100 en la primera compra (código BIENVENIDA, compras de $800+)
//   cotizar     inicio y talleres    pieza a la medida: solicitud gratis y propuestas de talleres
//   fundadores  vender / únete       3 meses de Pro gratis y plan Taller a $299 de por vida (cupo limitado)
//   cotizador   calculadora/cotizador Cotizador 14 días gratis, sin tarjeta
//   estudio3d   diseñar              imagen a 3D: la primera del mes gratis
//
// Para no estorbar ni perder posiciones en Google:
//   - nunca al entrar: a los 25 s o al intentar salir (computadora); nunca
//     mientras la persona baja la página: el scroll cuenta como actividad y
//     hay que esperar 5 s quieta (ronda 4: salía al bajar en /talleres);
//   - nunca en los 15 s después de agregar al carrito (tapaba el aviso
//     «Agregado», ronda 4);
//   - en celular sale como hoja abajo (no tapa toda la pantalla);
//   - nunca encima del aviso de cookies: sale 20 s después de contestarlo
//     (prueba con 20 celulares, dic 2026: 17 de 20 vieron las dos capas juntas);
//   - nunca con el menú u otro diálogo abierto, ni justo después de un toque,
//     ni mientras se escribe en un campo (buscador), ni con una búsqueda en la
//     URL (tapaba los resultados); si se abre, el toque que venía en camino no
//     la cierra (prueba 3 con 20 celulares, dic 2026);
//   - una sola por visita y cada oferta máximo una vez cada 7 días;
//   - nunca en carrito, pago, cuenta, registro, paneles, ayuda ni páginas
//     legales; sólo en /mx (la de temporada en cada país).
// NEXT_PUBLIC_OFERTAS_EMERGENTES=off las apaga.
import { T } from "@/components/hetna/i18n/Idioma"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"

import {
  agregadoReciente,
  CLAVE_AGREGADO,
  CLAVE_SESION,
  CLAVE_VISTO,
  DIAS,
  ESPERA_TRAS_AGREGAR_MS,
  hayBusqueda,
  ofertaPara,
  type Oferta,
} from "@/lib/hetna/ofertas-emergentes"

// Tiempo sin tocar ni teclear antes de poder abrirla, y tiempo en que el fondo
// ignora clics recién abierta (el dedo que ya venía bajando no la cierra).
const CALMA_MS = 5000
const GRACIA_FONDO_MS = 600

/** ¿Hay un campo de texto con el cursor dentro? (buscador, formulario) */
const escribiendo = () => {
  const el = document.activeElement as HTMLElement | null
  if (!el || el === document.body) return false
  const tag = el.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable
}

const vistaReciente = (clave: string) => {
  try {
    const t = Number(localStorage.getItem(CLAVE_VISTO(clave)) || 0)
    return Date.now() - t < DIAS * 864e5
  } catch {
    return true
  }
}

const medir = (evento: string, clave: string) => {
  try {
    const w = window as any
    w.gtag?.("event", evento, { oferta: clave })
    w.dataLayer?.push?.({ event: evento, oferta: clave })
  } catch {}
}

export function OfertasEmergentes() {
  const pathname = usePathname() || ""
  const [oferta, setOferta] = useState<Oferta | null>(null)
  const [copiado, setCopiado] = useState(false)
  const mostrada = useRef(false)
  const abiertaEn = useRef(0)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  const cerrar = useCallback(() => {
    if (oferta) medir("oferta_cerrada", oferta.clave)
    setOferta(null)
  }, [oferta])

  useEffect(() => {
    if ((process.env.NEXT_PUBLIC_OFERTAS_EMERGENTES || "").toLowerCase() === "off") return
    const o = ofertaPara(pathname, new Date(), window.location.search)
    if (!o || mostrada.current) return
    try {
      if (sessionStorage.getItem(CLAVE_SESION)) return
    } catch {}
    if (vistaReciente(o.clave)) return

    const inicio = Date.now()
    const celular = window.matchMedia("(max-width: 640px)").matches
    // Ronda 16: en celular seguía tapando la pantalla o el pie (marisol, tomas).
    // En pantallas chicas ya no hay ventana emergente: las ofertas viven en la
    // página (banners y fichas).
    if (celular) return
    const reciente = () => {
      try {
        return agregadoReciente(sessionStorage.getItem(CLAVE_AGREGADO))
      } catch {
        return false
      }
    }
    const mostrar = () => {
      if (mostrada.current) return
      mostrada.current = true
      try {
        sessionStorage.setItem(CLAVE_SESION, o.clave)
        localStorage.setItem(CLAVE_VISTO(o.clave), String(Date.now()))
      } catch {}
      abiertaEn.current = Date.now()
      setOferta(o)
      medir("oferta_vista", o.clave)
      quitar()
    }
    const alSalir = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 0 && Date.now() - inicio > 5000) intentar()
    }
    // Nunca encima de otra capa ni robando un toque (prueba 2 con 20 celulares,
    // dic 2026: 12 de 20 tocaron la oferta sin querer justo al cerrar cookies):
    //   - con el aviso de cookies abierto espera, y sale 20 s DESPUÉS de cerrarlo;
    //   - con el menú del celular u otro diálogo abierto espera;
    //   - si la persona tocó, tecleó o entró a un campo hace menos de 5 s, o
    //     está escribiendo, o hay una búsqueda en la URL, espera (prueba 3).
    let reloj = 0
    let cookiesCerradas = 0
    let ultimoToque = 0
    const alTocar = () => {
      ultimoToque = Date.now()
    }
    // Agregó al carrito: esperar 15 s para no tapar el aviso «Agregado»
    const alAgregar = () => reintentar(ESPERA_TRAS_AGREGAR_MS + 500)
    const reintentar = (ms: number) => {
      window.clearTimeout(reloj)
      reloj = window.setTimeout(intentar, ms)
    }
    const otraCapa = () =>
      !!document.querySelector('input[data-menu-movil]:checked, [role="dialog"][aria-modal="true"], dialog[open]')
    const intentar = () => {
      if (document.querySelector('[data-testid="aviso-cookies"]')) {
        cookiesCerradas = -1 // estaba abierto: contar desde que se cierre
        return reintentar(2000)
      }
      if (cookiesCerradas === -1) cookiesCerradas = Date.now()
      if (cookiesCerradas > 0 && Date.now() - cookiesCerradas < 20000)
        return reintentar(20000 - (Date.now() - cookiesCerradas))
      // Ronda 14: salía justo cuando la persona llegaba al pie a buscar un enlace
      const enElPie = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 700
      // Ronda 15: aunque no estuviera en el pie, salía a media lectura. Si la
      // persona ya bajó, no se interrumpe en esta página.
      if (window.scrollY > 600) return
      if (otraCapa() || escribiendo() || hayBusqueda(window.location.search) || enElPie) return reintentar(4000)
      if (reciente()) return reintentar(ESPERA_TRAS_AGREGAR_MS)
      const calma = Date.now() - ultimoToque
      if (calma < CALMA_MS) return reintentar(CALMA_MS - calma + 50)
      mostrar()
    }
    document.addEventListener("pointerdown", alTocar, { passive: true })
    document.addEventListener("touchstart", alTocar, { passive: true })
    document.addEventListener("keydown", alTocar)
    document.addEventListener("focusin", alTocar)
    reloj = window.setTimeout(intentar, 25000)
    window.addEventListener("scroll", alTocar, { passive: true })
    window.addEventListener("hetna:agregado", alAgregar)
    if (!celular) document.addEventListener("mouseout", alSalir)
    function quitar() {
      window.clearTimeout(reloj)
      document.removeEventListener("pointerdown", alTocar)
      document.removeEventListener("touchstart", alTocar)
      document.removeEventListener("keydown", alTocar)
      document.removeEventListener("focusin", alTocar)
      window.removeEventListener("scroll", alTocar)
      window.removeEventListener("hetna:agregado", alAgregar)
      document.removeEventListener("mouseout", alSalir)
    }
    return quitar
  }, [pathname])

  // Al cambiar de página se cierra
  useEffect(() => {
    setOferta(null)
  }, [pathname])

  useEffect(() => {
    if (!oferta) return
    botonCerrar.current?.focus()
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar()
    document.addEventListener("keydown", tecla)
    return () => document.removeEventListener("keydown", tecla)
  }, [oferta, cerrar])

  if (!oferta) return null

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(oferta.codigo || "")
      setCopiado(true)
      medir("oferta_codigo_copiado", oferta.clave)
    } catch {}
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center" role="presentation">
      <button
        type="button"
        aria-label="Cerrar"
        tabIndex={-1}
        onClick={() => Date.now() - abiertaEn.current > GRACIA_FONDO_MS && cerrar()}
        className="absolute inset-0 bg-[#142033]/55 backdrop-blur-[1px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="oferta-titulo"
        className="relative w-full max-w-[420px] overflow-hidden rounded-t-[22px] bg-[#FBFAF6] shadow-[0_24px_60px_-12px_rgba(20,32,51,0.45)] sm:rounded-[22px]"
      >
        <div className="relative bg-[#C2560A] px-6 pb-6 pt-5 text-white">
          <svg aria-hidden="true" className="absolute -right-6 -top-6 h-32 w-32 opacity-15" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="10" strokeDasharray="12 9" />
            <circle cx="50" cy="50" r="14" fill="currentColor" />
          </svg>
          <button
            ref={botonCerrar}
            type="button"
            onClick={cerrar}
            aria-label="Cerrar"
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/20 text-[20px] leading-none text-white hover:bg-white/30"
          >
            ×
          </button>
          <p className="m-0 text-[12px] font-bold uppercase tracking-[0.12em] text-white/85"><T>{oferta.etiqueta}</T></p>
          <h2 id="oferta-titulo" className="m-0 mt-1 pr-8 text-[28px] font-extrabold leading-[1.1]"><T>{oferta.titulo}</T></h2>
        </div>
        <div className="px-6 pb-6 pt-5">
          <p className="m-0 text-[15px] leading-[1.5] text-[#40403A]"><T>{oferta.texto}</T></p>
          {oferta.codigo && (
            <button
              type="button"
              onClick={copiar}
              className="mt-4 flex w-full items-center justify-between rounded-[12px] border-2 border-dashed border-[#C2560A] bg-white px-4 py-3 text-left"
            >
              <span className="font-mono text-[20px] font-extrabold tracking-[0.08em] text-[#142033]">{oferta.codigo}</span>
              <span className="text-[13px] font-bold text-[#C2560A]">{copiado ? <T>✓ Copiado</T> : <T>Copiar</T>}</span>
            </button>
          )}
          {oferta.nota && <p className="m-0 mt-3 text-[12.5px] text-[#6B6A63]"><T>{oferta.nota}</T></p>}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
            {oferta.liga ? (
              <a
                href={oferta.liga}
                onClick={() => medir("oferta_clic", oferta.clave)}
                className="flex-1 rounded-[12px] bg-[#142033] px-5 py-3 text-center text-[15px] font-bold text-white no-underline hover:bg-[#1f2f4a]"
              >
                <T>{oferta.boton}</T>
              </a>
            ) : (
              <button type="button" onClick={cerrar} className="flex-1 rounded-[12px] bg-[#142033] px-5 py-3 text-[15px] font-bold text-white hover:bg-[#1f2f4a]">
                <T>{oferta.boton}</T>
              </button>
            )}
            <button type="button" onClick={cerrar} className="rounded-[12px] px-5 py-3 text-[14px] font-semibold text-[#6B6A63] hover:text-[#142033]">
              <T>Ahora no</T>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
