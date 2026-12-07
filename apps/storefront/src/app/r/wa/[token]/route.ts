// Mensajes que llegan al WhatsApp de HETNA (Evolution API → https://hetnacnc.com/r/wa/<token>).
// Evolution no manda encabezados propios, por eso el token interno va en la
// liga. Se saca lo necesario (número, texto, si es foto) y se pasa al backend,
// que contesta la verificación, BAJA/ALTA y las fotos del taller. Si no era
// nada de eso y está configurado N8N_WHATSAPP_WEBHOOK, se reenvía a n8n
// (respondedor de catálogo). Siempre responde 200 para que Evolution no reintente.
import { secretoIgual } from "@/lib/seguridad/secreto-igual"
import { anotarFallo, ipBloqueada, tokenLigaWhatsapp } from "@/lib/seguridad/fallos-token"
import { ipDe } from "@/lib/seguridad/ip-cliente"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const limpio = (v: string) => String(v || "").trim().replace(/^["']|["']$/g, "")
const ok = () => Response.json({ ok: true })

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  // Token de la liga: WA_WEBHOOK_TOKEN (propio de este webhook) o, mientras no
  // exista, N8N_REDES_TOKEN. Al backend siempre se le habla con N8N_REDES_TOKEN.
  const liga = tokenLigaWhatsapp()
  const esperado = limpio(process.env.N8N_REDES_TOKEN || "")
  const ip = ipDe(req.headers)
  if (ipBloqueada(ip)) return Response.json({ message: "Demasiados intentos." }, { status: 429 })
  // secretoIgual compara bytes (con acentos o emojis en la liga no truena)
  if (!liga.token || !secretoIgual(String(token || ""), liga.token)) {
    anotarFallo(ip)
    return Response.json({ message: "No autorizado." }, { status: 401 })
  }
  const crudo = await req.text()
  if (crudo.length > 150_000_000) return ok()
  let body: any = {}
  try {
    body = JSON.parse(crudo)
  } catch {
    return ok()
  }
  const data = body?.data || body
  const key = data?.key || {}
  const msg = data?.message || {}
  const imagen = msg.imageMessage
  // Diseños y planos (DXF, PDF, SVG…) llegan como documento, a veces con su leyenda
  const documento = msg.documentMessage || msg.documentWithCaptionMessage?.message?.documentMessage
  // Audios y notas de voz: el backend los baja con el id del mensaje y los pasa a texto
  const audio = msg.audioMessage
  const texto = msg.conversation || msg.extendedTextMessage?.text || imagen?.caption || documento?.caption || ""
  // Rastro mínimo (sin texto ni números completos) para revisar con pm2 logs hetna-web
  console.log(`[wa] evento=${body?.event || "?"} propio=${!!key.fromMe} jid=${String(key.remoteJid || "").replace(/^\d+(?=\d{4}@)/, "…")} alt=${key.remoteJidAlt || key.senderPn ? "sí" : "no"}`)
  // WhatsApp ya manda muchos chats con un id anónimo (@lid) en vez del número;
  // en ese caso el número real viene aparte (remoteJidAlt / senderPn).
  const candidatos = [key.remoteJid, key.remoteJidAlt, key.senderPn, data?.senderPn, key.participantPn].map((x) => String(x || ""))
  const jid = candidatos.find((x) => x.endsWith("@s.whatsapp.net")) || ""
  // Sólo mensajes de personas (no grupos, no estados) y que no mandamos nosotros
  if (!jid || String(key.remoteJid || "").endsWith("@g.us")) return ok()
  // Lo mandó HETNA: sólo se avisa al backend (si fue una persona del equipo, el respondedor se calla)
  if (key.fromMe) {
    await fetch(`${MEDUSA_BACKEND_URL}/hooks/whatsapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hetna-token": esperado },
      body: JSON.stringify({ desde_mi: true, numero: jid.replace("@s.whatsapp.net", "").replace(/\D/g, ""), mensaje_id: key.id || null, texto: String(texto).slice(0, 2000) }),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    return ok()
  }

  const mensaje = {
    numero: jid.replace("@s.whatsapp.net", "").replace(/\D/g, ""),
    texto: String(texto).slice(0, 2000),
    tipo: imagen ? "imagen" : documento ? "documento" : audio ? "audio" : "texto",
    mensaje_id: key.id || null,
    // Las fotos van como antes; los documentos (pueden pesar MB) los baja el backend con el id del mensaje
    base64: imagen || audio ? msg.base64 || data?.base64 || null : null,
    nombre_archivo: documento?.fileName || documento?.title || null,
    mimetype: (imagen || documento || audio)?.mimetype || null,
  }
  let manejado = false
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/hooks/whatsapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hetna-token": esperado },
      body: JSON.stringify(mensaje),
      signal: AbortSignal.timeout(60_000),
    })
    const res = await r.json().catch(() => ({}))
    manejado = !!res?.manejado
    console.log(`[wa] backend=${r.status} manejado=${manejado} accion=${res?.accion || "-"}`)
  } catch {
    // si el backend no contesta, se intenta con n8n
  }
  const n8n = process.env.N8N_WHATSAPP_WEBHOOK
  if (!manejado && n8n && /^https?:\/\//.test(n8n)) {
    await fetch(n8n, { method: "POST", headers: { "Content-Type": "application/json" }, body: crudo, signal: AbortSignal.timeout(20_000) }).catch(() => null)
  }
  return ok()
}
