// @ts-nocheck
// "Cotización en 1 minuto" (dic 2026).
//
// La herramienta ya existe: es la app del Cotizador (hetnacnc.com/cotizador).
// Ahí el taller arma la cotización para cualquier cliente, saca el PDF con su
// logo y datos, la manda por WhatsApp y el cliente la abre en la liga pública
// hetnacnc.com/c/<token>, donde puede aceptarla y pagar el anticipo
// (packages/api/src/lib/cotizacion-liga.ts: Mercado Pago o PayPal del taller,
// o comprobante de transferencia). Esta página la pone a la vista en el panel
// del taller y lo lleva directo a la app, o a activarla si todavía no la tiene.
// Para saber si ya la tiene reusa GET /vendor/hetna-precio-firme ({ app }).
import { T } from "../../lib/idioma"
import { useEffect, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Hoja = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6M8 13h8M8 17h5" />
  </svg>
)

export const config: RouteConfig = {
  label: "Cotización en 1 minuto",
  translationNs: "translation",
  icon: Hoja,
}

export const APP_COTIZADOR = "https://hetnacnc.com/cotizador/"
export const CONOCER_COTIZADOR = "https://hetnacnc.com/mx/servicios/cotizador-cnc"

const S = {
  page: { maxWidth: 860, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit" },
  h1: { fontSize: 22, fontWeight: 700, margin: 0 },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 20px", lineHeight: 1.5 },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 16, marginBottom: 14 },
  titulo: { fontSize: 15, fontWeight: 700, margin: "0 0 8px" },
  lista: { margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.7 },
  hint: { color: "#6B675C", fontSize: 13, margin: 0, lineHeight: 1.5 },
  btn: { background: "#111", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 600, fontSize: 14, cursor: "pointer", display: "inline-block", textDecoration: "none", marginTop: 12 },
}

export default function CotizacionRapida() {
  const [app, setApp] = useState<boolean | null>(null)

  useEffect(() => {
    fetch("/vendor/hetna-precio-firme", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setApp(Boolean(d?.app)))
      .catch(() => setApp(false))
  }, [])

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Cotización en 1 minuto</T></h1>
      <p style={S.sub}>
        <T>Deja la libreta, el Word y los mensajes largos de WhatsApp. Arma la cotización de cualquier cliente, aunque no haya llegado por HETNA, y mándasela lista para aceptar y pagar.</T>
      </p>

      <section style={S.card}>
        <p style={S.titulo}><T>Qué recibe tu cliente</T></p>
        <ul style={S.lista}>
          <li><T>Un PDF con tu logo y tus datos, sin marca de agua.</T></li>
          <li><T>Un mensaje de WhatsApp ya escrito con el desglose, que tú envías desde tu teléfono.</T></li>
          <li><T>Una liga donde acepta la cotización y paga el anticipo a tu cuenta de Mercado Pago o PayPal, o sube su comprobante de transferencia.</T></li>
        </ul>
      </section>

      {app === true && (
        <section style={S.card}>
          <p style={S.titulo}><T>Tu app del Cotizador ya está lista</T></p>
          <p style={S.hint}><T>Entra con el mismo correo de tu taller, toca Cotizar y agrega tus conceptos. Para cobrar en línea, conecta Mercado Pago o PayPal en la configuración de la app.</T></p>
          <a href={APP_COTIZADOR} target="_blank" rel="noreferrer" style={S.btn}>
            <T>Hacer una cotización</T>
          </a>
        </section>
      )}

      {app === false && (
        <section style={S.card}>
          <p style={S.titulo}><T>Activa la app del Cotizador</T></p>
          <p style={S.hint}><T>Ábrela con el mismo correo de tu taller para que quede ligada a este panel. Ahí capturas tu logo, tus datos y tus precios una sola vez.</T></p>
          <a href={CONOCER_COTIZADOR} target="_blank" rel="noreferrer" style={S.btn}>
            <T>Conocer la app del Cotizador</T>
          </a>
        </section>
      )}

      {app === null && <p style={S.hint}><T>Cargando…</T></p>}
    </div>
  )
}
