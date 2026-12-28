"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { calcRouter } from "@/lib/calculadora/router"
import { addCamJobToCart } from "@/lib/data/cam"
import type { FresaCam } from "@/lib/data/cam-maquinas"
import { tomarPiezaParaLaboratorio } from "@/lib/generador/aLaboratorio"
import { guardarBase, leerBase } from "@/lib/hetna/base-herramientas"
import { maquinasParaElLaboratorio } from "@/lib/cam/maquinas-ejes"
import { traducirDocumento } from "@/components/hetna/Traductor"
import { usePantallaCompleta } from "@/components/hetna/cam/PantallaCompletaCam"

type TrabajoCreado = {
  type: "hetna-cam:job-created"
  job_id: string
  access_token: string
  review: boolean
}

// El laboratorio es una página estática (public/cam-lab/index.html) dentro de
// un iframe del mismo dominio. Cuando el cliente pide el servicio, el
// laboratorio sube la pieza al backend y avisa aquí con postMessage; este marco
// mete el trabajo al carrito con la sesión del cliente y lo lleva a pagar.
//
// El backend es el mismo dominio (hetnacnc.com/store/... va a Medusa), así que
// no hace falta CORS ni exponer la dirección interna del servidor.
export function MarcoLaboratorio({
  locale,
  publishableKey,
  pantallaCompleta = false,
}: {
  locale: string
  publishableKey: string
  // En el CAM Studio el marco llena la pantalla debajo de su barra (3.5rem)
  pantallaCompleta?: boolean
}) {
  // Con la pantalla completa del CAM las barras de arriba se esconden y el marco toma todo el alto
  const sinBarras = usePantallaCompleta()
  const marco = useRef<HTMLIFrameElement>(null)
  const soltarTraduccion = useRef<(() => void) | null>(null)
  useEffect(() => () => soltarTraduccion.current?.(), [])
  const router = useRouter()
  const t = useT()
  const [src, setSrc] = useState<string | null>(null)
  const [aviso, setAviso] = useState<{ tono: "info" | "error"; texto: string } | null>(null)

  useEffect(() => {
    const backend = window.location.origin
    setSrc(
      `/cam-lab/index.html?backend=${encodeURIComponent(backend)}&key=${encodeURIComponent(publishableKey)}`
    )
  }, [publishableKey])

  useEffect(() => {
    const alRecibir = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== marco.current?.contentWindow) {
        return
      }
      // El laboratorio ya cargó: si un generador del sitio le dejó una pieza (molduras, tallados…), se la entrega
      if ((event.data as { type?: string })?.type === "hetna-cam:ready") {
        const pieza = await tomarPiezaParaLaboratorio()
        if (pieza) {
          setAviso({ tono: "info", texto: `Abriendo ${pieza.nombre} en el laboratorio…` })
          marco.current?.contentWindow?.postMessage({ type: "hetna-cam:load-file", nombre: pieza.nombre, datos: pieza.datos, trabajo: pieza.trabajo }, window.location.origin, [pieza.datos])
          setTimeout(() => setAviso(null), 4000)
        }
        return
      }
      // El laboratorio pide avances y velocidades a la Calculadora CNC del sitio
      const pedido = event.data as { type?: string; id?: number; entrada?: Record<string, unknown> }
      if (pedido?.type === "hetna-cam:calc" && pedido.entrada && typeof pedido.entrada === "object") {
        let respuesta: Record<string, unknown> = { ok: false }
        try {
          const r = calcRouter(pedido.entrada)
          respuesta = { ok: r.faltan.length === 0, datos: r.datos, avisos: r.avisos }
        } catch {}
        marco.current?.contentWindow?.postMessage({ type: "hetna-cam:calc-result", id: pedido.id, ...respuesta }, window.location.origin)
        return
      }
      // La base de herramientas es la misma del CAM 2D: el laboratorio la pide y la guarda por aquí
      const base = event.data as { type?: string; fresas?: unknown }
      if (base?.type === "hetna-cam:tools-get") {
        const r = await leerBase()
        marco.current?.contentWindow?.postMessage({ type: "hetna-cam:tools", fresas: r.datos.fresas, sesion: r.sesion }, window.location.origin)
        return
      }
      // Las máquinas router de la biblioteca del sitio se ven en el laboratorio (solo lectura)
      if (base?.type === "hetna-cam:machines-get") {
        const r = await leerBase()
        marco.current?.contentWindow?.postMessage({ type: "hetna-cam:machines", maquinas: maquinasParaElLaboratorio(r.datos.maquinas) }, window.location.origin)
        return
      }
      if (base?.type === "hetna-cam:tools-save" && Array.isArray(base.fresas)) {
        const r = await leerBase()
        const fresas = (base.fresas as FresaCam[]).filter((f) => f && typeof f === "object" && typeof f.nombre === "string" && Number(f.diametro) > 0).slice(0, 80)
        const aviso = await guardarBase({ ...r.datos, fresas }, r.sesion)
        marco.current?.contentWindow?.postMessage({ type: "hetna-cam:tools-saved", aviso }, window.location.origin)
        return
      }
      const datos = event.data as TrabajoCreado
      if (datos?.type !== "hetna-cam:job-created" || !datos.job_id || !datos.access_token) {
        return
      }
      setAviso({ tono: "info", texto: "Agregando el servicio a tu carrito…" })
      const r = await addCamJobToCart({
        jobId: datos.job_id,
        token: datos.access_token,
        review: Boolean(datos.review),
        countryCode: locale,
      })
      marco.current?.contentWindow?.postMessage(
        { type: "hetna-cam:cart-result", ok: r.ok, error: r.error ?? null },
        window.location.origin
      )
      if (r.ok) {
        router.push(`/${locale}/cart`)
        router.refresh()
      } else {
        setAviso({ tono: "error", texto: r.error ?? "No se pudo agregar al carrito" })
      }
    }
    window.addEventListener("message", alRecibir)
    return () => window.removeEventListener("message", alRecibir)
  }, [locale, router])

  // Salir por un enlace del sitio (otra sección del CAM, la tienda…) quita el marco sin que el navegador avise de nada, y
  // la pieza se perdía. Se pregunta sólo si el laboratorio dice que hay trabajo sin guardar. Cerrar o recargar la pestaña
  // lo avisa el propio laboratorio.
  useEffect(() => {
    const alPulsar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download") || a.origin !== window.location.origin) return
      if (a.pathname === window.location.pathname) return // misma página (un ancla)
      const lab = marco.current?.contentWindow as (Window & { hetnaSinGuardar?: () => boolean; hetnaSalir?: () => void }) | null | undefined
      if (!lab?.hetnaSinGuardar?.()) return
      if (window.confirm(t("Tienes trabajo sin guardar en el laboratorio y se pierde si sales. ¿Salir de todos modos?"))) {
        lab.hetnaSalir?.() // ya contestó: que el navegador no le pregunte otra vez
        return
      }
      e.preventDefault()
      e.stopPropagation()
    }
    // en captura: antes de que el enlace cambie de página
    document.addEventListener("click", alPulsar, true)
    return () => document.removeEventListener("click", alPulsar, true)
  }, [t])

  return (
    <div className={`relative w-full ${pantallaCompleta ? "flex min-h-0 flex-1 flex-col" : ""}`}>
      {aviso && (
        <div
          role="status"
          className={`absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-[10px] px-4 py-2 text-[14px] shadow ${
            aviso.tono === "error" ? "bg-[#FDECEC] text-[#9B1C1C]" : "bg-white text-[#1B1B18]"
          }`}
        >
          <T>{aviso.texto}</T>
        </div>
      )}
      {src ? (
        <iframe
          ref={marco}
          src={src}
          title="Laboratorio CAM 3 y 4 ejes"
          className={`block w-full border-0 bg-[#0F1115] ${sinBarras ? "h-[100dvh] min-h-[560px]" : pantallaCompleta ? "min-h-[480px] flex-1" : "h-[calc(100vh-64px)] min-h-[720px]"}`}
          allow="fullscreen; clipboard-write"
          // En /us (o con EN elegido) el laboratorio se traduce con el diccionario del sitio
          onLoad={() => {
            soltarTraduccion.current?.()
            const doc = marco.current?.contentDocument
            if (doc) soltarTraduccion.current = traducirDocumento(doc)
          }}
        />
      ) : (
        <div className={`flex w-full items-center ${pantallaCompleta ? "h-[calc(100dvh-3.5rem)]" : "h-[720px]"} justify-center bg-[#0F1115] text-[14px] text-[#A5A29A]`}>
          <T>Cargando el laboratorio…</T>
        </div>
      )}
    </div>
  )
}
