// @ts-nocheck
// Generador de los 2 banners del inicio de cada mes (pedido de Vlado, 30 nov
// 2026): toma las fotos de herramientas de sus carpetas de Google Drive, arma
// el diseño con el texto del calendario del mes y lo deja en Publicidad
// (espacio «inicio_banners», del 1 al último día del mes).
//
// - El texto sale del calendario de la tienda (/api/pub/banners-mes, el mismo
//   de apps/storefront/src/lib/hetna/banners-mes.ts): sólo ofertas reales.
// - La foto se elige por el nombre del archivo (fresa, broca, resina…) según
//   el banner; si ninguna coincide, una al azar que no se usó el mes pasado.
// - Si algo falla, se quedan los del mes anterior hasta que venzan y después
//   salen los del calendario dibujados por la tienda: el inicio nunca queda vacío.
//
// Configuración (.env del backend):
//   PUBLICIDAD_DRIVE_CARPETAS  ids de las carpetas de Drive separados por coma
//   GOOGLE_SA_EMAIL / GOOGLE_SA_KEY  la cuenta de servicio del calendario; las
//                              carpetas se comparten con ella como Lector y en
//                              Google Cloud se activa la Drive API
//   PUBLICIDAD_BANNERS=off     lo apaga
import fs from "fs"
import os from "os"
import path from "path"

import { STORE_URL } from "./licitacion"

const DRIVE = "https://www.googleapis.com/drive/v3"
const PERMISO_DRIVE = "https://www.googleapis.com/auth/drive.readonly"
export const W = 1200
export const H = 520

export const carpetasDrive = () =>
  String(process.env.PUBLICIDAD_DRIVE_CARPETAS || "")
    .split(/[,\s]+/)
    .map((x) => x.trim())
    .filter((x) => /^[A-Za-z0-9_-]{10,80}$/.test(x))

export const generadorListo = () => {
  const { googleListo } = require("./agenda-llamadas")
  return (process.env.PUBLICIDAD_BANNERS || "").toLowerCase() !== "off" && googleListo() && carpetasDrive().length > 0
}

export type BannerMes = { etiqueta: string; titulo: string; texto: string; boton: string; liga: string; busqueda?: string; tono: string; cupon?: { codigo: string; condiciones: string } }
export type FotoDrive = { id: string; nombre: string; mime: string }

// ---------------------------------------------------------------------
// Elegir la foto
// ---------------------------------------------------------------------

const norm = (t: string) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

// Palabras del banner → palabras que suelen venir en el nombre de las fotos
const SINONIMOS: Record<string, string[]> = {
  fresa: ["fresa", "end mill", "endmill", "molino", "nose ball", "ball", "vsharp", "v-bit", "punta", "cortador", "hrc", "ucheer", "xcan", "amana"],
  broca: ["broca", "espiral", "escariador", "drill"],
  herramienta: ["fresa", "broca", "end mill", "molino", "cortador", "punta", "escariador"],
  resina: ["resina", "pigmento", "epoxi"],
  regalo: ["tarjeta", "regalo"],
}

/** Puntaje de una foto para un banner (más es mejor). */
export function puntajeFoto(f: FotoDrive, b: BannerMes) {
  const nombre = norm(f.nombre)
  const claves = new Set<string>()
  for (const w of norm(`${b.busqueda || ""} ${b.titulo} ${b.etiqueta}`).split(/[^a-z0-9]+/).filter((x) => x.length >= 4)) {
    claves.add(w.replace(/s$/, ""))
    for (const [k, lista] of Object.entries(SINONIMOS)) if (w.startsWith(k)) lista.forEach((x) => claves.add(x))
  }
  let p = 0
  for (const c of claves) if (nombre.includes(c)) p += c.length
  // Las que parecen tablas de medidas o capturas viejas de la página, al final
  if (/medida|http|wp-content|copia/.test(nombre)) p -= 50
  return p
}

/** Elige una foto para cada banner, sin repetir y evitando las del mes pasado. */
export function elegirFotos(fotos: FotoDrive[], banners: BannerMes[], usadasAntes: Set<string>, semilla: number) {
  const disponibles = fotos.filter((f) => /^image\/(png|jpeg|webp)$/.test(f.mime))
  const elegidas: (FotoDrive | null)[] = []
  const ya = new Set<string>()
  banners.forEach((b, i) => {
    const candidatas = disponibles
      .filter((f) => !ya.has(f.id))
      .map((f, k) => ({ f, p: puntajeFoto(f, b) - (usadasAntes.has(f.id) ? 5 : 0) + (((k + 1) * 7919 + semilla * 104729 + i * 31) % 97) / 1000 }))
      .sort((a, z) => z.p - a.p)
    const f = candidatas[0]?.f || null
    if (f) ya.add(f.id)
    elegidas.push(f)
  })
  return elegidas
}

// ---------------------------------------------------------------------
// Diseño
// ---------------------------------------------------------------------

const TONOS: Record<string, [string, string]> = {
  naranja: ["#C2560A", "#E07A2C"],
  azul: ["#142033", "#24406b"],
  verde: ["#1E6B3A", "#2E8B57"],
  rojo: ["#A3162B", "#D2384F"],
  morado: ["#4B2A7B", "#6E45A8"],
}
const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** HTML del banner (1200 × 520). `foto` es una ruta o liga a la imagen del producto. */
export function htmlBanner(b: BannerMes, foto: string | null, fuentes: string) {
  const [c1, c2] = TONOS[b.tono] || TONOS.naranja
  const tt = b.titulo.length > 34 ? 50 : b.titulo.length > 24 ? 58 : 66
  const f = (n: number) => `url("file://${path.join(fuentes, `Archivo-${n}.ttf`)}")`
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "A9"; src: ${f(900)}; }
@font-face { font-family: "A8"; src: ${f(800)}; }
@font-face { font-family: "A5"; src: ${f(500)}; }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
body { background: linear-gradient(120deg, ${c1}, ${c2}); color: #fff; font-family: "A5", sans-serif; position: relative; }
.rueda { position: absolute; left: -120px; bottom: -160px; width: 420px; height: 420px; border-radius: 50%; border: 46px dashed rgba(255,255,255,0.10); }
.texto { position: absolute; left: 64px; top: 72px; bottom: 22px; width: 620px; display: flex; flex-direction: column; justify-content: center; gap: 12px; }
.etiqueta { font-family: "A8"; font-size: 20px; letter-spacing: 3px; text-transform: uppercase; opacity: .88; }
.titulo { font-family: "A9"; font-size: ${tt}px; line-height: 1.02; letter-spacing: -1.5px; }
.sub { font-size: 25px; line-height: 1.3; opacity: .94; max-width: 560px; }
.cupon { font-size: 16px; line-height: 1.35; opacity: .95; max-width: 580px; }
.cupon b { display: inline-block; border: 2px dashed rgba(255,255,255,.85); border-radius: 8px; padding: 2px 10px; margin-right: 8px; font-family: "A9"; font-size: 20px; letter-spacing: 1.5px; }
.boton { margin-top: 10px; align-self: flex-start; background: #fff; color: #142033; font-family: "A8"; font-size: 23px; padding: 14px 28px; border-radius: 999px; }
.marca { position: absolute; left: 64px; top: 34px; font-family: "A9"; font-size: 22px; letter-spacing: 1px; opacity: .95; }
.marca b { color: #FFD9BF; }
.foto { position: absolute; right: 56px; top: 50%; transform: translateY(-50%); width: 420px; height: 420px; border-radius: 34px; background: #fff; box-shadow: 0 24px 60px -18px rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; overflow: hidden; }
.foto img { max-width: 88%; max-height: 88%; object-fit: contain; }
.web { position: absolute; right: 56px; bottom: 18px; font-family: "A8"; font-size: 16px; opacity: .8; }
</style></head><body>
<div class="rueda"></div>
<div class="marca"><b>HETNA</b> CNC</div>
<div class="texto">
  <div class="etiqueta">${esc(b.etiqueta)}</div>
  <div class="titulo">${esc(b.titulo)}</div>
  <div class="sub">${esc(b.texto)}</div>
  ${b.cupon ? `<div class="cupon"><b>${esc(b.cupon.codigo)}</b>${esc(b.cupon.condiciones)}</div>` : ""}
  <div class="boton">${esc(b.boton)} →</div>
</div>
${foto ? `<div class="foto"><img src="${esc(foto)}"></div>` : ""}
<div class="web">hetnacnc.com</div>
</body></html>`
}

// ---------------------------------------------------------------------
// Drive y tienda
// ---------------------------------------------------------------------

async function drive(ruta: string) {
  const { tokenGoogle } = require("./agenda-llamadas")
  const r = await fetch(`${DRIVE}${ruta}`, { headers: { Authorization: `Bearer ${await tokenGoogle(PERMISO_DRIVE)}` }, signal: AbortSignal.timeout(60_000) })
  if (!r.ok) throw new Error(`Drive ${r.status}: ${(await r.text()).slice(0, 200)}`)
  return r
}

export async function fotosDeDrive(): Promise<FotoDrive[]> {
  const fotos: FotoDrive[] = []
  for (const carpeta of carpetasDrive()) {
    let pagina = ""
    for (let i = 0; i < 10; i++) {
      const q = encodeURIComponent(`'${carpeta}' in parents and mimeType contains 'image/' and trashed = false`)
      const r = await (await drive(`/files?q=${q}&fields=nextPageToken,files(id,name,mimeType)&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true${pagina ? `&pageToken=${pagina}` : ""}`)).json()
      for (const f of r.files || []) fotos.push({ id: f.id, nombre: f.name, mime: f.mimeType })
      if (!r.nextPageToken) break
      pagina = r.nextPageToken
    }
  }
  return fotos
}

/** Foto de un producto publicado de la tienda que coincide con el banner (su palabra de búsqueda). */
export async function fotoDeTienda(knex: any, b: BannerMes): Promise<string | null> {
  const q = norm(b.busqueda || "").trim()
  if (!q) return null
  const fila = await knex("product")
    .whereNull("deleted_at")
    .where("status", "published")
    .whereNotNull("thumbnail")
    .whereRaw("lower(translate(title, 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')) like ?", [`%${q}%`])
    .orderBy("created_at", "desc")
    .first("thumbnail")
  const url = String(fila?.thumbnail || "")
  return /^https:\/\//.test(url) ? url : null
}

const tienda = (ruta: string, init: RequestInit = {}) =>
  fetch(`${STORE_URL}${ruta}`, {
    ...init,
    headers: { "Content-Type": "application/json", "x-hetna-token": String(process.env.N8N_REDES_TOKEN || "").trim().replace(/^["']|["']$/g, ""), ...(init.headers || {}) },
    signal: AbortSignal.timeout(60_000),
  })

// ---------------------------------------------------------------------
// Corrida del mes
// ---------------------------------------------------------------------

/**
 * Genera y publica los 2 banners del mes. Si ya están (y no se fuerza), no hace
 * nada. Regresa lo que hizo para el registro.
 */
export async function generarBannersMes(scope: any, logger?: any, o: { forzar?: boolean } = {}) {
  if (!generadorListo()) return { hecho: false, motivo: "sin configurar (PUBLICIDAD_DRIVE_CARPETAS y la cuenta de Google)" }
  const { chromeBin } = require("./fabrica/poster")
  const { capturarHTML } = require("./fabrica/poster-limpio")
  const { carpetaFuentes } = require("./fabrica/render")
  const { subir } = require("./fabrica/index")
  if (!chromeBin()) return { hecho: false, motivo: "no hay Chrome en el servidor" }

  const cal = await (await tienda("/api/pub/banners-mes")).json()
  const mes: string = cal.mes
  const banners: BannerMes[] = (cal.banners || []).slice(0, 2)
  if (!banners.length) return { hecho: false, motivo: "la tienda no devolvió el calendario" }
  if (!o.forzar) {
    const ya = await (await tienda(`/api/pub/generados?mes=${mes}`)).json().catch(() => ({}))
    if (ya?.hay) return { hecho: false, motivo: `los banners de ${mes} ya están` }
  }

  const knex = scope.resolve(require("@medusajs/framework/utils").ContainerRegistrationKeys.PG_CONNECTION)
  const { T_CONFIG_S, asegurarSocial } = require("./social-hub")
  await asegurarSocial(knex)
  const previo = (await knex(T_CONFIG_S).where({ clave: "publicidad_banners_fotos" }).first())?.valor || {}
  const usadasAntes = new Set<string>(Array.isArray(previo.ids) ? previo.ids : [])

  const fotos = await fotosDeDrive()
  if (!fotos.length) return { hecho: false, motivo: "no hay fotos en las carpetas de Drive (¿están compartidas con la cuenta de servicio?)" }
  const semilla = Number(mes.replace("-", ""))
  const elegidas = elegirFotos(fotos, banners, usadasAntes, semilla)

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hetna-banner-"))
  const piezas: any[] = []
  try {
    for (const [i, b] of banners.entries()) {
      // Una foto de Drive sólo si tiene que ver con el banner (herramientas, resinas…);
      // si no, la de un producto real de la tienda que coincide con el banner, o sin foto
      const f = elegidas[i] && puntajeFoto(elegidas[i], b) > 0 ? elegidas[i] : null
      if (!f) elegidas[i] = null
      let rutaFoto: string | null = null
      if (!f) {
        const url = await fotoDeTienda(knex, b).catch(() => null)
        if (url) {
          const r = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null)
          if (r?.ok) {
            rutaFoto = path.join(dir, `tienda-${i}.${/\.png(\?|$)/i.test(url) ? "png" : "jpg"}`)
            fs.writeFileSync(rutaFoto, Buffer.from(await r.arrayBuffer()))
          }
        }
      }
      if (f) {
        const buf = Buffer.from(await (await drive(`/files/${f.id}?alt=media&supportsAllDrives=true`)).arrayBuffer())
        rutaFoto = path.join(dir, `foto-${i}.${f.mime.split("/")[1] === "jpeg" ? "jpg" : f.mime.split("/")[1]}`)
        fs.writeFileSync(rutaFoto, buf)
      }
      const html = path.join(dir, `banner-${i}.html`)
      fs.writeFileSync(html, htmlBanner(b, rutaFoto ? `file://${rutaFoto}` : null, carpetaFuentes()))
      const png = path.join(dir, `banner-${i}.png`)
      if (!(await capturarHTML(html, W, H, png))) throw new Error(`no se pudo dibujar el banner ${i + 1}`)
      const sharp = require("sharp")
      const webp = await sharp(png).webp({ quality: 84 }).toBuffer()
      const url = await subir(scope, `banner-inicio-${mes}-${i + 1}.webp`, "image/webp", webp)
      piezas.push({ titulo: b.titulo, subtitulo: b.texto, boton: b.boton, enlace: b.liga, imagen_url: url })
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }

  const r = await tienda("/api/pub/generados", { method: "POST", body: JSON.stringify({ mes, piezas }) })
  if (!r.ok) throw new Error(`la tienda no guardó los banners (${r.status}): ${(await r.text()).slice(0, 200)}`)
  await knex.raw(`insert into ?? (clave, valor) values ('publicidad_banners_fotos', ?::jsonb) on conflict (clave) do update set valor = excluded.valor`, [
    T_CONFIG_S,
    JSON.stringify({ mes, ids: elegidas.filter(Boolean).map((f: any) => f.id) }),
  ])
  logger?.info?.(`[publicidad-banners] ${mes}: ${piezas.length} banners con fotos de Drive (${elegidas.map((f: any) => f?.nombre || "foto de la tienda o sin foto").join(", ")})`)
  return { hecho: true, mes, piezas: piezas.length }
}
