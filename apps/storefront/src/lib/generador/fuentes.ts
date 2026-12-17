// Tipografías libres (licencia OFL) servidas por Fontsource, cargadas con
// opentype.js desde el navegador. Las usan Letreros y Llaveros.

import type { Fuente } from "@/lib/generador/letreros"

// servidos desde HETNA (app/api/fuentes): sin depender de cdn.jsdelivr.net en el navegador
const OPENTYPE = "/api/fuentes/opentype.js"
// Respaldo (dic 2026): si /api/fuentes no contesta (en el VPS esa ruta caía en el backend
// y daba 404), se baja del CDN original para que las herramientas de letras no se queden en blanco.
const CDN = "https://cdn.jsdelivr.net/npm"
export const OPENTYPE_CDN = `${CDN}/opentype.js@1.3.4/dist/opentype.min.js`
export const fuenteCdn = (t: { id: string; peso: number }, ext: "woff" | "woff2") => `${CDN}/@fontsource/${t.id}@5.3.0/files/${t.id}-latin-${t.peso}-normal.${ext}`
// huella del opentype.min.js 1.3.4 del CDN: si el archivo cambiara, el navegador no lo corre
const SRI_OPENTYPE_CDN = "sha384-3TaxGqyHrMuRIWY5Z5WHNIzgNRqGIUJE+mk6tm+g1wkm9Ux2kUyOLfy9AsNWXA6u"
// si una dirección se queda colgada (backend caído) no se espera el minuto de nginx
const ESPERA_MS = 8000
// carga un script probando cada dirección en orden
export function cargarScript(urls: { src: string; integrity?: string }[], listo: () => boolean): Promise<void> {
  return new Promise((ok, mal) => {
    const probar = (i: number) => {
      if (i >= urls.length) return mal(new Error("script"))
      const s = document.createElement("script")
      let hecho = false
      const siguiente = () => {
        if (hecho) return
        hecho = true
        clearTimeout(reloj)
        s.remove()
        probar(i + 1)
      }
      const reloj = setTimeout(siguiente, ESPERA_MS)
      s.src = urls[i].src
      if (urls[i].integrity) {
        s.integrity = urls[i].integrity!
        s.crossOrigin = "anonymous"
      }
      s.async = true
      s.onload = () => {
        if (hecho) return
        if (!listo()) return siguiente()
        hecho = true
        clearTimeout(reloj)
        ok()
      }
      s.onerror = siguiente
      document.head.appendChild(s)
    }
    probar(0)
  })
}
// baja el archivo de la tipografía: primero de HETNA, si falla del CDN
export async function bajarFuente(t: { id: string; peso: number }): Promise<ArrayBuffer> {
  for (const url of [`/api/fuentes/${t.id}-${t.peso}.woff`, fuenteCdn(t, "woff")]) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(ESPERA_MS) })
      if (r.ok) return await r.arrayBuffer()
    } catch {
      /* siguiente */
    }
  }
  throw new Error("fuente")
}

export type Tipo = { id: string; peso: number; nombre: string; grupo: "Molde" | "Cursiva" | "Esténcil" }

export const FUENTES: Tipo[] = [
  { id: "anton", peso: 400, nombre: "Anton", grupo: "Molde" },
  { id: "bebas-neue", peso: 400, nombre: "Bebas Neue", grupo: "Molde" },
  { id: "montserrat", peso: 800, nombre: "Montserrat", grupo: "Molde" },
  { id: "oswald", peso: 700, nombre: "Oswald", grupo: "Molde" },
  { id: "roboto-slab", peso: 700, nombre: "Roboto Slab", grupo: "Molde" },
  { id: "alfa-slab-one", peso: 400, nombre: "Alfa Slab", grupo: "Molde" },
  { id: "cinzel", peso: 700, nombre: "Cinzel", grupo: "Molde" },
  { id: "righteous", peso: 400, nombre: "Righteous", grupo: "Molde" },
  { id: "bungee", peso: 400, nombre: "Bungee", grupo: "Molde" },
  { id: "black-ops-one", peso: 400, nombre: "Black Ops", grupo: "Molde" },
  { id: "pacifico", peso: 400, nombre: "Pacifico", grupo: "Cursiva" },
  { id: "lobster", peso: 400, nombre: "Lobster", grupo: "Cursiva" },
  { id: "great-vibes", peso: 400, nombre: "Great Vibes", grupo: "Cursiva" },
  { id: "dancing-script", peso: 700, nombre: "Dancing Script", grupo: "Cursiva" },
  { id: "kaushan-script", peso: 400, nombre: "Kaushan", grupo: "Cursiva" },
  { id: "yellowtail", peso: 400, nombre: "Yellowtail", grupo: "Cursiva" },
  { id: "sacramento", peso: 400, nombre: "Sacramento", grupo: "Cursiva" },
  { id: "stardos-stencil", peso: 700, nombre: "Stardos Stencil", grupo: "Esténcil" },
  { id: "allerta-stencil", peso: 400, nombre: "Allerta Stencil", grupo: "Esténcil" },
]

export const archivoFuente = (t: Tipo, ext: "woff" | "woff2") => `/api/fuentes/${t.id}-${t.peso}.${ext}`

type Opentype = { parse(b: ArrayBuffer): Fuente }
let opentypeListo: Promise<Opentype> | null = null
export function cargarOpentype(): Promise<Opentype> {
  if (!opentypeListo) {
    const w = window as unknown as { opentype?: Opentype }
    opentypeListo = w.opentype
      ? Promise.resolve(w.opentype)
      : cargarScript([{ src: OPENTYPE }, { src: OPENTYPE_CDN, integrity: SRI_OPENTYPE_CDN }], () => !!w.opentype).then(() => w.opentype!)
    opentypeListo.catch(() => { opentypeListo = null })
  }
  return opentypeListo
}

const cache = new Map<string, Promise<Fuente>>()
export function cargarFuente(t: Tipo): Promise<Fuente> {
  let p = cache.get(t.id)
  if (!p) {
    p = Promise.all([cargarOpentype(), bajarFuente(t)]).then(([ot, b]) => ot.parse(b))
    p.catch(() => cache.delete(t.id))
    cache.set(t.id, p)
  }
  return p
}

// @font-face de cada tipografía para que los botones se vean con su letra
export function instalarFuentesVista() {
  const id = "hetna-fuentes-letrero"
  if (document.getElementById(id)) return
  const st = document.createElement("style")
  st.id = id
  st.textContent = FUENTES.map((t) => `@font-face{font-family:"hl-${t.id}";src:url(${archivoFuente(t, "woff2")}) format("woff2"),url(${fuenteCdn(t, "woff2")}) format("woff2");font-weight:${t.peso};font-display:swap}`).join("")
  document.head.appendChild(st)
}
