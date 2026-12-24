// Pantalla "TikTok" del panel del taller (/seller/tiktok): el taller conecta su
// propia cuenta y publica sus videos. La pantalla está en lib/tiktok-compositor.tsx.
// API: /vendor/hetna-tiktok (packages/api/src/lib/tiktok-directo.ts)
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useEffect, useState } from "react"
import { useIdiomaPanel } from "../../lib/idioma"
import { TikTokCompositor } from "../../lib/tiktok-compositor"

const Nota = (props: any) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M10 10a5 5 0 1 0 5 5V3c.4 3 2.5 4.8 5 5" />
  </svg>
)

export const config: RouteConfig = {
  label: "TikTok",
  // Nombre traducido con src/i18n/{es,en}.json (llave = texto en español)
  translationNs: "translation",
  icon: Nota,
}

type Regreso = { ok: boolean; es: string; en: string }
const RUTA = "/vendor/hetna-tiktok"

// TikTok regresa a /r/tiktok-callback y de ahí aquí, con el código en el #. Se
// termina con la sesión del taller: el servidor sólo lo acepta si este mismo
// taller empezó la conexión. Se lee una vez y se borra de la barra.
let pendiente: Promise<Regreso | null> | null = null
async function terminar(): Promise<Regreso | null> {
  const q = new URLSearchParams(window.location.hash.slice(1))
  if (!q.has("state") && !q.has("error")) return null
  window.history.replaceState(null, "", window.location.pathname)
  if (q.has("error")) return { ok: false, es: "No se conectó TikTok: se canceló o no se aceptaron los permisos. Puedes intentarlo otra vez.", en: "TikTok was not connected: it was cancelled or the permissions were not accepted. You can try again." }
  try {
    const r = await fetch(RUTA, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "terminar", code: q.get("code"), state: q.get("state") }) })
    const d = await r.json().catch(() => ({}))
    if (r.ok) return { ok: true, es: `¡Listo! TikTok quedó conectado${d.usuario ? ` (${d.usuario})` : ""}.`, en: `Done! TikTok is connected${d.usuario ? ` (${d.usuario})` : ""}.` }
    return { ok: false, es: d.message || "No se pudo conectar TikTok.", en: d.message_en || "TikTok could not be connected." }
  } catch {
    return { ok: false, es: "No se pudo conectar TikTok. Intenta otra vez.", en: "TikTok could not be connected. Try again." }
  }
}

const TikTokPage = () => {
  const idioma = useIdiomaPanel()
  const [regreso, setRegreso] = useState<Regreso | null>(null)
  const [listo, setListo] = useState(false)
  useEffect(() => {
    pendiente ??= terminar()
    void pendiente.then((r) => {
      setRegreso(r)
      setListo(true)
      pendiente = null
    })
  }, [])
  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px 16px 80px" }}>
      {listo && <TikTokCompositor ruta={RUTA} idioma={idioma} regreso={regreso} />}
    </div>
  )
}

export default TikTokPage
