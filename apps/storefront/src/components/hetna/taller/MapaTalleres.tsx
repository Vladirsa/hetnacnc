"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import "leaflet/dist/leaflet.css"

import type { RedPorEstado } from "@/lib/foro/red"
import type { EmpresasPorPais, PorUnirse } from "@/lib/hetna/directorio"
import type { Taller } from "@/lib/hetna/talleres"
import type { Oportunidades } from "@/lib/licitaciones-gobierno/oportunidades"

// Mapa de la red CNC por estado, con un ícono por tipo (talleres verificados,
// fundadores y de la comunidad, proveedores, profesionales y empresas del
// directorio que aún no se unen: perfiles no reclamados). El mapa SOLO
// muestra cuántos hay por estado y municipio: nunca la ubicación exacta.
const CENTROS: Record<string, [number, number]> = {
  "Aguascalientes": [21.88, -102.29], "Baja California": [30.84, -115.28], "Baja California Sur": [26.04, -111.67],
  "Campeche": [19.0, -90.5], "Chiapas": [16.75, -92.64], "Chihuahua": [28.63, -106.07],
  "Ciudad de México": [19.43, -99.13], "Coahuila": [27.06, -101.71], "Colima": [19.12, -103.89],
  "Durango": [24.56, -104.66], "Estado de México": [19.35, -99.63], "Guanajuato": [21.02, -101.26],
  "Guerrero": [17.44, -99.55], "Hidalgo": [20.48, -98.86], "Jalisco": [20.66, -103.35],
  "Michoacán": [19.57, -101.71], "Morelos": [18.68, -99.1], "Nayarit": [21.75, -104.85],
  "Nuevo León": [25.59, -99.99], "Oaxaca": [17.07, -96.72], "Puebla": [19.04, -98.2],
  "Querétaro": [20.59, -100.39], "Quintana Roo": [19.18, -88.48], "San Luis Potosí": [22.16, -100.99],
  "Sinaloa": [25.17, -107.48], "Sonora": [29.3, -110.33], "Tabasco": [17.84, -92.62],
  "Tamaulipas": [24.27, -98.84], "Tlaxcala": [19.32, -98.24], "Veracruz": [19.17, -96.13],
  "Yucatán": [20.71, -89.09], "Zacatecas": [22.77, -102.58],
}

// Centro aproximado de cada país (empresas del buscador fuera de México). Sólo un
// punto por país con cuántas hay: nunca ciudades ni direcciones.
const CENTROS_PAIS: Record<string, [number, number]> = {
  "estados unidos": [39.5, -98.35], "canada": [56.1, -106.3], "guatemala": [15.6, -90.3], "el salvador": [13.8, -88.9],
  "honduras": [14.8, -86.6], "nicaragua": [12.9, -85.0], "costa rica": [9.9, -84.1], "panama": [8.6, -80.1],
  "cuba": [21.8, -79.5], "republica dominicana": [18.9, -70.4], "puerto rico": [18.2, -66.5], "colombia": [4.6, -74.1],
  "venezuela": [7.1, -66.2], "ecuador": [-1.5, -78.4], "peru": [-9.2, -75.0], "bolivia": [-16.7, -64.7],
  "brasil": [-10.8, -52.9], "paraguay": [-23.4, -58.4], "uruguay": [-32.8, -56.0], "chile": [-33.4, -70.7],
  "argentina": [-34.6, -64.0], "espana": [40.2, -3.7], "portugal": [39.6, -8.0], "francia": [46.6, 2.4],
  "italia": [42.8, 12.6], "alemania": [51.2, 10.4], "turquia": [39.0, 35.2], "india": [22.0, 79.0],
  "china": [35.0, 104.0], "taiwan": [23.7, 121.0], "corea del sur": [36.4, 127.9], "corea": [36.4, 127.9], "japon": [36.2, 138.3],
}

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()
const CLAVES = Object.keys(CENTROS)
const estadoValido = (e?: string) => (e ? CLAVES.find((k) => sinAcentos(k) === sinAcentos(e)) : undefined)

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  )

// ---------------------------------------------------------------------
// Tipos del mapa: color e ícono (trazos de 24×24, en blanco sobre el color)
// ---------------------------------------------------------------------

type Tipo = "verificado" | "fundador" | "comunidad" | "proveedor" | "profesional" | "por_unirse" | "licitacion" | "trabajo"

const TIPOS: { id: Tipo; nombre: string; uno: string; varios: string; color: string; icono: string }[] = [
  {
    id: "verificado",
    nombre: "Talleres verificados",
    uno: "taller verificado",
    varios: "talleres verificados",
    color: "#1E7B3A",
    icono: '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  },
  {
    id: "fundador",
    nombre: "Talleres fundadores",
    uno: "taller fundador",
    varios: "talleres fundadores",
    color: "#E0A400",
    icono: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  },
  {
    id: "comunidad",
    nombre: "Talleres de la comunidad",
    uno: "taller",
    varios: "talleres de la comunidad",
    color: "#1C6FD1",
    icono: '<path d="M4 10l1.5-5h13L20 10"/><path d="M4 10a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/>',
  },
  {
    id: "proveedor",
    nombre: "Proveedores y marcas",
    uno: "proveedor o marca",
    varios: "proveedores y marcas",
    color: "#0F5A44",
    icono: '<path d="M3 20V10l5 3V10l5 3V5h4l1 15z"/><path d="M3 20h18"/><path d="M7 16.5h1.5M11 16.5h1.5"/>',
  },
  {
    id: "profesional",
    nombre: "Profesionales CNC",
    uno: "profesional CNC",
    varios: "profesionales CNC",
    color: "#6C3FC4",
    icono: '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c1.5 1.5 3.5 2.3 5.5 2.3s4-.8 5.5-2.3v-4"/><path d="M21.5 9.5v5"/>',
  },
  {
    // Directorio: empresas CNC con datos públicos que todavía no tienen cuenta
    id: "por_unirse",
    nombre: "Empresas por unirse",
    uno: "empresa por unirse",
    varios: "empresas por unirse",
    color: "#7A7F87",
    icono: '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3 2.5"/><path d="M12 8v8M8 12h8"/>',
  },
  {
    // 14 dic 2026: licitaciones de gobierno abiertas (todas, con las del giro aparte)
    id: "licitacion",
    nombre: "Licitaciones de gobierno",
    uno: "licitación de gobierno abierta",
    varios: "licitaciones de gobierno abiertas",
    color: "#B34D07",
    icono: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M9.5 12h6M9.5 15.5h6"/>',
  },
  {
    // Trabajos que publican los clientes en HETNA (licitación HETNA)
    id: "trabajo",
    nombre: "Trabajos de clientes",
    uno: "trabajo de cliente abierto",
    varios: "trabajos de clientes abiertos",
    color: "#0E7C86",
    icono: '<rect x="3.5" y="8" width="17" height="11" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3.5 13h17"/>',
  },
]

const svgIcono = (t: (typeof TIPOS)[number], tam: number) =>
  `<svg width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t.icono}</svg>`

type Grupo = { estado: string; total: number; municipios: [string, number][] }

const agrupar = (talleres: Taller[]): Map<string, Grupo> => {
  const m = new Map<string, Map<string, number>>()
  for (const t of talleres) {
    const e = estadoValido(t.perfil.estado)
    if (!e) continue
    const mun = t.perfil.ciudad?.trim() || "Otros municipios"
    const porMun = m.get(e) ?? new Map<string, number>()
    porMun.set(mun, (porMun.get(mun) ?? 0) + 1)
    m.set(e, porMun)
  }
  return new Map(
    [...m.entries()].map(([estado, porMun]) => [
      estado,
      {
        estado,
        municipios: [...porMun.entries()].sort((a, b) => b[1] - a[1]),
        total: [...porMun.values()].reduce((a, b) => a + b, 0),
      },
    ])
  )
}

// Un taller verificado cuenta como verificado aunque también sea fundador.
const tipoDeTaller = (t: Taller): Tipo => (t.verificado ? "verificado" : t.fundador ? "fundador" : "comunidad")

export const agruparPorEstado = (talleres: Taller[]): Grupo[] => [...agrupar(talleres).values()].sort((a, b) => b.total - a.total)

export default function MapaTalleres({
  talleres,
  red = {},
  porUnirse = {},
  paises = [],
  locale = "mx",
  altura = 520,
  onEstado,
  oportunidades,
  ocultosIniciales = [],
  soloOportunidades = false,
}: {
  talleres: Taller[]
  red?: RedPorEstado
  /** Empresas del directorio (perfiles no reclamados) por estado */
  porUnirse?: PorUnirse
  /** Empresas del buscador en otros países: un punto por país */
  paises?: EmpresasPorPais
  locale?: string
  altura?: number
  /** Al elegir "Ver talleres" en un globo, filtra la lista por ese estado. */
  onEstado?: (estado: string) => void
  /** Licitaciones de gobierno y trabajos de clientes por estado/país */
  oportunidades?: Oportunidades
  /** Capas que empiezan apagadas (se prenden en la simbología) */
  ocultosIniciales?: Tipo[]
  /** Mapa sólo de oportunidades (páginas de licitaciones y trabajos) */
  soloOportunidades?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [ocultos, setOcultos] = useState<Set<Tipo>>(new Set(ocultosIniciales))

  // Por estado: cuántos hay de cada tipo (y en qué municipios, para los talleres)
  const datos = useMemo(() => {
    const porTipo: Record<Tipo, Map<string, Grupo>> = {
      verificado: agrupar(talleres.filter((t) => tipoDeTaller(t) === "verificado")),
      fundador: agrupar(talleres.filter((t) => tipoDeTaller(t) === "fundador")),
      comunidad: agrupar(talleres.filter((t) => tipoDeTaller(t) === "comunidad")),
      proveedor: new Map(),
      profesional: new Map(),
      por_unirse: new Map(),
      licitacion: new Map(),
      trabajo: new Map(),
    }
    for (const [e, l] of Object.entries(oportunidades?.licitaciones || {})) {
      const estado = estadoValido(e)
      if (estado && l.total) porTipo.licitacion.set(estado, { estado, total: l.total, municipios: [] })
    }
    for (const [e, n] of Object.entries(oportunidades?.trabajos || {})) {
      const estado = estadoValido(e)
      if (!estado || !n) continue
      const previo = porTipo.trabajo.get(estado)
      porTipo.trabajo.set(estado, { estado, total: (previo?.total || 0) + n, municipios: [] })
    }
    for (const [e, g] of Object.entries(porUnirse)) {
      const estado = estadoValido(e)
      if (estado && g.total) porTipo.por_unirse.set(estado, { estado, total: g.total, municipios: g.municipios })
    }
    for (const [e, n] of Object.entries(red)) {
      const estado = estadoValido(e)
      if (!estado) continue
      for (const [tipo, total] of [["proveedor", n.proveedores], ["profesional", n.profesionales]] as const) {
        if (!total) continue
        const previo = porTipo[tipo].get(estado)
        porTipo[tipo].set(estado, { estado, total: (previo?.total || 0) + total, municipios: [] })
      }
    }
    return porTipo
  }, [talleres, red, porUnirse, oportunidades])

  const totales = useMemo(
    () => Object.fromEntries(TIPOS.map((t) => [t.id, [...datos[t.id].values()].reduce((a, g) => a + g.total, 0)])) as Record<Tipo, number>,
    [datos]
  )
  // Registrados de cada tipo, tengan o no ubicación: la simbología decía «Talleres
  // fundadores (8)» con 19 registrados, porque 11 no han puesto su ciudad y estado
  const registrados = useMemo(() => {
    const n: Partial<Record<Tipo, number>> = {}
    for (const t of talleres) n[tipoDeTaller(t)] = (n[tipoDeTaller(t)] || 0) + 1
    return n
  }, [talleres])
  const enMapa = totales.verificado + totales.fundador + totales.comunidad
  const conTalleres = useMemo(() => agruparPorEstado(talleres), [talleres])
  const enPaises = useMemo(() => paises.filter((p) => CENTROS_PAIS[sinAcentos(p.pais)] && p.total > 0), [paises])
  const totalPaises = enPaises.reduce((a, p) => a + p.total, 0)
  const licPaises = useMemo(() => (oportunidades?.licitacionesPais || []).filter((p) => CENTROS_PAIS[p.pais] && p.total > 0), [oportunidades])
  const totalLicPaises = licPaises.reduce((a, p) => a + p.total, 0)
  const slugDe = (estado: string) => {
    const e = Object.entries(oportunidades?.licitaciones || {}).find(([k]) => sinAcentos(k) === sinAcentos(estado))
    return e?.[1]
  }
  const mapaRef = useRef<import("leaflet").Map | undefined>(undefined)

  // Se guarda la función en una ref para no rehacer el mapa cuando cambia
  const [mapaActivo, setMapaActivo] = useState(false)
  const alElegir = useRef(onEstado)
  alElegir.current = onEstado

  useEffect(() => {
    let mapa: import("leaflet").Map | undefined
    let activo = true

    ;(async () => {
      const L = (await import("leaflet")).default
      if (!activo || !ref.current) return

      // Abre en México; al alejar se ven los puntos de los demás países
      // En pantalla táctil el mapa atrapaba el dedo al bajar la página (ronda 4,
      // Gaby): no se arrastra hasta que la persona lo toca una vez.
      const tactil = window.matchMedia("(pointer: coarse)").matches
      mapa = L.map(ref.current, { scrollWheelZoom: false, dragging: !tactil, maxZoom: 7, minZoom: 1, worldCopyJump: true }).setView([23.6, -102.5], 5)
      if (tactil) {
        const m = mapa
        m.once("click", () => {
          m.dragging.enable()
          setMapaActivo(true)
        })
      }
      mapaRef.current = mapa
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 7,
        attribution: "&copy; OpenStreetMap",
      }).addTo(mapa)

      // Un grupo por estado: sus íconos (uno por tipo) en fila. Los estados del
      // centro quedan muy juntos, así que los grupos se separan solos para no
      // encimarse y una línea fina los une con su estado.
      const TAM = 34
      const PASO = TAM + 4
      type Marca = { estado: string; ancho: number; marker: import("leaflet").Marker; linea: import("leaflet").Polyline; punto: import("leaflet").CircleMarker }
      const marcas: Marca[] = []

      for (const estado of CLAVES) {
        const visibles = TIPOS.filter((t) => !ocultos.has(t.id) && datos[t.id].get(estado))
        if (!visibles.length) continue
        const ancho = visibles.length * PASO - 4
        const iconos = visibles
          .map((t) => {
            const g = datos[t.id].get(estado)!
            const insignia =
              g.total > 1
                ? `<span style="position:absolute;top:-7px;right:-8px;min-width:19px;height:19px;padding:0 4px;border-radius:10px;background:#142033;color:#fff;font:700 11px/19px system-ui,sans-serif;text-align:center;border:2px solid #fff;box-sizing:border-box">${g.total}</span>`
                : ""
            return (
              `<div style="position:relative;flex:none;width:${TAM}px;height:${TAM}px;border-radius:50%;background:${t.color};border:2.5px solid #fff;box-sizing:border-box;` +
              `box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center" title="${esc(t.nombre)}: ${g.total}">` +
              `${svgIcono(t, 17)}${insignia}</div>`
            )
          })
          .join("")
        const icono = L.divIcon({
          className: "",
          html: `<div style="display:flex;gap:4px;width:${ancho}px">${iconos}</div>`,
          iconSize: [ancho, TAM],
          iconAnchor: [ancho / 2, TAM / 2],
          popupAnchor: [0, -TAM / 2],
        })

        // Globo: cada tipo con su número, municipios y a dónde ir
        const caja = document.createElement("div")
        caja.style.minWidth = "200px"
        caja.innerHTML = `<strong style="color:#142033;font-size:15px">${esc(estado)}</strong>`
        for (const t of visibles) {
          const g = datos[t.id].get(estado)!
          const fila = document.createElement("div")
          fila.style.marginTop = "8px"
          fila.innerHTML =
            `<span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;color:${t.color}">` +
            `<span style="display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:${t.color}">${svgIcono(t, 12)}</span>` +
            `${g.total} ${g.total === 1 ? esc(t.uno) : esc(t.varios)}</span>` +
            (g.municipios.length
              ? `<div style="color:#40403A;font-size:12.5px;margin:2px 0 0 26px">${g.municipios
                  .map(([mun, n]) => `${esc(mun)} (${n})`)
                  .join(" · ")}</div>`
              : "")
          if (t.id === "por_unirse") {
            const liga = document.createElement("a")
            liga.href = `/${locale}/talleres/directorio?estado=${encodeURIComponent(estado)}`
            liga.textContent = "Ver directorio (perfiles no reclamados) →"
            liga.setAttribute("style", "display:block;margin:2px 0 0 26px;font-size:12.5px;font-weight:600;color:#C2560A")
            fila.appendChild(liga)
          }
          if (t.id === "licitacion") {
            const l = slugDe(estado)
            if (l?.del_giro) {
              const giro = document.createElement("div")
              giro.setAttribute("style", "margin:2px 0 0 26px;font-size:12.5px;color:#40403A")
              giro.textContent = `${l.del_giro} para talleres (mobiliario, herrería, corte…)`
              fila.appendChild(giro)
            }
            if (l?.slug) {
              const liga = document.createElement("a")
              liga.href = `/${locale}/licitaciones-gobierno/${l.slug}`
              liga.textContent = `Ver licitaciones de ${estado} →`
              liga.setAttribute("style", "display:block;margin:2px 0 0 26px;font-size:12.5px;font-weight:600;color:#C2560A")
              fila.appendChild(liga)
            }
          }
          if (t.id === "trabajo") {
            const liga = document.createElement("a")
            liga.href = `/${locale}/trabajos?estado=${encodeURIComponent(estado)}#resultados`
            liga.textContent = "Ver trabajos de este estado →"
            liga.setAttribute("style", "display:block;margin:2px 0 0 26px;font-size:12.5px;font-weight:600;color:#C2560A")
            fila.appendChild(liga)
          }
          if (t.id === "proveedor" || t.id === "profesional") {
            const liga = document.createElement("a")
            liga.href = `/${locale}/foro-cnc/profesionales?estado=${encodeURIComponent(estado)}${t.id === "proveedor" ? "&tipo=proveedor" : ""}`
            liga.textContent = t.id === "proveedor" ? "Ver proveedores →" : "Ver profesionales →"
            liga.setAttribute("style", "display:block;margin:2px 0 0 26px;font-size:12.5px;font-weight:600;color:#C2560A")
            fila.appendChild(liga)
          }
          caja.appendChild(fila)
        }
        if (alElegir.current && visibles.some((t) => t.id === "verificado" || t.id === "fundador" || t.id === "comunidad")) {
          const boton = document.createElement("button")
          boton.type = "button"
          boton.textContent = "Ver los talleres de este estado"
          boton.setAttribute(
            "style",
            "display:block;margin-top:10px;padding:6px 10px;border-radius:8px;border:0;background:#C2560A;color:#fff;font-weight:600;font-size:13px;cursor:pointer"
          )
          boton.addEventListener("click", () => {
            alElegir.current?.(estado)
            mapa?.closePopup()
          })
          caja.appendChild(boton)
        }

        const centro = CENTROS[estado]
        const linea = L.polyline([centro, centro], { color: "#142033", weight: 1, opacity: 0.55, interactive: false }).addTo(mapa)
        const punto = L.circleMarker(centro, { radius: 3, color: "#142033", weight: 1, fillColor: "#fff", fillOpacity: 1, interactive: false }).addTo(mapa)
        const marker = L.marker(centro, { icon: icono, title: estado, alt: `Red CNC en ${estado}`, riseOnHover: true })
          .addTo(mapa)
          .bindPopup(caja)
        marcas.push({ estado, ancho, marker, linea, punto })
      }

      // Otros países: un punto punteado (como «Empresas por unirse») con el número
      const tipoPais = TIPOS.find((t) => t.id === "por_unirse")!
      if (!ocultos.has("por_unirse")) {
        for (const p of enPaises) {
          const centro = CENTROS_PAIS[sinAcentos(p.pais)]
          const icono = L.divIcon({
            className: "",
            html:
              `<div style="position:relative;width:${TAM}px;height:${TAM}px;border-radius:50%;background:${tipoPais.color};border:2.5px dashed #fff;box-sizing:border-box;` +
              `box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center" title="${esc(p.pais)}: ${p.total}">${svgIcono(tipoPais, 17)}` +
              `<span style="position:absolute;top:-7px;right:-8px;min-width:19px;height:19px;padding:0 4px;border-radius:10px;background:#142033;color:#fff;font:700 11px/19px system-ui,sans-serif;text-align:center;border:2px solid #fff;box-sizing:border-box">${p.total}</span></div>`,
            iconSize: [TAM, TAM],
            iconAnchor: [TAM / 2, TAM / 2],
            popupAnchor: [0, -TAM / 2],
          })
          L.marker(centro, { icon: icono, title: p.pais, alt: `Empresas CNC en ${p.pais}` })
            .addTo(mapa)
            .bindPopup(
              `<strong style="color:#142033;font-size:15px">${esc(p.pais)}</strong>` +
                `<div style="margin-top:6px;color:#40403A">${p.total} ${p.total === 1 ? "empresa CNC" : "empresas CNC"} por unirse a HETNA</div>` +
                `<a href="${esc(p.ruta || `/${locale}/latinoamerica`)}" style="display:block;margin-top:4px;font-size:12.5px;font-weight:600;color:#C2560A">${p.ruta && p.ruta.includes("/importacion") ? "Ver proveedores de importación →" : "Ver empresas de " + esc(p.pais) + " →"}</a>`
            )
        }
      }

      // Licitaciones de otros países: un punto naranja por país (a un lado del de
      // empresas por unirse para no encimarse)
      const tipoLic = TIPOS.find((t) => t.id === "licitacion")!
      if (!ocultos.has("licitacion")) {
        for (const p of licPaises) {
          const centro = CENTROS_PAIS[p.pais]
          const icono = L.divIcon({
            className: "",
            html:
              `<div style="position:relative;width:${TAM}px;height:${TAM}px;border-radius:50%;background:${tipoLic.color};border:2.5px solid #fff;box-sizing:border-box;` +
              `box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center" title="${esc(p.pais)}: ${p.total}">${svgIcono(tipoLic, 17)}` +
              `<span style="position:absolute;top:-7px;right:-8px;min-width:19px;height:19px;padding:0 4px;border-radius:10px;background:#142033;color:#fff;font:700 11px/19px system-ui,sans-serif;text-align:center;border:2px solid #fff;box-sizing:border-box">${p.total}</span></div>`,
            iconSize: [TAM, TAM],
            iconAnchor: [-6, TAM / 2],
            popupAnchor: [TAM / 2 + 6, -TAM / 2],
          })
          const nombre = p.pais.replace(/\b\w/g, (c) => c.toUpperCase())
          L.marker(centro, { icon: icono, title: nombre, alt: `Licitaciones de gobierno en ${nombre}` })
            .addTo(mapa)
            .bindPopup(
              `<strong style="color:#142033;font-size:15px">${esc(nombre)}</strong>` +
                `<div style="margin-top:6px;color:#40403A">${p.total} ${p.total === 1 ? "licitación de gobierno abierta" : "licitaciones de gobierno abiertas"} para talleres</div>` +
                `<a href="/${locale}/licitaciones-gobierno?pais=${esc(p.clave)}" style="display:block;margin-top:4px;font-size:12.5px;font-weight:600;color:#C2560A">Ver licitaciones de ${esc(nombre)} →</a>`
            )
        }
      }

      // Separa los grupos que se enciman (en píxeles del zoom actual)
      const acomodar = () => {
        if (!mapa) return
        const base = marcas.map((m) => mapa!.latLngToLayerPoint(CENTROS[m.estado]))
        const pos = base.map((p) => ({ x: p.x, y: p.y }))
        const alto = TAM + 6
        for (let vuelta = 0; vuelta < 80; vuelta++) {
          let movio = false
          for (let i = 0; i < marcas.length; i++) {
            for (let j = i + 1; j < marcas.length; j++) {
              const dx = pos[j].x - pos[i].x
              const dy = pos[j].y - pos[i].y
              const sx = (marcas[i].ancho + marcas[j].ancho) / 2 + 6 - Math.abs(dx)
              const sy = alto - Math.abs(dy)
              if (sx <= 0 || sy <= 0) continue
              movio = true
              // Se separan hacia arriba/abajo (lo más corto para filas anchas)
              const empuje = (sy / 2 + 0.5) * (dy >= 0 ? 1 : -1) || sy / 2 + 0.5
              pos[i].y -= empuje
              pos[j].y += empuje
            }
          }
          if (!movio) break
        }
        marcas.forEach((m, i) => {
          const ll = mapa!.layerPointToLatLng(L.point(pos[i].x, pos[i].y))
          m.marker.setLatLng(ll)
          const lejos = Math.hypot(pos[i].x - base[i].x, pos[i].y - base[i].y) > 8
          m.linea.setLatLngs(lejos ? [CENTROS[m.estado], ll] : [CENTROS[m.estado], CENTROS[m.estado]])
          m.punto.setStyle({ opacity: lejos ? 1 : 0, fillOpacity: lejos ? 1 : 0 })
        })
      }
      // Mapa alejado (para ver los demás países): los estados de México no caben
      // y el acomodo los estiraba hasta Sudamérica. Abajo de zoom 5 se juntan en
      // un solo punto «México»; al tocarlo vuelve a acercar.
      const totalMx = TIPOS.filter((t) => !ocultos.has(t.id)).reduce((a, t) => a + [...datos[t.id].values()].reduce((b, g) => b + g.total, 0), 0)
      const puntoMx = L.marker([23.6, -102.5], {
        title: "México",
        alt: "Red CNC en México",
        icon: L.divIcon({
          className: "",
          html:
            `<div style="position:relative;width:${TAM + 6}px;height:${TAM + 6}px;border-radius:50%;background:#C2560A;border:2.5px solid #fff;box-sizing:border-box;` +
            `box-shadow:0 2px 6px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:#fff;font:800 11px system-ui,sans-serif">MX` +
            `<span style="position:absolute;top:-8px;right:-10px;min-width:21px;height:21px;padding:0 4px;border-radius:11px;background:#142033;color:#fff;font:700 11px/21px system-ui,sans-serif;text-align:center;border:2px solid #fff;box-sizing:border-box">${totalMx}</span></div>`,
          iconSize: [TAM + 6, TAM + 6],
          iconAnchor: [(TAM + 6) / 2, (TAM + 6) / 2],
        }),
      }).on("click", () => mapa?.flyTo([23.6, -102.5], 5))
      const verPorEstado = () => {
        if (!mapa) return
        const lejos = mapa.getZoom() < 5
        for (const m of marcas) {
          for (const capa of [m.marker, m.linea, m.punto]) {
            if (lejos) capa.remove()
            else if (!mapa.hasLayer(capa)) capa.addTo(mapa)
          }
        }
        if (lejos && totalMx) puntoMx.addTo(mapa)
        else puntoMx.remove()
        if (!lejos) acomodar()
      }
      verPorEstado()
      mapa.on("zoomend", verPorEstado)
    })()

    return () => {
      activo = false
      mapa?.remove()
    }
  }, [datos, ocultos, locale, enPaises, licPaises])

  const alternar = (id: Tipo) =>
    setOcultos((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div>
      {!mapaActivo && (
        <p className="mb-2 text-center text-[13px] text-[#6B675C] [@media(pointer:fine)]:hidden">
          <T>Toca el mapa para moverlo</T>
        </p>
      )}
      <div
        ref={ref}
        style={{ height: altura }}
        // isolate + z-0: las capas de Leaflet (z-index 400 a 1000) quedan dentro del
        // mapa y no tapan la barra inferior del celular (z-40)
        className="relative z-0 isolate w-full overflow-hidden rounded-2xl border border-[#E7E4DC] bg-[#FFFFFF]"
        role="region"
        aria-label={soloOportunidades ? "Mapa de licitaciones y trabajos por estado" : "Mapa de la red CNC por estado"}
      />

      {/* Auditoría de mejoras, tarea 5: talleres activos y empresas por unirse
          se cuentan aparte, nunca sumados */}
      {soloOportunidades ? (
        <p className="mt-3 text-center text-[14.5px] text-[#142033]">
          <strong><T>Licitaciones de gobierno abiertas en México:</T> {totales.licitacion}</strong>
          {totalLicPaises > 0 && (
            <span className="text-[#6B675C]">
              {" "}<T>· En otros</T> {licPaises.length} <T>países:</T> {totalLicPaises}{" "}
              <button
                type="button"
                onClick={() =>
                  mapaRef.current?.flyToBounds(
                    [[23.6, -102.5] as [number, number], ...licPaises.map((p) => CENTROS_PAIS[p.pais])],
                    { padding: [30, 30], maxZoom: 4 }
                  )
                }
                className="font-semibold text-[#C2560A] underline"
              >
                <T>verlos en el mapa</T>
              </button>
            </span>
          )}
          {totales.trabajo > 0 && <span className="text-[#6B675C]"> <T>· Trabajos de clientes:</T> {totales.trabajo}</span>}
        </p>
      ) : (
      <p className="mt-3 text-center text-[14.5px] text-[#142033]" data-testid="conteo-red">
        {/* El mismo total que el directorio, y aparte cuántos tienen ubicación para salir en el mapa */}
        <strong><T>Talleres registrados:</T> {talleres.length}</strong>
        {talleres.length > enMapa && (
          <span>
            <T>{" "}</T><T>· Con ubicación en el mapa:</T> {enMapa} <T>· Sin ubicación todavía:</T> {talleres.length - enMapa}
          </span>
        )}
        {totales.por_unirse > 0 && (
          <span className="text-[#6B675C]"> <T>· Empresas por unirse (todavía sin cuenta):</T> {totales.por_unirse}</span>
        )}
        {totalPaises > 0 && (
          <span className="text-[#6B675C]">
            <T>{" "}</T><T>· En otros</T> {enPaises.length} <T>países:</T> {totalPaises}<T>{" "}</T>
            <button
              type="button"
              onClick={() =>
                // Encuadra México y todos los países con empresas (China queda del otro lado del mundo)
                mapaRef.current?.flyToBounds(
                  [[23.6, -102.5] as [number, number], ...enPaises.map((p) => CENTROS_PAIS[sinAcentos(p.pais)])],
                  { padding: [30, 30], maxZoom: 4 }
                )
              }
              className="font-semibold text-[#C2560A] underline"
            >
              <T>verlos en el mapa</T>
            </button>
          </span>
        )}
      </p>
      )}

      {/* Simbología: cada tipo se puede ocultar o mostrar */}
      <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 rounded-xl border border-[#E7E4DC] bg-[#FAF8F3] px-4 py-3">
        {TIPOS.filter((t) => totales[t.id] > 0 || (t.id === "licitacion" && totalLicPaises > 0)).map((t) => {
          const apagado = ocultos.has(t.id)
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => alternar(t.id)}
              aria-pressed={!apagado}
              title={apagado ? "Mostrar en el mapa" : "Ocultar del mapa"}
              className={`flex items-center gap-2 text-[14px] text-[#142033] transition ${apagado ? "opacity-40" : ""}`}
            >
              <span
                className="grid h-7 w-7 place-items-center rounded-full border-2 border-white shadow"
                style={{ background: t.color }}
                dangerouslySetInnerHTML={{ __html: svgIcono(t, 15) }}
              />
              <T>{t.nombre}</T> <span className="text-[#6B675C]">
                {(registrados[t.id] || 0) > totales[t.id] ? (
                  <>({totales[t.id]} <T>de</T> {registrados[t.id]} <T>en el mapa</T>)</>
                ) : (
                  <>({totales[t.id] + (t.id === "licitacion" ? totalLicPaises : 0)})</>
                )}
              </span>
            </button>
          )
        })}
      </div>

      {!soloOportunidades && (totales.licitacion > 0 || totales.trabajo > 0) && (
        <p className="mt-2 text-center text-xs text-[#6B675C]">
          <T>Toca «Licitaciones de gobierno» o «Trabajos de clientes» para ver dónde hay trabajo en el mapa.</T>
        </p>
      )}

      {conTalleres.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {conTalleres.map((g) => (
            <li key={g.estado}>
              <button
                type="button"
                onClick={() => onEstado?.(g.estado)}
                className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[#40403A] hover:bg-[#F3F2EE]"
              >
                {g.estado}: <strong>{g.total}</strong>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-[#6B675C]">
        <T>El mapa muestra cuántos hay por estado y municipio, nunca la dirección. La cotización y el contacto se hacen dentro de HETNA.</T>
        {totales.por_unirse > 0 && (
          <> <T>«Empresas por unirse» son negocios CNC con datos públicos que todavía no tienen cuenta en HETNA.</T></>
        )}
      </p>
    </div>
  )
}
