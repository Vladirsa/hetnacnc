// @ts-nocheck
// Pantalla "Paquetes" del taller (parte 2 de «Arma tu paquete», 6 dic 2026):
// por producto, qué % de descuento acepta cuando el cliente lo lleva en un
// paquete de 3, 6, 9 o 12 productos distintos. Se aplica el menor entre el
// escalón del paquete y este tope; con 0 su producto cuenta para el escalón
// pero no recibe descuento. El descuento sale del precio del taller y HETNA
// cobra su comisión sobre el precio ya rebajado.
import { T, traducir } from "../../lib/idioma"
import { useEffect, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Caja = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M21 8l-9-5-9 5 9 5 9-5z" />
    <path d="M3 8v8l9 5 9-5V8" />
    <path d="M12 13v8" />
  </svg>
)

export const config: RouteConfig = {
  label: "Paquetes",
  translationNs: "translation",
  icon: Caja,
}

const S = {
  page: { maxWidth: 820, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit" },
  h1: { fontSize: 22, fontWeight: 700, margin: 0 },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 16px", lineHeight: 1.5 },
  aviso: { background: "#FFF7EF", border: "1px solid #F0D9C4", borderRadius: 10, padding: "10px 12px", fontSize: 13.5, margin: "0 0 16px" },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 12, marginBottom: 8, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" },
  foto: { width: 48, height: 48, borderRadius: 8, objectFit: "cover", background: "#F4F1EA", flexShrink: 0 },
  titulo: { fontSize: 14, fontWeight: 600, margin: 0, flex: 1, minWidth: 180 },
  chips: { display: "flex", gap: 6, flexWrap: "wrap" },
  btn: { background: "#C2560A", color: "#fff", border: 0, borderRadius: 8, padding: "11px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  ok: { color: "#1F5B29", fontSize: 13, fontWeight: 600 },
  err: { color: "#9B3225", fontSize: 13, fontWeight: 600 },
  barra: { position: "sticky", bottom: 0, background: "#fff", borderTop: "1px solid #E7E4DC", padding: "12px 0", display: "flex", gap: 12, alignItems: "center", marginTop: 12 },
}
const chip = (on) => ({
  border: `1px solid ${on ? "#C2560A" : "#D9D5C9"}`,
  background: on ? "#C2560A" : "#fff",
  color: on ? "#fff" : "#1B1B18",
  borderRadius: 999,
  padding: "6px 12px",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
})

export default function PaquetesPage() {
  const [cargando, setCargando] = useState(true)
  const [datos, setDatos] = useState(null)
  const [topes, setTopes] = useState({})
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    fetch("/vendor/hetna-paquetes-topes", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setDatos(d)
        setTopes(d.topes || {})
      })
      .catch(() => setMsg({ err: true, t: "No se pudieron cargar tus productos." }))
      .finally(() => setCargando(false))
  }, [])

  const opciones = [0, ...((datos?.escalones || []).map((e) => e.pct))]
  const poner = (id, pct) => setTopes((t) => ({ ...t, [id]: pct }))
  const todos = (pct) => setTopes(Object.fromEntries((datos?.productos || []).map((p) => [p.id, pct])))

  const guardar = () => {
    setGuardando(true)
    setMsg(null)
    fetch("/vendor/hetna-paquetes-topes", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topes }),
    })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.message || "")
        setTopes(d.topes || {})
        setMsg({ t: "Guardado." })
      })
      .catch((e) => setMsg({ err: true, t: e.message || "No se pudo guardar." }))
      .finally(() => setGuardando(false))
  }

  if (cargando) return <div style={S.page}><T>Cargando…</T></div>

  const escalones = (datos?.escalones || []).map((e) => `${e.min} → ${e.pct}%`).join(" · ")
  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Paquetes</T></h1>
      <p style={S.sub}>
        <T>Cuando un cliente arma un paquete con productos distintos de la tienda, recibe descuento por escalones:</T> {escalones}.{" "}
        <T>Aquí decides cuánto aceptas dar en cada uno de tus productos. Se aplica el menor entre el escalón y tu tope; con 0 % tu producto cuenta para que el cliente llegue al escalón, pero no le haces descuento. El descuento sale de tu precio y la comisión de HETNA se cobra sobre el precio ya rebajado.</T>
      </p>
      {!datos?.activo && (
        <p style={S.aviso}>
          <T>Los paquetes con productos de talleres todavía no están abiertos a los clientes. Ya puedes dejar tus topes listos: se aplicarán en cuanto HETNA los abra.</T>
        </p>
      )}

      {(datos?.productos || []).length === 0 ? (
        <p style={S.sub}><T>Todavía no tienes productos con oferta publicada.</T></p>
      ) : (
        <>
          <div style={{ ...S.chips, marginBottom: 12, alignItems: "center" }}>
            <span style={{ fontSize: 13, color: "#6B675C" }}><T>Poner a todos:</T></span>
            {opciones.map((o) => (
              <button key={o} type="button" style={chip(false)} onClick={() => todos(o)}>{o}%</button>
            ))}
          </div>
          {datos.productos.map((p) => (
            <div key={p.id} style={S.card}>
              {p.foto ? <img src={p.foto} alt="" style={S.foto} /> : <span style={S.foto} />}
              <p style={S.titulo}>{p.titulo}</p>
              <div style={S.chips} role="radiogroup" aria-label={traducir("Descuento máximo en paquete")}>
                {opciones.map((o) => (
                  <button key={o} type="button" role="radio" aria-checked={(topes[p.id] || 0) === o} style={chip((topes[p.id] || 0) === o)} onClick={() => poner(p.id, o)}>
                    {o}%
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div style={S.barra}>
            <button type="button" style={S.btn} disabled={guardando} onClick={guardar}>
              {guardando ? <T>Guardando…</T> : <T>Guardar topes</T>}
            </button>
            {msg && <span style={msg.err ? S.err : S.ok}><T>{msg.t}</T></span>}
          </div>
        </>
      )}
    </div>
  )
}
