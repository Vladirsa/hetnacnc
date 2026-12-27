#!/usr/bin/env node
// Avisa por IndexNow (Bing, y con él Copilot y la búsqueda de ChatGPT; Yandex,
// Seznam, Naver) las páginas NUEVAS o CAMBIADAS del mapa del sitio.
//
// Antes sólo se avisaban los productos al publicarlos (packages/api/src/lib/
// indexnow.ts): las herramientas, guías, páginas de talleres y artículos nuevos
// esperaban a que Bing pasara a rastrear. Este guion corre al final de cada
// despliegue (scripts/desplegar.sh), compara el mapa con lo que ya avisó y manda
// sólo la diferencia. La primera vez manda todo.
//
//   node scripts/indexnow-nuevas.mjs [https://hetnacnc.com]
//
// INDEXNOW_APAGADO=1 lo apaga. INDEXNOW_PRUEBA=1 no manda nada: sólo dice qué mandaría.
// La llave no es secreta: está publicada en https://hetnacnc.com/<llave>.txt
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

const SITIO = (process.argv[2] || process.env.STOREFRONT_URL || "https://hetnacnc.com").replace(/\/$/, "")
const LLAVE = (process.env.INDEXNOW_KEY || "c934f6b0c1d9e08a18ab420b24a50e32").trim()
const DESTINO = process.env.INDEXNOW_DESTINO || "https://api.indexnow.org/indexnow"
const ARCHIVO = process.env.INDEXNOW_AVISADAS || join(homedir(), ".hetna-indexnow-avisadas.json")
const es = (v) => ["1", "true", "si"].includes(String(v || "").toLowerCase())

/** { url: lastmod | "" } de un mapa (recorre los índices de mapas). */
export async function paginasDe(mapa, traer = fetch, vistos = new Set()) {
  if (vistos.has(mapa) || vistos.size > 50) return {}
  vistos.add(mapa)
  const r = await traer(mapa, { signal: AbortSignal.timeout(30_000) })
  if (!r.ok) throw new Error(`${mapa} respondió ${r.status}`)
  const xml = await r.text()
  const limpio = (t) => t.trim().replace(/&amp;/g, "&")
  if (/<sitemapindex/i.test(xml)) {
    const hijos = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => limpio(m[1]))
    const partes = await Promise.all(hijos.map((h) => paginasDe(h, traer, vistos)))
    return Object.assign({}, ...partes)
  }
  const salida = {}
  for (const bloque of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = bloque[1].match(/<loc>([^<]+)<\/loc>/)
    if (!loc) continue
    const fecha = bloque[1].match(/<lastmod>([^<]+)<\/lastmod>/)
    salida[limpio(loc[1])] = fecha ? fecha[1].trim() : ""
  }
  return salida
}

/** Las que no se habían avisado o cambiaron de fecha. Sólo las del propio sitio. */
export function porAvisar(ahora, antes, sitio) {
  return Object.keys(ahora).filter((u) => u.startsWith(`${sitio}/`) && (!(u in antes) || antes[u] !== ahora[u]))
}

export async function avisar(urls, { sitio, llave, destino, traer = fetch }) {
  let enviadas = 0
  // IndexNow acepta hasta 10,000 por envío
  for (let i = 0; i < urls.length; i += 10_000) {
    const urlList = urls.slice(i, i + 10_000)
    const r = await traer(destino, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ host: new URL(sitio).host, key: llave, keyLocation: `${sitio}/${llave}.txt`, urlList }),
    })
    // 200 y 202 son buenos (202 = recibido, verificando la llave)
    if (!r.ok) throw new Error(`IndexNow respondió ${r.status}`)
    enviadas += urlList.length
  }
  return enviadas
}

async function principal() {
  if (es(process.env.INDEXNOW_APAGADO)) return console.log("IndexNow apagado (INDEXNOW_APAGADO).")
  let antes = {}
  if (existsSync(ARCHIVO)) {
    try { antes = JSON.parse(readFileSync(ARCHIVO, "utf8")) || {} } catch { antes = {} }
  }
  const ahora = await paginasDe(`${SITIO}/sitemap.xml`)
  const total = Object.keys(ahora).length
  // Un mapa casi vacío es una falla (API caída al armar el mapa), no un sitio sin páginas
  if (total < 50) throw new Error(`el mapa del sitio sólo trae ${total} páginas: no se avisa ni se guarda`)
  const urls = porAvisar(ahora, antes, SITIO)
  if (!urls.length) return console.log(`IndexNow: nada nuevo (${total} páginas en el mapa).`)
  if (es(process.env.INDEXNOW_PRUEBA)) return console.log(`IndexNow (prueba): mandaría ${urls.length} de ${total}. Por ejemplo:\n${urls.slice(0, 5).join("\n")}`)
  const enviadas = await avisar(urls, { sitio: SITIO, llave: LLAVE, destino: DESTINO })
  // Se guarda hasta que el aviso salió bien: si falla, la próxima vez se reintenta
  mkdirSync(dirname(ARCHIVO), { recursive: true })
  writeFileSync(`${ARCHIVO}.tmp`, JSON.stringify(ahora))
  renameSync(`${ARCHIVO}.tmp`, ARCHIVO)
  console.log(`IndexNow: ${enviadas} páginas nuevas o cambiadas avisadas (de ${total}).`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  principal().catch((e) => {
    console.log(`IndexNow: no se pudo avisar (${e.message}). Se reintenta en el próximo despliegue.`)
    process.exit(0) // nunca tumba el despliegue
  })
}
