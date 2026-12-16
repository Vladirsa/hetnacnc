"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import { medidaMm, pulgadasAMm } from "@/lib/hetna/pulgadas"

import { useFormularioGuardado } from "@/lib/hetna/useFormularioGuardado"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { Calculadora, Campo, Entrada, Medidor, Resultado } from "@/lib/calculadora/comun"
import { PROCESOS, procesoPorId } from "@/lib/calculadora"
import { ESPESOR_TIPICO } from "@/lib/calculadora/router"
import type { HttpTypes } from "@medusajs/types"
import { ProductCard } from "@/components/organisms/ProductCard/ProductCard"
import { searchProducts } from "@/lib/data/products"
import { getProductPrice } from "@/lib/helpers/get-product-price"

// Calculadora CNC profesional: la interfaz se arma a partir de la descripción
// de cada calculadora (campos + función). Lo único que vive aquí es el
// formulario, el perfil "Mi máquina" (localStorage) y la presentación.

const NARANJA = "#C2560A"
const clavePerfil = (proceso: string) => `hetna-calc-maquina-${proceso}`

const valoresIniciales = (c: Calculadora): Entrada => {
  const e: Entrada = {}
  for (const f of c.campos) if (f.inicial !== undefined) e[f.k] = f.inicial
  return e
}

// Ronda 5: los campos en mm aceptan pulgadas (1/4", 0.25in) y se convierten.
const normalizarPulgadas = (c: Calculadora, e: Entrada): Entrada => {
  const sig = { ...e }
  for (const f of c.campos) {
    if (f.unidad !== "mm" || f.tipo === "opcion") continue
    const mm = pulgadasAMm(e[f.k])
    if (mm !== null) sig[f.k] = mm
  }
  return sig
}

const visible = (f: Campo, e: Entrada) => {
  if (!f.si) return true
  const v = String(e[f.si.k] ?? "")
  return Array.isArray(f.si.v) ? f.si.v.includes(v) : f.si.v === v
}

const CampoInput = ({ f, valor, cambiar }: { f: Campo; valor: unknown; cambiar: (v: string) => void }) => {
  const grupos = useMemo(() => {
    if (f.tipo !== "opcion" || !f.opciones) return null
    const conGrupo = f.opciones.some((o) => o.grupo)
    if (!conGrupo) return null
    const m = new Map<string, typeof f.opciones>()
    for (const o of f.opciones) {
      const g = o.grupo || "Otros"
      if (!m.has(g)) m.set(g, [])
      m.get(g)!.push(o)
    }
    return [...m.entries()]
  }, [f])
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
    <label className="flex flex-col gap-1.5 min-w-0">
      <span className="text-[15px] font-semibold leading-snug text-[#2B2B26]">
        <T>{f.etiqueta}</T>
        {f.req && <span className="text-[#C2560A]"> *</span>}
      </span>
      {f.k === "diametro" && (
        <span className="flex flex-wrap gap-2 scroll-mb-28" data-testid="diametro-pulgadas">
          {["1/8\"", "1/4\"", "1/2\""].map((p) => (
            <button key={p} type="button" onClick={(ev) => { ev.preventDefault(); cambiar(p) }} className={`min-h-[44px] shrink-0 rounded-full border px-4 text-[15px] font-semibold ${String(valor) === p ? "border-[#C2560A] bg-[#FFF3EA] text-[#C2560A]" : "border-[#DEDACF] bg-white text-[#40403A]"}`}>{p}</button>
          ))}
        </span>
      )}
      {f.tipo === "opcion" ? (
        <span className="flex min-h-[54px] items-center rounded-[12px] border-[1.5px] border-[#CFCBBF] bg-white transition focus-within:border-[#C2560A] focus-within:shadow-[0_0_0_3px_rgba(194,86,10,0.16)]">
          <select value={String(valor ?? "")} onChange={(e) => cambiar(e.target.value)} className="w-full min-w-0 px-3.5 py-3.5 text-[17px] text-[#1B1B18] bg-transparent outline-none">
            {String(valor ?? "") === "" && <option value="">Elige…</option>}
            {grupos
              ? grupos.map(([g, os]) => (
                  <optgroup key={g} label={g}>
                    {os.map((o) => (
                      <option key={o.v} value={o.v}>{o.t}</option>
                    ))}
                  </optgroup>
                ))
              : f.opciones?.map((o) => (
                  <option key={o.v} value={o.v}>{o.t}</option>
                ))}
          </select>
        </span>
      ) : (
        <span className="flex min-h-[54px] items-center rounded-[12px] border-[1.5px] border-[#CFCBBF] bg-white transition focus-within:border-[#C2560A] focus-within:shadow-[0_0_0_3px_rgba(194,86,10,0.16)]">
          <input
            type="text"
            inputMode={f.tipo === "numero" && f.unidad !== "mm" ? "decimal" : "text"}
            value={valor === undefined || valor === null ? "" : String(valor)}
            onChange={(e) => cambiar(e.target.value)}
            placeholder={f.req ? "necesario" : f.unidad && f.unidad.length > 6 ? "auto" : "opcional"}
            className="w-full min-w-0 bg-transparent px-3.5 py-3 font-mono text-[20px] font-semibold text-[#142033] outline-none placeholder:font-sans placeholder:text-[16px] placeholder:font-normal placeholder:text-[#B5B2A8]"
          />
          {f.unidad && <span className="pr-3.5 text-[15px] font-semibold text-[#6B6A63] whitespace-nowrap"><T>{f.unidad === "mm" && pulgadasAMm(valor) !== null ? "pulg" : f.unidad}</T></span>}
        </span>
      )}
      {f.unidad === "mm" && f.tipo !== "opcion" && String(valor ?? "").trim() !== "" && (() => {
        const mm = medidaMm(valor)
        if (mm === null)
          return <span className="text-[13.5px] font-semibold text-[#B42318]" role="alert"><T>Escribe la medida en mm o en pulgadas (ej. 6.35 o 1/4").</T></span>
        if (pulgadasAMm(valor) !== null)
          return <span className="text-[13.5px] font-semibold text-[#16794F]">= {mm} mm</span>
        return null
      })()}
      {f.k === "espesor" && f.inicial !== undefined && (
        // Ronda 11: el espacio queda reservado para que la página no salte al escribir
        <span className={`min-h-[36px] text-[13px] text-[#8A5A12] ${String(valor ?? "").trim() === "" || String(valor) === String(f.inicial) ? "" : "invisible"}`} aria-hidden={!(String(valor ?? "").trim() === "" || String(valor) === String(f.inicial))}><T>{`Suponemos ${f.inicial} mm; cámbialo si tu material es de otro espesor.`}</T></span>
      )}
      {f.ayuda && <span className="text-[13.5px] leading-snug text-[#6B6A63]"><T>{f.ayuda}</T></span>}
    </label>
    {/* Para quien empieza: qué es este dato y dónde lo encuentra (fuera del <label> para que abrirlo no mueva el cursor al campo) */}
    {f.explica && (
      <details className="group text-[13.5px] leading-relaxed text-[#40403A]" data-testid={`explica-${f.k}`}>
        <summary className="inline-flex min-h-[32px] cursor-pointer list-none items-center gap-1.5 font-semibold text-[#B34D07] [&::-webkit-details-marker]:hidden">
          <span className="grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-[#B34D07] text-[12px] leading-none">?</span>
          <T>¿Qué es esto?</T>
        </summary>
        <p className="m-0 mt-1 rounded-[10px] bg-[#FFF6EE] px-3 py-2"><T>{f.explica}</T></p>
      </details>
    )}
    </div>
  )
}

// Glosario de resultados en palabras sencillas. La clave es "proceso:etiqueta" o sólo la etiqueta.
const GLOSARIO: Record<string, string> = {
  "RPM": "Las vueltas por minuto de la fresa. Se ponen en el variador del spindle o en tu programa (por ejemplo S18000).",
  "Avance": "Qué tan rápido se mueve la máquina mientras corta, en milímetros por minuto. Se pone en tu CAM o en el programa (por ejemplo F3000).",
  "Avance de entrada (plunge)": "La velocidad al bajar la fresa dentro del material. Va más lenta que el avance porque la fresa corta mal de punta.",
  "Carga de viruta por filo": "El grosor de la viruta que arranca cada filo en cada vuelta. Muy delgada: la fresa roza y quema. Muy gruesa: la fresa se rompe.",
  "Profundidad por pasada": "Cuánto baja la fresa en cada vuelta. Si el material es más grueso, se corta en varias pasadas.",
  "Pasadas": "Cuántas veces recorre la máquina el mismo camino, bajando un poco más cada vez.",
  "Paso lateral (stepover)": "Cuánto se recorre la fresa de lado entre una pasada y la siguiente al vaciar o tallar.",
  "router:Velocidad de corte": "Qué tan rápido pasa el filo por el material (sale del diámetro y las RPM). Cada material tiene su rango sano.",
  "Deflexión de la fresa": "Cuánto se dobla la fresa por la fuerza del corte. Si se dobla de más, vibra, deja paredes chuecas o se rompe.",
  "Potencia de corte": "La fuerza de motor que pide este corte, comparada con la que tu spindle puede dar a esas RPM.",
  "Altura de cresta (scallop)": "Las rayitas que deja la punta bola entre pasada y pasada. Con menos paso lateral, más liso (y más tiempo).",
  "plasma:Velocidad de corte": "Qué tan rápido avanza la antorcha. Muy lento deja escoria gruesa abajo; muy rápido no atraviesa y avienta chispa hacia adelante.",
  "Altura de corte": "La distancia entre la boquilla y la lámina mientras corta.",
  "Altura de perforación": "La distancia a la que la antorcha atraviesa la lámina al empezar, más alta que la de corte para que la salpicadura no dañe la boquilla.",
  "Retardo de perforación": "Los segundos que la antorcha espera quieta, ya encendida, antes de empezar a moverse, para atravesar la lámina.",
  "Voltaje de arco (THC)": "El voltaje que mide la máquina entre la antorcha y la lámina. El control de altura (THC) lo usa para mantener la distancia: más voltaje = antorcha más alta.",
  "Ancho de corte (kerf)": "El ancho de la ranura que se come el corte. Tu programa debe compensarlo para que la pieza salga a la medida.",
  "laser_co2:Velocidad de corte": "Qué tan rápido se mueve el cabezal. Si no atraviesa, baja la velocidad; si quema la orilla, súbela.",
  "Potencia": "El porcentaje de la fuerza del láser que se usa. Se pone en el programa (LightBurn, RDWorks, EZCAD).",
  "Velocidad": "Qué tan rápido se mueve el rayo sobre el material. Más lento = marca más fuerte.",
  "Foco": "La distancia exacta entre la lente y el material donde el rayo queda más fino. Se ajusta subiendo o bajando la mesa o el cabezal.",
  "Intervalo de línea": "La separación entre una línea de grabado y la siguiente. Más cerrado = más detalle y más tiempo.",
  "Frecuencia": "Cuántos pulsos por segundo dispara el láser (en miles: kHz). Se pone en EZCAD o LightBurn.",
  "Relleno (hatch)": "La separación entre las líneas con las que el láser rellena la figura.",
  "Ancho de pulso": "Cuánto dura cada disparo del láser, en nanosegundos. Sólo se ajusta en fuentes MOPA.",
  "Energía por pulso": "La energía de cada disparo. Sale de dividir la potencia entre la frecuencia.",
  "Fluencia (energía por área)": "Cuánta energía cae en cada punto del material. Es lo que decide si el láser sólo pinta, oscurece o arranca metal.",
  "Gas de asistencia": "El gas que sopla la boquilla para sacar el metal fundido del corte.",
  "fibra_corte:Velocidad de corte": "Qué tan rápido avanza el cabezal. Depende de los kilowatts, el metal y el espesor.",
}
const glosa = (procesoId: string, etiqueta: string) => GLOSARIO[`${procesoId}:${etiqueta}`] || GLOSARIO[etiqueta]
const Glosa = ({ texto, oscuro = false }: { texto?: string; oscuro?: boolean }) =>
  !texto ? null : (
    <details className="text-[13px] leading-relaxed">
      <summary className={`inline-flex min-h-[28px] cursor-pointer list-none items-center gap-1 font-semibold [&::-webkit-details-marker]:hidden ${oscuro ? "text-[#FFB27A]" : "text-[#B34D07]"}`}><T>¿Qué es?</T></summary>
      <p className={`m-0 mt-0.5 ${oscuro ? "text-white/80" : "text-[#40403A]"}`}><T>{texto}</T></p>
    </details>
  )

// Ronda 5: decía "confiable" con un dato fuera de rango y el aviso quedaba una
// pantalla abajo. Con avisos, la etiqueta lo dice y el primero va aquí mismo.
const COLOR_ESTADO = { ok: "#3FD08A", atencion: "#F5B13D", mal: "#FF7A70" } as const
const Confianza = ({ v, avisos = [], veredicto, estado, sugerencia, aplicar, aplicada }: { v: number; avisos?: string[]; veredicto?: string; estado?: "ok" | "atencion" | "mal"; sugerencia?: { texto: string; campos: Record<string, string | number> }; aplicar?: (c: Record<string, string | number>, texto?: string) => void; aplicada?: string | null }) => {
  const conAvisos = v >= 80 && avisos.length > 0 && !veredicto
  // Ronda 11: con estado, el color sale del veredicto (antes siempre verde)
  const color = estado ? COLOR_ESTADO[estado] : veredicto ? "#3FD08A" : v >= 80 && !conAvisos ? "#3FD08A" : v >= 50 ? "#F5B13D" : "#FF7A70"
  const texto = veredicto ? veredicto : conAvisos
    ? `Confiable, con ${avisos.length === 1 ? "un ajuste" : `${avisos.length} ajustes`}: revisa abajo`
    : v >= 80 ? "Punto de partida confiable" : v >= 50 ? "Revisa los avisos antes de cortar" : "Caso fuera de lo normal: prueba con cuidado"
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15" role="img" aria-label={`Confianza ${v} de 100`}>
          <div className="h-full rounded-full transition-all" style={{ width: `${v}%`, background: color }} />
        </div>
        <span className="text-right text-[12px] font-semibold" style={{ color }}><T>{texto}</T></span>
      </div>
      {avisos[0] && (
        <p className="m-0 text-[12.5px] leading-snug text-[#F5D08A]" data-testid="aviso-junto-rpm">{veredicto && estado !== "mal" ? "ℹ️" : "⚠️"} <T>{avisos[0]}</T></p>
      )}
      {/* Ronda 13 (Irene): después de aplicar, el botón seguía igual y no se sabía si funcionó */}
      {sugerencia && aplicar && (aplicada === sugerencia.texto ? (
        <span className="self-start min-h-[40px] inline-flex items-center rounded-full border border-[#3FD08A]/60 px-4 text-[13px] font-semibold text-[#3FD08A]" data-testid="sugerencia-aplicada">✓ <T>Aplicado</T></span>
      ) : (
        <button type="button" onClick={() => aplicar(sugerencia.campos, sugerencia.texto)} className="self-start min-h-[40px] rounded-full border border-white/30 bg-white/10 px-4 text-[13px] font-semibold text-white hover:bg-white/20" data-testid="aplicar-sugerencia">
          <T>{sugerencia.texto}</T> →
        </button>
      ))}
    </div>
  )
}

// Barra que muestra dónde cae un valor respecto a su rango sano (la zona verde).
const dentroDeRango = (m: Medidor) => m.valor >= m.okMin - 1e-9 && m.valor <= m.okMax + 1e-9
const MedidorBarra = ({ m }: { m: Medidor }) => {
  const ancho = Math.max(1e-9, m.escalaMax - m.escalaMin)
  const pct = (x: number) => Math.min(100, Math.max(0, ((x - m.escalaMin) / ancho) * 100))
  const dentro = dentroDeRango(m)
  const lejos = m.valor > m.okMax * 1.5 || (m.okMin > 0 && m.valor < m.okMin * 0.6)
  const color = dentro ? "#16794F" : lejos ? "#C8322B" : "#C77A0A"
  return (
    <div className="relative h-2 rounded-full bg-[#FFFFFF]" role="img" aria-label={dentro ? "Dentro del rango recomendado" : "Fuera del rango recomendado"}>
      <div className="absolute inset-y-0 rounded-full bg-[#BFE5CF]" style={{ left: `${pct(m.okMin)}%`, width: `${Math.max(2, pct(m.okMax) - pct(m.okMin))}%` }} />
      <div className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ left: `${pct(m.valor)}%`, background: color }} />
    </div>
  )
}

const IconoProceso = ({ id }: { id: string }) => {
  const c = { viewBox: "0 0 24 24", className: "h-5 w-5", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true }
  switch (id) {
    case "router":
      return <svg {...c}><rect x="8" y="2.5" width="8" height="7" rx="1.2" /><path d="M10 9.5v4l2 2.5 2-2.5v-4M12 16v3M4 21h16" /></svg>
    case "laser":
      return <svg {...c}><path d="M12 3v9" /><path d="M9 3h6" /><path d="M12 12l-5 7M12 12l5 7M12 12v8" strokeDasharray="1.5 2.5" /><path d="M4 21h16" /></svg>
    case "fibra":
      return <svg {...c}><circle cx="12" cy="12" r="2.2" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></svg>
    case "plasma":
      return <svg {...c}><path d="M13 2L6 13h5l-1 9 8-12h-5l1-8z" /></svg>
    case "torno":
      return <svg {...c}><path d="M3 6h5v12H3zM8 9h4M8 15h4M12 10.5l9 1.5-9 1.5z" /><path d="M3 21h18" /></svg>
    case "impresora":
      return <svg {...c}><path d="M4 4h16M12 4v5M9.5 9h5l-1 3h-3l-1-3zM12 12v2" /><path d="M7 20h10M8.5 17h7" /></svg>
    default:
      return <svg {...c}><circle cx="12" cy="12" r="8" /></svg>
  }
}

const SITIO = "https://hetnacnc.com"

// Liga que vuelve a abrir la calculadora con los mismos datos (para quien recibe el mensaje).
const codigoCalculo = (c: Calculadora, e: Entrada) => {
  const datos: Record<string, string> = {}
  for (const f of c.campos) if (visible(f, e) && e[f.k] !== undefined && e[f.k] !== "" && String(e[f.k]) !== String(f.inicial ?? "")) datos[f.k] = String(e[f.k]).slice(0, 40)
  return btoa(unescape(encodeURIComponent(JSON.stringify(datos)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
const ligaCalculo = (procesoId: string, c: Calculadora, e: Entrada, origen: string) =>
  `${SITIO}/mx/calculadora-cnc?proceso=${procesoId}&modo=${c.id}&c=${codigoCalculo(c, e)}&utm_source=${origen}&utm_medium=compartido&utm_campaign=calculadora`

// Con qué debe empezar el nombre de un producto para recomendarlo en cada proceso: la búsqueda
// de la tienda es aproximada y sin esto saldrían archivos o servicios ("Organizador de fresas STL").
// Una tarjeta con datos de precio incompletos rompería la pantalla: esa no se recomienda
const precioLegible = (x: HttpTypes.StoreProduct) => {
  try {
    getProductPrice({ product: x })
    return true
  } catch {
    return false
  }
}

const PALABRA_TIENDA: Record<string, RegExp> = {
  router: /^\s*(fresa|broca|cortador|end ?mill)\b/i,
  laser_co2: /^\s*(lente|espejo|tubo)\b/i,
  fibra: /^\s*(lente|protector|ventana)\b/i,
  fibra_corte: /^\s*(boquilla|lente|ventana|cer[aá]mic)/i,
  plasma: /^\s*(electrodo|boquilla|escudo|antorcha|consumible)/i,
  impresion3d: /^\s*(filamento|resina|boquilla|nozzle)\b/i,
}

// Qué buscar en la tienda según lo que se calculó
const busquedaTienda = (procesoId: string, c: Calculadora, e: Entrada): { texto: string; query: string } | null => {
  const op = (k: string) => c.campos.find((f) => f.k === k)?.opciones?.find((o) => o.v === String(e[k] ?? ""))?.t ?? ""
  if (procesoId === "router") {
    const d = String(e.diametro ?? "").trim()
    if (!d) return null
    const tipo = op("tipo_fresa").replace(/\s*\(.*\)$/, "").toLowerCase()
    return { texto: `¿Te falta la fresa? Fresas de ${d} mm en la tienda HETNA, con envío a todo México`, query: `fresa ${tipo.split(" ")[0] === "espiral" ? "" : tipo} ${d} mm`.replace(/\s+/g, " ").trim() }
  }
  if (procesoId === "laser_co2") return { texto: "Lentes, espejos y tubos para láser CO₂ en la tienda HETNA", query: "laser co2" }
  if (procesoId === "fibra" || procesoId === "fibra_corte") return { texto: "Refacciones y consumibles para láser de fibra en la tienda HETNA", query: "laser fibra" }
  if (procesoId === "plasma") return { texto: "Consumibles para plasma (boquillas, electrodos, escudos) en la tienda HETNA", query: "plasma" }
  if (procesoId === "impresion3d") {
    const m = op("material").split(" ")[0]
    return { texto: `Filamento ${m || ""} y refacciones de impresión 3D en la tienda HETNA`.replace(/\s+/g, " "), query: `filamento ${m}`.trim() }
  }
  return null
}

const textoResultado = (procesoId: string, c: Calculadora, e: Entrada, R: Resultado, origen: "whatsapp" | "copiado", recomendado?: HttpTypes.StoreProduct) => {
  const utm = `utm_source=${origen}&utm_medium=compartido&utm_campaign=calculadora`
  const L = origen === "whatsapp" ? (t: string) => `*${t}*` : (t: string) => t
  const lineas = [L(`${R.titulo}`), ""]
  // lo principal primero: es lo que el operador necesita en la máquina
  for (const b of origen === "whatsapp" ? R.bloques.slice(0, 1) : R.bloques) {
    lineas.push(L(b.titulo))
    for (const f of b.filas) lineas.push(`• ${f.etiqueta}: ${f.destacado ? L(f.valor) : f.valor}${f.nota ? ` (${f.nota})` : ""}`)
    lineas.push("")
  }
  if (R.avisos.length) lineas.push(L("Revisa antes de cortar"), ...R.avisos.slice(0, origen === "whatsapp" ? 3 : 99).map((a) => `⚠️ ${a}`), "")
  const entradas = c.campos
    .filter((f) => visible(f, e) && e[f.k] !== undefined && e[f.k] !== "")
    .map((f) => (f.tipo === "opcion" ? f.opciones?.find((o) => o.v === String(e[f.k]))?.t ?? String(e[f.k]) : `${f.etiqueta} ${e[f.k]}${f.unidad ? " " + f.unidad : ""}`))
  lineas.push(L("Datos usados"), entradas.join(" · "), "")
  // lo que hace que el mensaje traiga gente a la tienda
  lineas.push(`🔗 Abre este cálculo con los mismos datos y ajústalo a tu máquina: ${ligaCalculo(procesoId, c, e, origen)}`)
  const t = busquedaTienda(procesoId, c, e)
  if (t && recomendado?.handle) lineas.push(`🛒 ${t.texto}: ${SITIO}/mx/products/${recomendado.handle}?${utm}`)
  lineas.push(`🧾 Convierte el tiempo de máquina en precio con la app HETNA CNC para talleres (14 días gratis): ${SITIO}/mx/servicios/cotizador-cnc?${utm}`)
  lineas.push("", "Calculadora CNC gratis de HETNA: router, láser, fibra, plasma, torno e impresión 3D.")
  return lineas.join("\n")
}

// Lee un cálculo compartido (?c=…): sólo campos que existen en esa calculadora, como texto corto.
const leerCompartido = (c: Calculadora, codigo: string): Entrada | null => {
  try {
    const b = codigo.replace(/-/g, "+").replace(/_/g, "/")
    const crudo = JSON.parse(decodeURIComponent(escape(atob(b + "===".slice((b.length + 3) % 4)))))
    if (!crudo || typeof crudo !== "object") return null
    const e: Entrada = {}
    for (const f of c.campos) {
      const v = crudo[f.k]
      if (typeof v !== "string" || v.length > 40) continue
      if (f.tipo === "opcion" && !f.opciones?.some((o) => o.v === v)) continue
      if (f.tipo === "numero" && !/^-?\d+([.,]\d+)?$/.test(v)) continue
      e[f.k] = v
    }
    return Object.keys(e).length ? e : null
  } catch {
    return null
  }
}

// Proceso de la calculadora → servicio de la solicitud (lib/trabajos/servicios.ts)
// y cotizador de precio al instante, si lo hay.
const SERVICIO_DE: Record<string, string> = {
  router: "Corte CNC",
  laser_co2: "Corte láser",
  fibra: "Grabado",
  fibra_corte: "Corte láser",
  plasma: "Corte plasma",
  torno: "Maquinado",
  impresion3d: "Impresión 3D",
}
const PRECIO_INSTANTE: Record<string, string> = {
  router: "/cotizar/router-cnc",
  laser_co2: "/cotizar/corte-laser",
  fibra_corte: "/cotizar/laser-fibra",
  plasma: "/cotizar/corte-plasma",
  impresion3d: "/cotizar/impresion-3d",
}

export const CalculadoraCNC = ({ procesoInicial }: { procesoInicial?: string }) => {
  const [procesoId, setProcesoId] = useState(procesoPorId(procesoInicial).id)
  const proceso = procesoPorId(procesoId)
  const [modoId, setModoId] = useState(proceso.modos[0].id)
  const calc = proceso.modos.find((m) => m.id === modoId) || proceso.modos[0]
  const [entradas, setEntradas] = useState<Record<string, Entrada>>({})
  const [perfilGuardado, setPerfilGuardado] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [compartido, setCompartido] = useState(false)
  const [recomendados, setRecomendados] = useState<HttpTypes.StoreProduct[]>([])
  const [correo, setCorreo] = useState("")
  const [aceptaNovedades, setAceptaNovedades] = useState(false)
  const [envio, setEnvio] = useState<{ estado: "" | "enviando" | "ok" | "error"; texto?: string }>({ estado: "" })
  const abiertoDeLiga = useRef(false)
  const tocoPreset = useRef(false)
  const e = entradas[calc.id] || valoresIniciales(calc)
  // Modo fácil (taller nuevo): se piden sólo los datos básicos y la calculadora elige lo demás
  // (la fresa recomendada, por ejemplo). Empieza en fácil; quien elige experto se queda en experto.
  const [facil, setFacil] = useState(true)
  const tieneBasicos = calc.campos.some((f) => f.basico)
  const modoFacil = facil && tieneBasicos
  const eCalc = useMemo<Entrada>(() => (modoFacil && calc.auto ? { ...e, ...calc.auto(normalizarPulgadas(calc, e)) } : e), [modoFacil, calc, e])
  useEffect(() => {
    try {
      if (localStorage.getItem("hetna-calc-modo") === "experto") setFacil(false)
    } catch {
      /* sin almacenamiento */
    }
  }, [])

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const codigo = q.get("c")
    if (!codigo) return
    const p = procesoPorId(q.get("proceso") || undefined)
    const m = p.modos.find((x) => x.id === q.get("modo")) || p.modos[0]
    const datos = leerCompartido(m, codigo)
    if (!datos && codigo !== "e30") return
    abiertoDeLiga.current = true
    // un cálculo compartido trae todos sus datos: se abre completo
    setFacil(false)
    setProcesoId(p.id)
    setModoId(m.id)
    setEntradas((prev) => ({ ...prev, [m.id]: { ...valoresIniciales(m), ...(datos || {}) } }))
    setCompartido(true)
  }, [])

  // perfil "Mi máquina" guardado en el navegador
  useEffect(() => {
    try {
      const raw = localStorage.getItem(clavePerfil(proceso.id))
      if (!raw) {
        setPerfilGuardado(false)
        return
      }
      const perfil = JSON.parse(raw) as Entrada
      setPerfilGuardado(true)
      // un cálculo que llegó por liga se respeta tal cual; el perfil se aplica en los demás modos
      if (abiertoDeLiga.current || tocoPreset.current) return
      setEntradas((prev) => {
        const sig = { ...prev }
        for (const m of proceso.modos) sig[m.id] = { ...(prev[m.id] || valoresIniciales(m)), ...perfil }
        return sig
      })
    } catch {
      /* sin almacenamiento */
    }
  }, [proceso])

  // Lo capturado (proceso, modo, material, espesor, fresa…) se conserva al ir a
  // otra página y volver con «Atrás» o al recargar (ronda 5: a Elena le regresaba
  // a MDF y 18 mm). Un cálculo que llegó por liga manda sobre lo guardado.
  const guardableCalc = useMemo(() => ({ procesoId, modoId, entradas }), [procesoId, modoId, entradas])
  useFormularioGuardado("calculadora-cnc", guardableCalc, (g) => {
    if (abiertoDeLiga.current || tocoPreset.current) return
    const p = procesoPorId(g.procesoId)
    if (procesoInicial && p.id !== procesoPorId(procesoInicial).id) return
    setProcesoId(p.id)
    setModoId(p.modos.some((m) => m.id === g.modoId) ? g.modoId : p.modos[0].id)
    setEntradas(g.entradas)
  }, { scroll: true })

  // Ronda 11: cambios automáticos (tipo de fresa → filos, "Aplicar" sugerencia) se avisan y se pueden deshacer
  const [cambio, setCambio] = useState<{ texto: string; previo: Entrada; calcId: string } | null>(null)
  const etiquetaDe = (k: string) => calc.campos.find((f) => f.k === k)?.etiqueta || k
  // Ronda 13 (Elena): el aviso decía "upcut→un_filo"; ahora usa los nombres que ve el usuario
  const valorDe = (k: string, v: unknown) => {
    const s = String(v ?? "")
    if (s === "") return "—"
    const o = calc.campos.find((f) => f.k === k)?.opciones?.find((x) => x.v === s)
    return o ? o.t : s
  }
  const [aplicada, setAplicada] = useState<string | null>(null)
  const ponerVarios = (campos: Record<string, string | number>, avisar = true, texto?: string) => {
    if (texto) setAplicada(texto)
    const actual = entradas[calc.id] || valoresIniciales(calc)
    const difs = Object.entries(campos).filter(([k, v]) => String(actual[k] ?? "") !== String(v))
    if (!difs.length) return
    setEntradas((prev) => ({ ...prev, [calc.id]: { ...(prev[calc.id] || valoresIniciales(calc)), ...Object.fromEntries(difs.map(([k, v]) => [k, String(v)])) } }))
    if (avisar) setCambio({ texto: difs.map(([k, v]) => `${etiquetaDe(k)}: ${valorDe(k, actual[k])} → ${valorDe(k, v)}`).join(", "), previo: actual, calcId: calc.id })
  }
  const cambiarModo = (aFacil: boolean) => {
    // Al pasar a experto, lo que la calculadora había elegido sola queda escrito en los campos
    if (!aFacil && modoFacil && calc.auto) ponerVarios(calc.auto(normalizarPulgadas(calc, e)), false)
    setFacil(aFacil)
    try {
      localStorage.setItem("hetna-calc-modo", aFacil ? "facil" : "experto")
    } catch {
      /* sin almacenamiento */
    }
  }
  useEffect(() => {
    if (!cambio) return
    const t = setTimeout(() => setCambio(null), 6000)
    return () => clearTimeout(t)
  }, [cambio])
  const deshacerCambio = () => {
    if (!cambio) return
    setEntradas((prev) => ({ ...prev, [cambio.calcId]: cambio.previo }))
    setCambio(null)
  }
  const FILOS_POR_TIPO: Record<string, number> = { un_filo: 1, recta: 2 }
  const poner = (k: string, v: string) => {
    if (k === "tipo_fresa" && FILOS_POR_TIPO[v] && calc.campos.some((f) => f.k === "filos")) {
      const actual = entradas[calc.id] || valoresIniciales(calc)
      const filos = FILOS_POR_TIPO[v]
      setEntradas((prev) => ({ ...prev, [calc.id]: { ...(prev[calc.id] || valoresIniciales(calc)), tipo_fresa: v, filos: String(filos) } }))
      if (String(actual.filos ?? "") !== String(filos)) setCambio({ texto: `${etiquetaDe("filos")}: ${valorDe("filos", actual.filos)} → ${filos}`, previo: { ...actual, tipo_fresa: v }, calcId: calc.id })
      return
    }
    // Ronda 11 (Irene, Lupita): al cambiar de MDF a acrílico el espesor se quedaba en 18 mm.
    // Si el espesor sigue en el típico del material anterior (o vacío), pasa al típico del nuevo.
    if (k === "material" && proceso.id === "router" && calc.campos.some((f) => f.k === "espesor")) {
      const actual = entradas[calc.id] || valoresIniciales(calc)
      const previo = ESPESOR_TIPICO[String(actual.material ?? "")]
      const nuevo = ESPESOR_TIPICO[v]
      const esp = String(actual.espesor ?? "").trim()
      if (nuevo && (esp === "" || (previo !== undefined && Number(esp) === previo) || Number(esp) === 18)) {
        setEntradas((prev) => ({ ...prev, [calc.id]: { ...(prev[calc.id] || valoresIniciales(calc)), material: v, espesor: String(nuevo) } }))
        // Ronda 13 (Elena): el espesor cambiaba solo sin avisar
        if (esp !== String(nuevo)) setCambio({ texto: `${etiquetaDe("espesor")}: ${esp || "—"} → ${nuevo} mm (lo típico de ${valorDe("material", v)})`, previo: actual, calcId: calc.id })
        return
      }
    }
    setEntradas((prev) => ({ ...prev, [calc.id]: { ...(prev[calc.id] || valoresIniciales(calc)), [k]: v } }))
  }
  // Ronda 11: "Revisar mis parámetros" hereda lo que ya escribiste en la calculadora
  const elegirModo = (id: string) => {
    const destino = proceso.modos.find((m) => m.id === id)
    if (destino && id !== calc.id) {
      const origen = entradas[calc.id] || valoresIniciales(calc)
      setEntradas((prev) => {
        const base = prev[id] || valoresIniciales(destino)
        const heredado: Entrada = {}
        for (const f of destino.campos) if (origen[f.k] !== undefined && origen[f.k] !== "" && calc.campos.some((c) => c.k === f.k)) heredado[f.k] = origen[f.k]
        return { ...prev, [id]: { ...base, ...heredado } }
      })
    }
    setCambio(null)
    setModoId(id)
  }

  const formularioRef = useRef<HTMLElement | null>(null)
  const elegirProceso = (id: string) => {
    const p = procesoPorId(id)
    setProcesoId(p.id)
    setModoId(p.modos[0].id)
    setCopiado(false)
    // Ronda 7 (Lupita): al tocar el proceso no se veía ningún cambio; bajamos al formulario.
    // Ronda 13 (Lupita): con "reducir movimiento" la página no debe moverse sola
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    requestAnimationFrame(() => formularioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  const aplicarPreset = (valores: Record<string, string | number>) => {
    // Ronda 5 (Lupita): el primer toque se perdía porque lo guardado o el
    // perfil "Mi máquina" llegaban después y lo pisaban.
    tocoPreset.current = true
    setEntradas((prev) => {
      const sig = { ...prev }
      for (const m of proceso.modos) sig[m.id] = { ...(prev[m.id] || valoresIniciales(m)), ...valores }
      return sig
    })
  }

  const guardarMaquina = () => {
    const perfil: Entrada = {}
    for (const f of calc.campos) if (f.maquina && e[f.k] !== undefined && e[f.k] !== "") perfil[f.k] = e[f.k]
    try {
      localStorage.setItem(clavePerfil(proceso.id), JSON.stringify(perfil))
      setPerfilGuardado(true)
    } catch {
      /* sin almacenamiento */
    }
  }
  const olvidarMaquina = () => {
    try {
      localStorage.removeItem(clavePerfil(proceso.id))
    } catch {
      /* nada */
    }
    setPerfilGuardado(false)
  }

  const R = useMemo(() => {
    try {
      return calc.calcular(normalizarPulgadas(calc, eCalc))
    } catch {
      return null
    }
  }, [calc, eCalc])

  const secciones = useMemo(() => {
    const m = new Map<string, Campo[]>()
    for (const f of calc.campos) {
      if (!visible(f, eCalc)) continue
      if (modoFacil && !f.basico) continue
      const s = f.seccion || "Datos"
      if (!m.has(s)) m.set(s, [])
      m.get(s)!.push(f)
    }
    return [...m.entries()]
  }, [calc, eCalc, modoFacil])
  const tieneMaquina = calc.campos.some((f) => f.maquina)
  const campoMaquina = calc.campos.find((f) => f.k === "maquina" && f.tipo === "opcion")
  const nombreMaquina = campoMaquina ? campoMaquina.opciones?.find((o) => String(o.v) === String(e.maquina ?? campoMaquina.inicial))?.t : undefined

  // Productos de la tienda para este trabajo: sólo los que de verdad coinciden; si no hay, no se muestra nada
  const busqueda = busquedaTienda(proceso.id, calc, eCalc)
  const consulta = busqueda?.query || ""
  useEffect(() => {
    if (!consulta) {
      setRecomendados([])
      return
    }
    let vivo = true
    const t = setTimeout(() => {
      searchProducts({ query: consulta, countryCode: "mx", limit: 6 })
        .then((r) => {
          if (!vivo) return
          const palabra = PALABRA_TIENDA[proceso.id]
          // en router, además, el nombre debe traer el diámetro calculado ("6 mm", "6mm")
          const d = proceso.id === "router" ? String(eCalc.diametro ?? "").trim().replace(",", ".") : ""
          const medida = d ? new RegExp(`(^|[^\\d.])${d.replace(".", "\\.")}\\s?mm\\b`, "i") : null
          setRecomendados((r.products || []).filter((x) => palabra && palabra.test(String(x.title || "")) && (!medida || medida.test(String(x.title || ""))) && precioLegible(x)).slice(0, 3))
        })
        .catch(() => vivo && setRecomendados([]))
    }, 700)
    return () => {
      vivo = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta, proceso.id])

  const mandarCorreo = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!R || envio.estado === "enviando") return
    setEnvio({ estado: "enviando" })
    const r = await fetch("/api/calculadora/envio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo: correo.trim(), proceso: proceso.id, modo: calc.id, c: codigoCalculo(calc, eCalc), acepta_marketing: aceptaNovedades }),
    })
      .then((x) => x.json().then((d) => ({ ok: x.ok, d })))
      .catch(() => ({ ok: false, d: { message: "No se pudo conectar. Intenta de nuevo." } }))
    setEnvio(r.ok ? { estado: "ok", texto: "Listo: revisa tu correo (y la carpeta de promociones)." } : { estado: "error", texto: r.d?.message || "No se pudo mandar." })
  }

  const copiar = async () => {
    if (!R) return
    try {
      await navigator.clipboard.writeText(textoResultado(proceso.id, calc, eCalc, R, "copiado", recomendados[0]))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      /* sin portapapeles */
    }
  }
  const whatsapp = R ? `https://wa.me/?text=${encodeURIComponent(textoResultado(proceso.id, calc, eCalc, R, "whatsapp", recomendados[0]))}` : "#"

  const principal = R?.bloques[0]
  const grandes = principal ? principal.filas.filter((f) => f.destacado) : []

  return (
    <div className="flex flex-col gap-5">
      {cambio && (
        // Ronda 11: dice qué cambió y deja deshacerlo. Ronda 12: compacto y abajo, para no tapar el veredicto ni los resultados
        <div role="status" className="pointer-events-auto fixed inset-x-3 top-[calc(64px+env(safe-area-inset-top,0px))] z-40 lg:top-auto mx-auto flex max-w-md items-center justify-between gap-2 rounded-[12px] bg-[#142033]/95 px-3 py-1.5 text-[13px] leading-tight text-white shadow-lg lg:bottom-6" data-testid="aviso-cambio">
          <span className="min-w-0"><T>Cambié:</T> {cambio.texto}</span>
          <span className="flex shrink-0 gap-2">
            <button type="button" onClick={deshacerCambio} className="min-h-[40px] rounded-full border border-white/40 px-3 font-semibold"><T>Deshacer</T></button>
            <button type="button" onClick={() => setCambio(null)} aria-label="Cerrar" className="min-h-[40px] px-2">✕</button>
          </span>
        </div>
      )}
      {/* procesos */}
      <div className="grid grid-cols-3 gap-2 lg:grid-cols-6" role="tablist" aria-label="Proceso">
        {PROCESOS.map((p) => {
          const activo = p.id === proceso.id
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={activo}
              onClick={() => elegirProceso(p.id)}
              className={`group flex flex-col items-start gap-2 rounded-[14px] border px-3 py-3 text-left transition ${
                activo ? "border-[#C2560A] bg-white shadow-[0_6px_20px_rgba(194,86,10,0.18)]" : "border-[#142033] bg-[#142033] hover:bg-[#1F3049]"
              }`}
            >
              <span className={`grid h-9 w-9 place-items-center rounded-[10px] ${activo ? "bg-[#C2560A] text-white" : "bg-white/10 text-white"}`}>
                <IconoProceso id={p.icono} />
              </span>
              <span className={`text-[14.5px] font-bold leading-tight ${activo ? "text-[#142033]" : "text-white"}`}><T>{p.corto}</T></span>
            </button>
          )
        })}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,470px)_minmax(0,1fr)]">
        {/* formulario */}
        <section ref={formularioRef} className="scroll-mt-20 flex flex-col gap-4 rounded-[16px] border border-[#E7E4DC] bg-white p-4 shadow-[0_1px_2px_rgba(20,32,51,0.04)] lg:p-5">
          <div>
            <h2 className="m-0 font-display text-[21px] font-bold text-[#142033]"><T>{proceso.nombre}</T></h2>
            <p className="m-0 mt-0.5 text-[14.5px] leading-snug text-[#6B6A63]"><T>{proceso.texto}</T></p>
          </div>
          {tieneBasicos && (
            <div className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-[#EEF1F5] p-1.5" role="group" aria-label="Nivel de detalle" data-testid="modo-calculadora">
              {([[true, "Modo fácil", "Soy nuevo: pídeme lo mínimo"], [false, "Modo experto", "Todos los datos de máquina"]] as const).map(([valor, titulo, sub]) => (
                <button key={titulo} type="button" aria-pressed={modoFacil === valor} onClick={() => cambiarModo(valor)} className={`min-h-[56px] rounded-[10px] px-2 py-2 text-center transition ${modoFacil === valor ? "bg-[#142033] text-white shadow-sm" : "text-[#40403A] hover:bg-white"}`}>
                  <span className="block text-[15.5px] font-bold leading-tight"><T>{titulo}</T></span>
                  <span className={`block text-[12.5px] leading-tight ${modoFacil === valor ? "text-white/75" : "text-[#6B6A63]"}`}><T>{sub}</T></span>
                </button>
              ))}
            </div>
          )}
          {proceso.modos.length > 1 && (
            <div className="grid grid-cols-2 gap-1 rounded-[12px] bg-[#FFFFFF] p-1">
              {proceso.modos.map((m) => (
                <button key={m.id} type="button" onClick={() => elegirModo(m.id)} className={`min-h-[44px] rounded-[9px] px-2 py-2 text-[14.5px] font-semibold transition ${m.id === calc.id ? "bg-[#142033] text-white shadow-sm" : "text-[#6B6A63] hover:text-[#142033]"}`}>
                  <T>{m.nombre}</T>
                </button>
              ))}
            </div>
          )}

          {tieneMaquina && proceso.presets.length > 0 && !(modoFacil && proceso.presets.every((p) => Object.keys(p.valores).every((k) => calc.campos.some((f) => f.k === k && f.basico)))) && (
            <div className="flex flex-col gap-2" id={modoFacil ? "calc-maquina" : undefined}>
              <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#40403A]"><T>{proceso.presetEtiqueta}</T><T>: empieza con una típica</T></span>
              <div className="flex flex-wrap gap-2">
                {proceso.presets.map((p) => {
                  const puesto = Object.entries(p.valores).every(([k, v]) => String(e[k] ?? "") === String(v))
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => aplicarPreset(p.valores)}
                      title={p.nombre}
                      className={`min-h-[46px] max-w-full whitespace-normal break-words rounded-[14px] border-[1.5px] px-3.5 py-2 text-left text-[14.5px] font-semibold leading-snug transition ${puesto ? "border-[#C2560A] bg-[#FFF3EA] text-[#A84A08]" : "border-[#E7E4DC] bg-white text-[#1B1B18] hover:border-[#C2560A]"}`}
                    >
                      <T>{p.nombre}</T>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {secciones.map(([titulo, campos], n) => (
            <div key={titulo} id={titulo === "Máquina" ? "calc-maquina" : undefined} className="scroll-mt-20 flex flex-col gap-3 border-t border-[#EEECE5] pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[14px] font-bold uppercase tracking-[0.06em] text-[#142033]">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#142033] text-[13px] text-white">{n + 1}</span>
                  <T>{titulo}</T>
                </span>
                {titulo === "Máquina" && tieneMaquina && (
                  <span className="flex items-center gap-2">
                    {perfilGuardado && (
                      <button type="button" onClick={olvidarMaquina} className="text-[12px] text-[#6B6A63] underline">
                        <T>olvidar</T>
                      </button>
                    )}
                    <button type="button" onClick={guardarMaquina} className="min-h-[36px] rounded-full border px-3 py-1 text-[13px] font-semibold" style={{ borderColor: NARANJA, color: NARANJA }}>
                      <T>{perfilGuardado ? "Mi máquina ✓ guardada" : "Guardar como mi máquina"}</T>
                    </button>
                  </span>
                )}
              </div>
              <div className={`grid gap-x-3 gap-y-4 ${campos.length > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
                {campos.map((f) => (
                  <div key={f.k} className={f.tipo === "opcion" || campos.length === 1 ? "sm:col-span-2" : ""}>
                    <CampoInput f={f} valor={e[f.k]} cambiar={(v) => poner(f.k, v)} />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {modoFacil && (
            <button type="button" onClick={() => cambiarModo(false)} className="min-h-[48px] rounded-[12px] border-[1.5px] border-dashed border-[#B8B4A8] px-4 py-2 text-[14.5px] font-semibold text-[#40403A] hover:border-[#C2560A] hover:text-[#B34D07]" data-testid="ver-todos-los-datos">
              <T>Ver y cambiar todos los datos (fresa, límites de tu máquina, tiempo)</T> →
            </button>
          )}
        </section>

        {/* resultados */}
        <section className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4">
          {!R ? (
            <div className="rounded-[12px] border border-[#F2B8B5] bg-[#FDECEC] px-4 py-3 text-[14px] text-[#8A1C1C]"><T>Revisa los datos: hay un valor que no se puede calcular.</T></div>
          ) : (
            <>
              {compartido && (
                <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#BFE5CF] bg-[#EEF8F2] px-4 py-2.5 text-[13.5px] text-[#14532D]">
                  <span><T>Te compartieron este cálculo. Cambia los datos de la máquina por los tuyos y guárdala para la próxima.</T></span>
                  <button type="button" onClick={() => setCompartido(false)} className="text-[#14532D]/70 hover:text-[#14532D]" aria-label="Cerrar aviso">✕</button>
                </div>
              )}
              {R.faltan.length > 0 && (
                <div className="rounded-[12px] border border-[#F2C98F] bg-[#FFF6E8] px-4 py-3 text-[14px] text-[#5A3A12]">
                  <strong><T>Falta:</T></strong> <T>{R.faltan.join(", ")}</T>.
                </div>
              )}
              {principal && (
                <div className="overflow-hidden rounded-[18px] bg-[#142033] text-white shadow-[0_18px_40px_rgba(20,32,51,0.22)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#FFB27A]"><T>{principal.titulo}</T></span>
                      <h2 className="m-0 font-display text-[19px] font-bold leading-tight"><T>{R.titulo}</T></h2>
                      {nombreMaquina && (
                        <p className="m-0 mt-1 text-[12.5px] text-white/75" data-testid="calculado-para">
                          <T>Calculado para:</T> <strong className="text-white"><T>{nombreMaquina}</T></strong>{" "}
                          <a href="#calc-maquina" onClick={(ev) => { ev.preventDefault(); document.getElementById("calc-maquina")?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }) }} className="inline-block min-h-[24px] text-[#FFB27A] underline"><T>cambiar</T></a>
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={copiar} className="rounded-[10px] border border-white/20 bg-white/10 px-3 py-2 text-[13px] font-semibold text-white hover:bg-white/20">
                        <T>{copiado ? "Copiado ✓" : "Copiar"}</T>
                      </button>
                      <a href={whatsapp} target="_blank" rel="noopener noreferrer" title="Manda estos parámetros a tu operador, a un compañero o a un cliente" className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#19B374] px-3 py-2 text-[13px] font-semibold text-white no-underline hover:bg-[#15A067]">
                        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3L8.5 11.5M17 3l-5 14-3.5-5.5L3 8l14-5z" /></svg>
                        <T>Enviar por WhatsApp</T>
                      </a>
                    </div>
                  </div>
                  {grandes.length > 0 && (
                    <dl className={`m-0 grid gap-px bg-white/10 mt-4 ${grandes.length >= 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
                      {grandes.map((f, i) => (
                        <div key={f.etiqueta} className={`min-w-0 bg-[#142033] px-5 py-4 ${grandes.length % 2 === 1 && i === grandes.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}>
                          <dt className="text-[13.5px] font-semibold text-white/70"><T>{f.etiqueta}</T></dt>
                          <dd className={`m-0 mt-1 break-words font-bold leading-none tracking-tight text-white ${/^[≈<>\d$-]/.test(f.valor) ? "font-mono text-[26px] sm:text-[30px]" : "text-[19px] leading-tight sm:text-[21px]"}`}><T>{f.valor}</T></dd>
                          {f.nota && <dd className="m-0 mt-1.5 text-[12.5px] leading-snug text-white/65"><T>{f.nota}</T></dd>}
                          <dd className="m-0"><Glosa texto={glosa(proceso.id, f.etiqueta)} oscuro /></dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  <div className="border-t border-white/10 px-5 py-3.5">
                    <Confianza v={R.confianza} avisos={R.avisos} veredicto={R.veredicto} estado={R.estado} sugerencia={modoFacil && calc.auto && R.sugerencia && Object.keys(R.sugerencia.campos).every((k) => k in calc.auto!(normalizarPulgadas(calc, e))) ? undefined : R.sugerencia} aplicar={(c, t) => ponerVarios(c, true, t)} aplicada={aplicada} />
                  </div>
                </div>
              )}
              {R.recomendacion && (
                // Qué herramienta o ajuste conviene (la fresa, el amperaje) y por qué; lleva a la tienda
                <div className="rounded-[16px] border-2 border-[#F2A65A] bg-[#FFF8F1] p-4" data-testid="recomendacion">
                  <span className="text-[12.5px] font-bold uppercase tracking-[0.07em] text-[#A84A08]"><T>{R.recomendacion.titulo}</T></span>
                  <p className="m-0 mt-1 text-[19px] font-bold leading-snug text-[#142033]"><T>{R.recomendacion.nombre}</T></p>
                  <p className="m-0 mt-1.5 text-[14.5px] leading-relaxed text-[#40403A]"><T>{R.recomendacion.porque}</T></p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {R.recomendacion.aplicada ? (
                      <span className="inline-flex min-h-[44px] items-center rounded-full bg-[#E6F4EC] px-4 text-[14px] font-semibold text-[#16794F]">✓ <T>Este cálculo ya está hecho con ella</T></span>
                    ) : R.recomendacion.campos ? (
                      <button type="button" onClick={() => ponerVarios(R.recomendacion!.campos!, true)} className="min-h-[46px] rounded-full bg-[#142033] px-5 text-[15px] font-bold text-white hover:bg-[#1F3049]" data-testid="usar-recomendacion">
                        <T>{R.recomendacion.boton || "Usar esta recomendación"}</T>
                      </button>
                    ) : null}
                    {R.recomendacion.tienda && (
                      <LocalizedClientLink href={`/categories?query=${encodeURIComponent(R.recomendacion.tienda.query)}`} className="inline-flex min-h-[46px] items-center rounded-full bg-[#C2560A] px-5 text-[15px] font-bold text-white no-underline hover:bg-[#A84A08]" data-testid="recomendacion-tienda">
                        <T>{R.recomendacion.tienda.texto}</T> →
                      </LocalizedClientLink>
                    )}
                  </div>
                </div>
              )}
              {R.bloques.map((b, n) => {
                const filas = n === 0 ? b.filas.filter((f) => !f.destacado) : b.filas
                if (!filas.length) return null
                return (
                  <div key={b.titulo} className="rounded-[16px] border border-[#E7E4DC] bg-white p-4">
                    <span className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#6B6A63]"><T>{n === 0 ? "Detalle del corte" : b.titulo}</T></span>
                    <dl className="m-0 mt-2 grid gap-x-6 sm:grid-cols-2">
                      {filas.map((f) => {
                        const fuera = !!f.medidor && !dentroDeRango(f.medidor) && !(R.veredicto && f.etiqueta === "Velocidad de corte")
                        return (
                        <div key={f.etiqueta} className={`flex flex-col gap-1 border-t border-[#F0EEE7] py-2.5 ${f.destacado ? "sm:col-span-2" : ""} ${fuera ? "-mx-2 rounded-[8px] bg-[#FFF6E8] px-2" : ""}`}>
                          <div className="flex items-baseline justify-between gap-3">
                            <dt className="text-[14.5px] text-[#40403A]">
                              <T>{f.etiqueta}</T>
                              {fuera && <span className="ml-1.5 rounded-full bg-[#FBE3C0] px-1.5 py-0.5 text-[10.5px] font-bold uppercase text-[#8A5A12]"><T>Fuera de rango</T></span>}
                            </dt>
                            <dd className={`m-0 text-right font-bold ${fuera ? "text-[#A15C07]" : "text-[#142033]"} ${/^[≈<>\d$-]/.test(f.valor) ? "font-mono" : ""} ${f.destacado ? "text-[21px]" : "text-[16.5px]"}`}><T>{f.valor}</T></dd>
                          </div>
                          {f.medidor && <MedidorBarra m={f.medidor} />}
                          {f.nota && <dd className="m-0 text-[12.5px] leading-snug text-[#6B6A63]"><T>{f.nota}</T></dd>}
                          <dd className="m-0"><Glosa texto={glosa(proceso.id, f.etiqueta)} /></dd>
                        </div>
                        )
                      })}
                    </dl>
                    {b.titulo === "Qué cambiar" && R.sugerencia && aplicada !== R.sugerencia.texto && (
                      <button type="button" onClick={() => ponerVarios(R.sugerencia!.campos, true, R.sugerencia!.texto)} className="mt-2 min-h-[44px] rounded-full bg-[#C2560A] px-4 text-[14px] font-semibold text-white" data-testid="aplicar-que-cambiar">
                        <T>{R.sugerencia.texto}</T>
                      </button>
                    )}
                  </div>
                )
              })}
              {R.avisos.length > 0 && (
                <div className="rounded-[16px] border border-[#F2C98F] bg-[#FFF6E8] px-4 py-3">
                  <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#8A5A12]">
                    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M10 3l8 14H2L10 3z" strokeLinejoin="round" /><path d="M10 8.5v4M10 14.8v.2" strokeLinecap="round" /></svg>
                    <T>{R.estado === "mal" || (!R.estado && R.confianza < 80) ? "Revisa antes de cortar" : "Para tomar en cuenta"}</T>
                  </span>
                  <ul className="m-0 mt-1.5 flex flex-col gap-1.5 pl-5 text-[13.5px] leading-snug text-[#5A3A12]">
                    {R.avisos.map((a) => (
                      <li key={a}><T>{a}</T></li>
                    ))}
                  </ul>
                </div>
              )}
              {/* Ronda 5: de la calculadora al precio, con material y espesor puestos */}
              {(() => {
                const fMat = calc.campos.find((f) => f.k === "material")
                const mat = fMat?.opciones?.find((o) => String(o.v) === String(e.material ?? ""))?.t
                const esp = medidaMm(e.espesor)
                const material = [mat, esp ? `${esp} mm` : ""].filter(Boolean).join(" ")
                const q = new URLSearchParams({ ...(material ? { material } : {}), descripcion: `Pieza en ${proceso.nombre}${material ? `, ${material}` : ""}` })
                return (
                  <LocalizedClientLink
                    href={`/cotizar?${q.toString()}`}
                    className="inline-flex justify-center rounded-[12px] bg-[#C2560A] px-5 py-3 text-[15px] font-semibold text-white hover:brightness-110"
                    data-testid="cotizar-esta-pieza"
                  >
                    <T>Cotizar esta pieza</T> →
                  </LocalizedClientLink>
                )
              })()}
              {recomendados.length > 0 && busqueda && (
                <div className="rounded-[16px] border border-[#E7E4DC] bg-white p-4">
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#9A978C]"><T>Para este trabajo, en la tienda HETNA</T></span>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {recomendados.map((x) => (
                      <ProductCard key={x.id} product={x} className="w-full min-w-0 lg:w-full" />
                    ))}
                  </div>
                </div>
              )}
              {R.bloques.length > 0 && (
                <form onSubmit={mandarCorreo} className="flex flex-col gap-2 rounded-[16px] border border-[#E7E4DC] bg-white px-4 py-3.5">
                  <label htmlFor="calc-correo" className="text-[14px] font-bold text-[#142033]"><T>Mándame estos parámetros por correo</T></label>
                  <span className="text-[12.5px] text-[#6B6A63]"><T>Te llega la liga para abrir este mismo cálculo cuando estés en la máquina.</T></span>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="calc-correo"
                      type="email"
                      required
                      maxLength={120}
                      value={correo}
                      onChange={(x) => setCorreo(x.target.value)}
                      placeholder="tu@correo.com"
                      autoComplete="email"
                      className="min-w-0 flex-1 rounded-[10px] border border-[#DEDACF] bg-[#FBFAF7] px-3 py-2.5 text-[15px] text-[#142033] outline-none focus:border-[#C2560A] focus:bg-white"
                    />
                    <button type="submit" disabled={envio.estado === "enviando"} className="rounded-[10px] bg-[#142033] px-4 py-2.5 text-[14px] font-bold text-white hover:bg-[#1E2E47] disabled:opacity-60">
                      <T>{envio.estado === "enviando" ? "Enviando…" : "Enviar"}</T>
                    </button>
                  </div>
                  <label className="flex items-start gap-2 text-[12.5px] text-[#6B6A63]">
                    <input type="checkbox" checked={aceptaNovedades} onChange={(x) => setAceptaNovedades(x.target.checked)} className="mt-0.5 h-4 w-4 accent-[#C2560A]" />
                    <T>Quiero recibir consejos y ofertas de HETNA CNC (puedes darte de baja cuando quieras).</T>
                  </label>
                  {envio.texto && (
                    <span role="status" className={`text-[12.5px] ${envio.estado === "ok" ? "text-[#16794F]" : "text-[#B3261E]"}`}>
                      <T>{envio.texto}</T>
                    </span>
                  )}
                </form>
              )}
              {R.consejos.length > 0 && (
                <div className="rounded-[16px] border border-[#E7E4DC] bg-white px-4 py-3">
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#9A978C]"><T>Consejos para este caso</T></span>
                  <ul className="m-0 mt-1.5 flex list-none flex-col gap-1.5 p-0 text-[13.5px] leading-snug text-[#1B1B18]">
                    {R.consejos.map((c) => (
                      <li key={c} className="flex gap-2">
                        <span className="mt-[3px] h-4 w-4 flex-none rounded-full bg-[#E6F4EC] text-center text-[11px] font-bold leading-4 text-[#16794F]">✓</span>
                        <span><T>{c}</T></span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {R.supuestos.length > 0 && (
                <p className="m-0 text-[12px] leading-snug text-[#6B6A63]">
                  <strong><T>Cómo se calculó:</T></strong> <T>{R.supuestos.join(" ")}</T>
                </p>
              )}
              <p className="m-0 text-[12px] leading-snug text-[#6B6A63]"><T>Son puntos de partida calculados con rangos de fabricantes y los límites de tu máquina. Prueba siempre primero en un retazo del mismo material.</T></p>
            </>
          )}
          {/* ¿No tienes la máquina? Un taller de la red lo fabrica (herramientas → marketplace) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#F2A65A] bg-[#FFF6EE] px-4 py-3.5">
            <div className="min-w-0">
              <p className="m-0 text-[14.5px] font-bold text-[#142033]"><T>¿No tienes la máquina?</T></p>
              <p className="m-0 text-[13px] text-[#6B6A63]"><T>Un taller de la red lo fabrica: cuéntanos tu pieza y los talleres te mandan su precio.</T></p>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRECIO_INSTANTE[procesoId] && (
                <LocalizedClientLink href={PRECIO_INSTANTE[procesoId]} className="rounded-[10px] border border-[#C2560A] px-4 py-2 text-[14px] font-bold text-[#B34D07] no-underline hover:bg-white">
                  <T>Cotizar paso a paso</T>
                </LocalizedClientLink>
              )}
              <LocalizedClientLink
                href={`/cotizar?servicio=${encodeURIComponent(SERVICIO_DE[procesoId] || "Otro")}`}
                className="rounded-[10px] bg-[#C2560A] px-4 py-2 text-[14px] font-bold text-white no-underline hover:bg-[#A84A08]"
              >
                <T>Pedir a un taller</T>
              </LocalizedClientLink>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E7E4DC] bg-white px-4 py-3.5">
            <div className="min-w-0">
              <p className="m-0 text-[14.5px] font-bold text-[#142033]"><T>¿Quieres cotizar con estos tiempos?</T></p>
              <p className="m-0 text-[13px] text-[#6B6A63]"><T>La app HETNA CNC convierte el tiempo de máquina en precio con tus costos.</T></p>
            </div>
            <LocalizedClientLink href="/servicios/cotizador-cnc" className="rounded-[10px] bg-[#C2560A] px-4 py-2 text-[14px] font-bold text-white no-underline hover:bg-[#A84A08]">
              <T>Conocer la app</T>
            </LocalizedClientLink>
          </div>
        </section>
      </div>
    </div>
  )
}
