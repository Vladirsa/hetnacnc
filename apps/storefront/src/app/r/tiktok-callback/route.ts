// Regreso de TikTok (https://hetnacnc.com/r/tiktok-callback): después de que el
// dueño entra con la cuenta de TikTok de HETNA, TikTok manda aquí un código. Se
// pasa al backend (con el token interno), que lo cambia por los tokens y los
// guarda. Si quien conecta es un taller (su "state" empieza con "t"), el código se
// le regresa a SU panel y ahí se termina con su sesión. Vive bajo /r/ porque en el servidor /api/* no llega a la tienda.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

const pagina = (ok: boolean, texto: string) =>
  new Response(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>TikTok · HETNA CNC</title>
<style>body{font-family:system-ui,sans-serif;background:#FFFFFF;color:#142033;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px}main{max-width:460px;background:#fff;border-radius:16px;padding:28px;box-shadow:0 8px 30px rgba(20,32,51,.1);text-align:center}h1{font-size:22px;margin:0 0 10px;color:${ok ? "#2E9E57" : "#B3261E"}}p{line-height:1.5}</style></head>
<body><main><h1>${ok ? "✓ TikTok conectado" : "No se pudo conectar TikTok"}</h1><p>${texto}</p></main></body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }
  )

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] as string)

// Conexión desde el celular (taller de demostración de Sandbox, "state" con "m"):
// aquí no hay sesión del panel, así que antes de vincular se dice a qué taller y se
// pide confirmar. El código no se usa hasta entonces.
const confirmar = (taller: string, code: string, state: string) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>TikTok · HETNA CNC</title>
<style>body{font-family:system-ui,sans-serif;background:#FFFFFF;color:#142033;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px}main{max-width:460px;border:1px solid #E7E4DC;border-radius:16px;padding:28px;text-align:center}h1{font-size:22px;margin:0 0 10px}p{line-height:1.5}.t{font-size:20px;font-weight:700;background:#f7f7f5;border-radius:10px;padding:12px;overflow-wrap:anywhere}button{background:#C2560A;color:#fff;border:0;border-radius:10px;padding:14px 20px;font-size:16px;font-weight:700;width:100%}small{color:#6B675C;display:block;line-height:1.45;margin-top:14px}</style></head>
<body><main><h1>Link your TikTok to this workshop?</h1><p lang="es">¿Vincular tu TikTok con este taller?</p><p class="t">${esc(taller)}</p>
<form method="post" action="/r/tiktok-callback"><input type="hidden" name="code" value="${esc(code)}"><input type="hidden" name="state" value="${esc(state)}"><button type="submit">Yes, link it · Sí, vincular</button></form>
<small>If this is not your workshop, or someone else sent you this link, close this page. Nothing has been linked.<br><span lang="es">Si no es tu taller, o alguien más te mandó esta liga, cierra esta página. No se ha vinculado nada.</span></small></main></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "same-origin", "X-Robots-Tag": "noindex" } }
  )

const alBackend = async (cuerpo: Record<string, unknown>) => {
  const token = (process.env.N8N_REDES_TOKEN || "").trim().replace(/^["']|["']$/g, "")
  if (!token) return { ok: false, message: "Falta configurar el servidor (N8N_REDES_TOKEN en la tienda)." }
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/hooks/social-hub/tiktok`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-hetna-token": token },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(40_000),
    })
    const d = await r.json().catch(() => ({}))
    return r.ok && d.ok ? d : { ok: false, message: d.message || `El servidor respondió ${r.status}` }
  } catch {
    return { ok: false, message: "El servidor de HETNA no respondió. Intenta en un minuto." }
  }
}
const fallo = (d: { message?: string }) => pagina(false, esc(String(d.message || "").slice(0, 240)))

export async function GET(req: Request) {
  const u = new URL(req.url)
  const code = u.searchParams.get("code") || ""
  const state = u.searchParams.get("state") || ""
  const error = u.searchParams.get("error_description") || u.searchParams.get("error") || ""
  // Taller: va en el # para que no quede en los registros del servidor ni en el historial de otros sitios
  if (/^t[a-f0-9]{32}$/.test(state)) {
    const datos = new URLSearchParams(error || !code ? { error: error.slice(0, 200) || "sin_codigo" } : { code, state })
    return new Response(null, { status: 302, headers: { Location: `/seller/tiktok#${datos}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" } })
  }
  if (error) return pagina(false, `TikTok respondió: ${esc(error.slice(0, 200))}. Vuelve al panel y aprieta "Conectar TikTok" otra vez.`)
  if (!code || !state) return pagina(false, "Faltan datos de TikTok. Vuelve al panel y aprieta \"Conectar TikTok\".")
  if (/^m[a-f0-9]{32}$/.test(state)) {
    const d = await alBackend({ code, state, ver: true })
    return d.ok ? confirmar(String(d.taller), code, state) : fallo(d)
  }
  const d = await alBackend({ code, state })
  if (!d.ok) return fallo(d)
  return pagina(true, `${d.usuario ? `Cuenta: <b>${esc(String(d.usuario))}</b>. ` : ""}Ya puedes cerrar esta ventana y regresar al Social Hub.`)
}

/** Sólo la confirmación de la conexión desde el celular. */
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null)
  const code = String(f?.get("code") || "").slice(0, 600)
  const state = String(f?.get("state") || "")
  if (!code || !/^m[a-f0-9]{32}$/.test(state)) return pagina(false, "Faltan datos de TikTok. Pide otra liga en el panel del taller.")
  const d = await alBackend({ code, state })
  if (!d.ok) return fallo(d)
  return pagina(true, `${d.usuario ? `<b>${esc(String(d.usuario))}</b> → ` : ""}<b>${esc(String(d.taller || ""))}</b>.<br>You can close this window; the workshop panel updates by itself. · Ya puedes cerrar esta ventana; el panel del taller se actualiza solo.`)
}
