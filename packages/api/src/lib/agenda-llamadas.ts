// @ts-nocheck
// Llamadas con Vladimir agendadas desde el WhatsApp (pedido de Vlado, 29 nov
// 2026), en su Google Calendar.
//
// Configuración (en el .env del backend; sin esto, el Agente sólo te avisa por
// Telegram para que tú llames):
//   GOOGLE_CALENDAR_ID   el correo de tu calendario (p. ej. tucorreo@gmail.com)
//   GOOGLE_SA_EMAIL      el correo de la cuenta de servicio de Google Cloud
//   GOOGLE_SA_KEY        su llave privada (el "private_key" del JSON, con \n)
//   AGENDA_HORARIO       días y horas, por omisión "1-5 10-18" (lunes a viernes de 10 a 18 h)
//   AGENDA_MINUTOS       duración de cada llamada, por omisión 15
// La cuenta de servicio sólo ve el calendario que compartas con ella
// ("Hacer cambios en eventos"). Sin librerías: JWT firmado con crypto.
import { createSign } from "crypto"

const ZONA = "America/Mexico_City"
const API = "https://www.googleapis.com/calendar/v3"
export const agendaLista = () => !!(process.env.GOOGLE_CALENDAR_ID && process.env.GOOGLE_SA_EMAIL && process.env.GOOGLE_SA_KEY)
const minutos = () => Math.max(10, Number(process.env.AGENDA_MINUTOS || 15))

/** "1-5 10-18" → días (0 = domingo) y horas. */
export function leerHorario(h = process.env.AGENDA_HORARIO || "1-5 10-18") {
  const m = String(h).match(/^\s*(\d)\s*-\s*(\d)\s+(\d{1,2})\s*-\s*(\d{1,2})\s*$/)
  if (!m) return { dias: [1, 2, 3, 4, 5], desde: 10, hasta: 18 }
  const [a, b, desde, hasta] = m.slice(1).map(Number)
  const dias: number[] = []
  for (let d = a; d <= b; d++) dias.push(d % 7)
  return { dias, desde, hasta }
}

// Hora de Ciudad de México (sin horario de verano desde 2022: UTC−6)
const OFFSET_MX = -6
const aMx = (d: Date) => new Date(d.getTime() + OFFSET_MX * 3_600_000)
const deMx = (anio: number, mes: number, dia: number, hora: number, min = 0) => new Date(Date.UTC(anio, mes, dia, hora - OFFSET_MX, min))

/**
 * Horarios candidatos de los próximos días hábiles, a partir de 2 h desde
 * ahora, cada media hora, y quitando lo ocupado. Devuelve hasta `n`, repartidos.
 */
export function candidatos(ocupado: { inicio: Date; fin: Date }[], ahora = new Date(), n = 3) {
  const { dias, desde, hasta } = leerHorario()
  const dur = minutos() * 60_000
  const libres: Date[] = []
  const minimo = ahora.getTime() + 2 * 3_600_000
  const hoy = aMx(ahora)
  for (let k = 0; k < 7 && libres.length < 40; k++) {
    const dia = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() + k))
    if (!dias.includes(dia.getUTCDay())) continue
    for (let h = desde; h < hasta; h += 0.5) {
      const ini = deMx(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), Math.floor(h), h % 1 ? 30 : 0)
      const fin = new Date(ini.getTime() + dur)
      if (ini.getTime() < minimo || fin.getTime() > deMx(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), hasta).getTime()) continue
      if (ocupado.some((o) => ini < o.fin && fin > o.inicio)) continue
      libres.push(ini)
    }
  }
  // Repartidos: el primero libre, uno al día siguiente y otro más adelante (distinto horario del día)
  const elegidos: Date[] = []
  const diaDe = (d: Date) => aMx(d).toISOString().slice(0, 10)
  for (const d of libres) {
    if (elegidos.length >= n) break
    if (!elegidos.some((e) => diaDe(e) === diaDe(d))) elegidos.push(d)
  }
  for (const d of libres) {
    if (elegidos.length >= n) break
    if (!elegidos.some((e) => e.getTime() === d.getTime())) elegidos.push(d)
  }
  return elegidos.sort((a, b) => a.getTime() - b.getTime())
}

export const textoHorario = (d: Date) =>
  d.toLocaleString("es-MX", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: ZONA })

// ---------------------------------------------------------------------
// Google
// ---------------------------------------------------------------------

const tokens = new Map<string, { valor: string; vence: number }>()
/** Token de la cuenta de servicio para un permiso (calendario por omisión; Drive lo usa el generador de banners). */
export const googleListo = () => !!(process.env.GOOGLE_SA_EMAIL && process.env.GOOGLE_SA_KEY)
export async function tokenGoogle(permiso = "https://www.googleapis.com/auth/calendar") {
  const token = tokens.get(permiso)
  if (token && token.vence > Date.now() + 60_000) return token.valor
  const b64 = (o: any) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url")
  const ahora = Math.floor(Date.now() / 1000)
  const cabeza = b64({ alg: "RS256", typ: "JWT" })
  const cuerpo = b64({ iss: process.env.GOOGLE_SA_EMAIL, scope: permiso, aud: "https://oauth2.googleapis.com/token", iat: ahora, exp: ahora + 3600 })
  const firma = createSign("RSA-SHA256").update(`${cabeza}.${cuerpo}`).sign(String(process.env.GOOGLE_SA_KEY).replace(/\\n/g, "\n"), "base64url")
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${cabeza}.${cuerpo}.${firma}` }),
    signal: AbortSignal.timeout(20_000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.access_token) throw new Error(`Google token ${r.status}: ${String(d.error_description || d.error || "").slice(0, 150)}`)
  tokens.set(permiso, { valor: d.access_token, vence: Date.now() + Number(d.expires_in || 3600) * 1000 })
  return d.access_token as string
}

async function google(ruta: string, cuerpo: any) {
  const r = await fetch(`${API}${ruta}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await tokenGoogle()}`, "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(20_000),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`Google Calendar ${r.status}: ${String(d?.error?.message || "").slice(0, 200)}`)
  return d
}

/** Horarios libres de los próximos días (consulta lo ocupado en tu calendario). */
export async function horariosLibres(n = 3) {
  const ahora = new Date()
  const hasta = new Date(Date.now() + 8 * 864e5)
  const cal = process.env.GOOGLE_CALENDAR_ID
  const d = await google("/freeBusy", { timeMin: ahora.toISOString(), timeMax: hasta.toISOString(), timeZone: ZONA, items: [{ id: cal }] })
  const ocupado = ((d.calendars?.[cal]?.busy || []) as any[]).map((b) => ({ inicio: new Date(b.start), fin: new Date(b.end) }))
  return candidatos(ocupado, ahora, n)
}

/** Aparta la llamada en tu calendario. Antes revisa que siga libre. */
export async function agendarLlamada(inicio: Date, d: { numero: string; nombre?: string; tema?: string }) {
  const fin = new Date(inicio.getTime() + minutos() * 60_000)
  const cal = process.env.GOOGLE_CALENDAR_ID
  const fb = await google("/freeBusy", { timeMin: inicio.toISOString(), timeMax: fin.toISOString(), timeZone: ZONA, items: [{ id: cal }] })
  if ((fb.calendars?.[cal]?.busy || []).length) return { ok: false as const, motivo: "ocupado" }
  const ev = await google(`/calendars/${encodeURIComponent(cal)}/events`, {
    summary: `Llamada HETNA · ${d.nombre || `+${d.numero}`}`,
    description: `Agendada por el Agente de WhatsApp.\nTeléfono: +${d.numero}\nWhatsApp: https://wa.me/${d.numero}\n\n${d.tema || ""}`.slice(0, 2000),
    start: { dateTime: inicio.toISOString(), timeZone: ZONA },
    end: { dateTime: fin.toISOString(), timeZone: ZONA },
    reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 10 }] },
  })
  return { ok: true as const, id: ev.id, liga: ev.htmlLink }
}
