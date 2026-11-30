// Banners del inicio que genera el backend cada mes con las fotos de Drive
// (packages/api/src/lib/publicidad-banners.ts). Con x-hetna-token.
//   GET  /api/pub/generados?mes=2026-12  -> { hay: boolean }
//   POST /api/pub/generados { mes, piezas: [{ titulo, subtitulo, boton, enlace, imagen_url }] }
//        Reemplaza los generados anteriores del espacio «inicio_banners» (los
//        que suba el dueño a mano no se tocan) y vencen al terminar el mes.
import { timingSafeEqual } from "crypto"
import { revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

import { db } from "@/lib/foro/db"
import { asegurarEsquema } from "@/lib/publicidad/esquema"
import { enlaceInterno } from "@/lib/publicidad/tipos"

export const dynamic = "force-dynamic"

const ESPACIO = "inicio_banners"
const ANUNCIANTE_GENERADO = "HETNA · generado"
const limpio = (v: string) => String(v || "").trim().replace(/^["']|["']$/g, "")

function autorizado(req: NextRequest) {
  const esperado = limpio(process.env.N8N_REDES_TOKEN || "")
  const dado = limpio(req.headers.get("x-hetna-token") || "")
  return !!esperado && dado.length === esperado.length && timingSafeEqual(Buffer.from(dado), Buffer.from(esperado))
}

/** "2026-12" -> [1 dic 2026 00:00 CDMX, 1 ene 2027 00:00 CDMX] */
function rangoMes(mes: string) {
  const m = /^(\d{4})-(\d{2})$/.exec(mes)
  if (!m) return null
  const anio = Number(m[1]), num = Number(m[2])
  if (num < 1 || num > 12) return null
  return { desde: new Date(Date.UTC(anio, num - 1, 1, 6)), hasta: new Date(Date.UTC(anio, num, 1, 6)) }
}

export async function GET(req: NextRequest) {
  if (!autorizado(req)) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const r = rangoMes(req.nextUrl.searchParams.get("mes") || "")
  if (!r) return NextResponse.json({ error: "Mes no válido." }, { status: 400 })
  await asegurarEsquema()
  const q = await db().query(`select count(*)::int n from publicidad.piezas where espacio = $1 and anunciante = $2 and activo and desde = $3`, [ESPACIO, ANUNCIANTE_GENERADO, r.desde])
  return NextResponse.json({ hay: (q.rows[0]?.n ?? 0) > 0 })
}

export async function POST(req: NextRequest) {
  if (!autorizado(req)) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
  const b = (await req.json().catch(() => ({}))) as { mes?: string; piezas?: { titulo?: string; subtitulo?: string; boton?: string; enlace?: string; imagen_url?: string }[] }
  const r = rangoMes(String(b.mes || ""))
  const piezas = (b.piezas || []).filter((p) => /^https:\/\//.test(String(p.imagen_url || "")) && enlaceInterno(String(p.enlace || "/"))).slice(0, 2)
  if (!r || !piezas.length) return NextResponse.json({ error: "Faltan el mes o los banners." }, { status: 400 })
  await asegurarEsquema()
  const c = await db().connect()
  try {
    await c.query("begin")
    await c.query(`update publicidad.piezas set activo = false where espacio = $1 and anunciante = $2 and activo`, [ESPACIO, ANUNCIANTE_GENERADO])
    for (const [i, p] of piezas.entries()) {
      await c.query(
        `insert into publicidad.piezas (espacio, titulo, subtitulo, boton, enlace, imagen_url, anunciante, es_publicidad, orden, desde, hasta, activo, tipo_anunciante)
         values ($1, $2, $3, $4, $5, $6, $7, false, $8, $9, $10, true, 'hetna')`,
        [ESPACIO, String(p.titulo || "").slice(0, 120), String(p.subtitulo || "").slice(0, 240), String(p.boton || "").slice(0, 40), String(p.enlace || "/").slice(0, 300), p.imagen_url, ANUNCIANTE_GENERADO, 100 + i, r.desde, r.hasta]
      )
    }
    await c.query("commit")
  } catch (e) {
    await c.query("rollback").catch(() => null)
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  } finally {
    c.release()
  }
  revalidateTag("publicidad")
  return NextResponse.json({ ok: true, piezas: piezas.length })
}
