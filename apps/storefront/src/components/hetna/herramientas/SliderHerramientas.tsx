"use client"

// Carrusel de la portada de /herramientas-cnc: enseña la calculadora y el
// cotizador con capturas reales. Avanza solo cada 6 s (se pausa al pasar el
// mouse o al tocar) y se puede cambiar con los puntos o las flechas.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"
import Image from "@/lib/imagenes/Imagen"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

type Diapositiva = {
  etiqueta: string
  titulo: string
  texto: string
  boton: { texto: string; href: string }
  imagen: { src: string; ancho: number; alto: number; alt: string; telefono?: boolean }
  acento: string
}

// Ronda 6: el área de la imagen tiene alto fijo; antes el teléfono del
// cotizador (más alto) empujaba y tapaba el contenido al cambiar de diapositiva.
const DIAPOSITIVAS: Diapositiva[] = [
  {
    etiqueta: "CAM Studio 2D · generador de G-code gratis",
    titulo: "De tu DXF a G-code listo para tu router, en el navegador",
    texto: "Sube tu dibujo, elige la fresa y la profundidad, y calcula gratis sin cuenta. Descargar el G-code pide tu cuenta gratis: 5 programas al mes. Sin instalar nada.",
    boton: { texto: "Abrir CAM Studio", href: "/cam/subir" },
    imagen: { src: "/productos/cam/servicio-cam-3-ejes.jpg", ancho: 1080, alto: 1080, alt: "CAM Studio 2D de HETNA, generador de G-code gratis para router CNC" },
    acento: "#7C3AED",
  },
  {
    etiqueta: "Calculadora CNC profesional · gratis",
    titulo: "RPM, avance y pasadas exactas para tu router",
    texto: "Elige tu máquina, el material y la fresa. Te dice si tu spindle aguanta, cuánto se flexiona la fresa y cómo no quemar el MDF.",
    boton: { texto: "Abrir la calculadora", href: "/calculadora-cnc" },
    imagen: { src: "/img/herramientas/calculadora-router.jpg", ancho: 1920, alto: 1200, alt: "Calculadora CNC de HETNA con RPM, avance y profundidad por pasada para router" },
    acento: "#F07A1A",
  },
  {
    etiqueta: "Láser CO₂, fibra, plasma e impresión 3D",
    titulo: "Velocidad y potencia para tu láser, del K40 al de 300 W",
    texto: "Velocidad de corte, potencia, foco, kerf y el espesor máximo que alcanza tu tubo. También fibra, UV, plasma e impresión 3D.",
    boton: { texto: "Calcular mi láser", href: "/calculadora-cnc" },
    imagen: { src: "/img/herramientas/calculadora-laser.jpg", ancho: 1920, alto: 1200, alt: "Calculadora de láser CO₂ de HETNA con velocidad de corte, potencia y kerf" },
    acento: "#0EA5E9",
  },
  {
    etiqueta: "App HETNA Cotizador para talleres",
    titulo: "Cotiza en segundos y manda el precio por WhatsApp",
    texto: "Sube el DXF, la app mide el corte, calcula material, tiempo y tu utilidad, y te da tres precios. El cliente recibe el mensaje y el PDF.",
    boton: { texto: "Conocer el cotizador", href: "/servicios/cotizador-cnc" },
    imagen: { src: "/img/herramientas/cotizador-precio.jpg", ancho: 780, alto: 1560, alt: "App HETNA Cotizador mostrando precios económico, estándar y express", telefono: true },
    acento: "#19B374",
  },
]

export function SliderHerramientas() {
  const [i, setI] = useState(0)
  const [pausa, setPausa] = useState(false)
  const n = DIAPOSITIVAS.length

  // Ronda 5 (Lupita): con "reducir movimiento" el carrusel no avanza solo.
  const [quieto, setQuieto] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)")
    // Ronda 9 (Sam, /us): en celular el carrusel seguía cambiando entre la
    // captura y el toque, y "Open CAM Studio" terminaba en la calculadora. En
    // pantallas táctiles ya no avanza solo; se cambia con flechas o puntos.
    const tactil = window.matchMedia?.("(hover: none)")?.matches ?? false
    if (tactil) { setQuieto(true); return }
    if (!mq) return
    setQuieto(mq.matches)
    const f = () => setQuieto(mq.matches)
    mq.addEventListener?.("change", f)
    return () => mq.removeEventListener?.("change", f)
  }, [])

  const detenido = useRef(false)
  // Ronda 7 (Sam, /us): el carrusel cambió de diapositiva justo al tocar "Open CAM
  // Studio" y abrió la calculadora. Ahora se detiene en cuanto la persona desplaza
  // la página o toca cualquier cosa, y un toque que llega justo después de un
  // cambio automático no abre el enlace nuevo.
  useEffect(() => {
    const parar = () => {
      detenido.current = true
      setPausa(true)
    }
    window.addEventListener("scroll", parar, { passive: true, once: true })
    window.addEventListener("pointerdown", parar, { passive: true, once: true })
    return () => {
      window.removeEventListener("scroll", parar)
      window.removeEventListener("pointerdown", parar)
    }
  }, [])
  const cambioAuto = useRef(0)

  useEffect(() => {
    if (pausa || quieto) return
    const t = setTimeout(() => {
      cambioAuto.current = Date.now()
      setI((x) => (x + 1) % n)
    }, 6000)
    return () => clearTimeout(t)
  }, [i, pausa, quieto, n])

  const d = DIAPOSITIVAS[i]

  return (
    <div
      className="relative"
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => { if (!detenido.current) setPausa(false) }}
      onTouchStart={() => setPausa(true)}
      onPointerDown={() => setPausa(true)}
      onFocusCapture={() => setPausa(true)}
      aria-roledescription="carrusel"
    >
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div key={`t${i}`} className="animate-[aparecer_.5s_ease] motion-reduce:animate-none">
          <span className="inline-block rounded-full px-3 py-1 text-[12px] font-extrabold uppercase tracking-wide" style={{ background: `${d.acento}22`, color: d.acento }}>
            <T>{d.etiqueta}</T>
          </span>
          <h2 className="m-0 mt-4 text-[30px] font-extrabold leading-[1.08] text-white lg:text-[44px]"><T>{d.titulo}</T></h2>
          <p className="m-0 mt-4 max-w-[560px] text-[16px] leading-relaxed text-white/70"><T>{d.texto}</T></p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <LocalizedClientLink
              href={d.boton.href}
              onClickCapture={(ev: React.MouseEvent) => {
                if (Date.now() - cambioAuto.current < 800) {
                  ev.preventDefault()
                  ev.stopPropagation()
                }
              }}
              className="rounded-[12px] px-6 py-3.5 text-[15.5px] font-extrabold text-white shadow-lg hover:brightness-110"
              style={{ background: d.acento }}
            >
              <T>{d.boton.texto}</T> →
            </LocalizedClientLink>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Anterior"
                onClick={() => setI((x) => (x - 1 + n) % n)}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-[18px] text-white/80 hover:border-white/40"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Siguiente"
                onClick={() => setI((x) => (x + 1) % n)}
                className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-[18px] text-white/80 hover:border-white/40"
              >
                ›
              </button>
            </div>
          </div>
          <div className="mt-6 flex gap-1" role="tablist" aria-label="Diapositivas">
            {DIAPOSITIVAS.map((x, k) => (
              <button
                key={x.titulo}
                type="button"
                role="tab"
                aria-selected={k === i}
                aria-label={x.etiqueta}
                onClick={() => setI(k)}
                className="flex h-8 min-w-[32px] items-center justify-center"
              >
                {/* el punto se ve chico, pero el área para tocar es de 32 px */}
                <span className="block h-2.5 rounded-full transition-all" style={{ width: k === i ? 36 : 16, background: k === i ? d.acento : "rgba(255,255,255,0.35)" }} />
              </button>
            ))}
          </div>
        </div>

        <div key={`i${i}`} className="relative flex h-[340px] items-center justify-center overflow-hidden animate-[aparecer_.6s_ease] motion-reduce:animate-none lg:h-[460px]">
          <div className="pointer-events-none absolute inset-6 rounded-full opacity-50 blur-3xl" style={{ background: d.acento }} aria-hidden="true" />
          {d.imagen.telefono ? (
            <div className="relative w-[150px] rounded-[38px] border-[10px] border-[#1C2230] bg-[#1C2230] shadow-2xl lg:w-[205px]">
              <Image src={d.imagen.src} alt={d.imagen.alt} width={d.imagen.ancho} height={d.imagen.alto} className="h-auto w-full rounded-[28px]" priority={i === 0} sizes="270px" />
            </div>
          ) : (
            <div className="relative w-full overflow-hidden rounded-[14px] border border-white/10 bg-[#1C2230] shadow-2xl">
              <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
                <span className="ml-3 truncate rounded-md bg-white/5 px-3 py-0.5 text-[11px] text-white/50">hetnacnc.com{d.boton.href}</span>
              </div>
              <Image src={d.imagen.src} alt={d.imagen.alt} width={d.imagen.ancho} height={d.imagen.alto} className="h-auto max-h-[280px] w-full object-cover object-top lg:max-h-[400px]" priority={i === 0} sizes="(min-width: 1024px) 640px, 100vw" />
            </div>
          )}
        </div>
      </div>
      <style>{`@keyframes aparecer{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}`}</style>
    </div>
  )
}
