// @ts-nocheck
// Licitaciones de GOBIERNO (de México) — distinto de "Solicitudes" (Bolsa de
// proyectos, donde los clientes piden cotización). Aquí se muestran contratos
// que publica el gobierno y que le sirven a un taller CNC/metal-mecánica.
// Ver la lista en la página pública del sitio es gratis; aquí, en el panel,
// el taller avisa que le interesa uno (requiere plan Taller o superior).
import { T, traducir } from "../../lib/idioma"
import { useEffect, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Icono = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M3 21h18M5 21V9l7-5 7 5v12M9 9v12M15 9v12" />
  </svg>
)

export const config: RouteConfig = {
  label: "Licitaciones de gobierno",
  translationNs: "translation",
  icon: Icono,
}

const VIDRIO = {
  background: "rgba(255,255,255,0.78)",
  WebkitBackdropFilter: "blur(14px) saturate(1.2)",
  backdropFilter: "blur(14px) saturate(1.2)",
  border: "1px solid rgba(20,32,51,0.06)",
  boxShadow: "0 8px 24px -12px rgba(20,32,51,0.18)",
}
const S = {
  page: { maxWidth: 980, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit" },
  h1: { fontSize: 26, fontWeight: 800, margin: 0, color: "#142033", letterSpacing: "-0.02em" },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 16px" },
  card: { ...VIDRIO, borderRadius: 16, padding: 18, marginBottom: 14 },
  tag: (bg, color) => ({ background: bg, color, borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }),
  input: { width: "100%", height: 40, border: "1px solid #D9D5C9", borderRadius: 10, padding: "0 10px", fontSize: 14, boxSizing: "border-box", background: "#fff" },
  area: { width: "100%", minHeight: 70, border: "1px solid #D9D5C9", borderRadius: 10, padding: 10, fontSize: 14, boxSizing: "border-box", fontFamily: "inherit" },
  btn: { background: "linear-gradient(180deg,#D9600B,#C2560A)", color: "#fff", border: 0, borderRadius: 10, padding: "10px 18px", fontWeight: 700, fontSize: 14, cursor: "pointer", boxShadow: "0 6px 16px -8px rgba(217,96,11,0.7)" },
  btn2: { background: "transparent", color: "#C2560A", border: "1px solid rgba(217,96,11,0.5)", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" },
}

const pesos = (n, moneda) => {
  const v = Number(n)
  if (!v) return null
  try {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda || "MXN", maximumFractionDigits: 0 }).format(v)
  } catch {
    return `$${v.toLocaleString("es-MX")}`
  }
}
const fechaCorta = (v) => (v ? new Date(v).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" }) : null)

// Mismo criterio que el resto del panel para linkear al sitio público (solicitudes/page.tsx)
const SITIO = (typeof window !== "undefined" && /localhost|127\.0\.0\.1/.test(window.location.hostname)) ? "http://localhost:8000" : "https://hetnacnc.com"

function AvisoPlan() {
  return (
    <div style={{ ...S.card, background: "#FFF8EE", border: "1px solid #F2C98F" }}>
      <b><T>Para participar necesitas el plan Taller o superior.</T></b>{" "}
      <T>Con el plan Gratis puedes ver todas las licitaciones; para que HETNA te ayude a armar tu propuesta, sube de plan.</T>{" "}
      <a href={`${SITIO}/servicios/cotizador-cnc#planes`} target="_blank" rel="noopener noreferrer" style={{ color: "#C2560A", fontWeight: 700 }}>
        <T>Ver planes</T>
      </a>
    </div>
  )
}

function Tarjeta({ lic, puedeParticipar, alParticipar }) {
  const [abierto, setAbierto] = useState(false)
  const [mensaje, setMensaje] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [msg, setMsg] = useState(null)
  const monto = pesos(lic.monto, lic.moneda)
  const limite = fechaCorta(lic.fecha_limite)

  const enviar = async () => {
    setEnviando(true)
    setMsg(null)
    try {
      const r = await fetch(`/vendor/hetna-gobierno/${encodeURIComponent(lic.id)}/participar`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensaje }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.message || String(r.status))
      setAbierto(false)
      alParticipar()
    } catch (e) {
      setMsg(e.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div style={S.card}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
        <strong style={{ fontSize: 15, color: "#142033" }}><T>{lic.titulo}</T></strong>
        {monto && <span style={S.tag("#FFF1E6", "#C2560A")}>{monto}</span>}
      </div>
      {lic.dependencia && <p style={{ margin: "4px 0 0", fontSize: 13, color: "#6B675C" }}><T>{lic.dependencia}</T></p>}
      {lic.descripcion && (
        <p style={{ margin: "8px 0 0", fontSize: 13, color: "#40403A", whiteSpace: "pre-line" }}>
          {lic.descripcion.length > 300 ? lic.descripcion.slice(0, 300) + "…" : lic.descripcion}
        </p>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginTop: 10, fontSize: 12, color: "#6B675C" }}>
        {limite ? <span><T>Cierra</T>: {limite}</span> : <span><T>Sin fecha límite publicada</T></span>}
        {lic.url_fuente && (
          <a href={lic.url_fuente} target="_blank" rel="noopener noreferrer" style={{ color: "#142033", fontWeight: 600 }}>
            <T>Ver ficha oficial</T>
          </a>
        )}
      </div>

      {lic.ya_interesado ? (
        <p style={{ marginTop: 12, fontSize: 13, color: "#1E7B3A", fontWeight: 700 }}><T>✓ Ya avisaste que te interesa. HETNA te contacta para ayudarte con la propuesta.</T></p>
      ) : !puedeParticipar ? (
        <p style={{ marginTop: 12, fontSize: 13, color: "#8A5A00" }}><T>Sube al plan Taller o superior para participar en esta licitación.</T></p>
      ) : !abierto ? (
        <button type="button" style={{ ...S.btn, marginTop: 12 }} onClick={() => setAbierto(true)}>
          <T>Quiero participar</T>
        </button>
      ) : (
        <div style={{ marginTop: 12 }}>
          <textarea
            style={S.area}
            value={mensaje}
            maxLength={600}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder={traducir("Cuéntale a HETNA por qué te interesa esta licitación (opcional)")}
          />
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
            <button type="button" style={{ ...S.btn, opacity: enviando ? 0.6 : 1 }} disabled={enviando} onClick={enviar}>
              <T>{enviando ? "Enviando..." : "Confirmar interés"}</T>
            </button>
            <button type="button" style={{ ...S.btn2, border: 0 }} onClick={() => setAbierto(false)}><T>Cancelar</T></button>
            {msg && <span style={{ fontSize: 13, color: "#B3261E" }}><T>{msg}</T></span>}
          </div>
        </div>
      )}
    </div>
  )
}

export default function LicitacionesGobierno() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [buscar, setBuscar] = useState("")

  const cargar = () =>
    fetch("/vendor/hetna-gobierno", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setDatos(d))
      .catch((e) => setError("No se pudieron cargar las licitaciones (" + e + ")."))

  useEffect(() => {
    cargar()
  }, [])

  if (error) return <div style={S.page}><T>{error}</T></div>
  if (!datos) return <div style={S.page}><T>Cargando...</T></div>

  const sinAcentos = (v) => String(v || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  const q = sinAcentos(buscar).trim()
  const lista = (datos.licitaciones || []).filter(
    (l) => !q || sinAcentos([l.titulo, l.descripcion, l.dependencia].filter(Boolean).join(" ")).includes(q)
  )

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Licitaciones de gobierno</T></h1>
      <p style={S.sub}>
        <T>Contratos públicos del gobierno de México que le sirven a tu giro (CNC, láser, plasma, torno, metal-mecánica). Se actualiza todos los días.</T>
      </p>

      {!datos.mi_plan_alcanza && <AvisoPlan />}

      <input
        style={{ ...S.input, marginBottom: 14 }}
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
        placeholder={traducir("Buscar por título, dependencia o descripción…")}
      />

      {!lista.length && (
        <div style={{ ...S.card, textAlign: "center", color: "#6B675C" }}>
          <T>{q ? "Ninguna licitación coincide con tu búsqueda." : "Por el momento no hay licitaciones abiertas del giro CNC. Vuelve a revisar pronto."}</T>
        </div>
      )}

      {lista.map((lic) => (
        <Tarjeta key={lic.id} lic={lic} puedeParticipar={datos.mi_plan_alcanza} alParticipar={cargar} />
      ))}
    </div>
  )
}
