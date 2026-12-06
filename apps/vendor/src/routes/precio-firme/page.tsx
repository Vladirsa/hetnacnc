// @ts-nocheck
// "Precio firme" del taller (lib/precio-firme.ts del backend, 5 dic 2026).
//
// El taller elige qué tipos de trabajo de su app del Cotizador ofrece con precio
// firme (por servicio de HETNA) y en cuántos días entrega. Cuando un cliente sube
// su archivo en hetnacnc.com, HETNA calcula al instante el precio con las
// tarifas y costos que el taller ya capturó en su simulador; el cliente puede
// pagar en ese momento y el taller tiene 12 horas para confirmar.
import { T } from "../../lib/idioma"
import { useEffect, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Rayo = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
  </svg>
)

export const config: RouteConfig = {
  label: "Precio firme",
  translationNs: "translation",
  icon: Rayo,
}

const SERVICIOS = [
  ["laser", "Corte láser"],
  ["router", "Router CNC"],
  ["plasma", "Corte plasma"],
  ["impresion3d", "Impresión 3D"],
]
const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua", "Ciudad de México", "Coahuila",
  "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit",
  "Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
  "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
]

const S = {
  page: { maxWidth: 860, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit" },
  h1: { fontSize: 22, fontWeight: 700, margin: 0 },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 20px", lineHeight: 1.5 },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 16, marginBottom: 14 },
  titulo: { fontSize: 15, fontWeight: 700, margin: "0 0 8px" },
  fila: { display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end", marginBottom: 10 },
  campo: { display: "flex", flexDirection: "column", gap: 4 },
  label: { fontSize: 12.5, fontWeight: 600 },
  input: { height: 40, border: "1px solid #D9D5C9", borderRadius: 8, padding: "0 10px", fontSize: 15, boxSizing: "border-box", background: "#fff" },
  btn: { background: "#C2560A", color: "#fff", border: 0, borderRadius: 8, padding: "10px 18px", fontWeight: 600, fontSize: 14, cursor: "pointer" },
  btn2: { background: "#fff", color: "#142033", border: "1px solid #D9D5C9", borderRadius: 8, padding: "9px 14px", fontWeight: 600, fontSize: 13.5, cursor: "pointer" },
  quitar: { background: "transparent", color: "#9B3225", border: 0, padding: "10px 6px", fontWeight: 600, fontSize: 13, cursor: "pointer", textDecoration: "underline" },
  hint: { color: "#6B675C", fontSize: 12.5, margin: "6px 0 0", lineHeight: 1.5 },
  ok: { color: "#1F5B29", fontSize: 13.5, fontWeight: 600, margin: "10px 0 0" },
  err: { color: "#9B3225", fontSize: 13.5, fontWeight: 600, margin: "10px 0 0" },
  pasos: { margin: "6px 0 0", paddingLeft: 18, fontSize: 13.5, lineHeight: 1.7, color: "#40403A" },
}

export default function PrecioFirmePage() {
  const [d, setD] = useState(null)
  const [error, setError] = useState("")
  const [activo, setActivo] = useState(false)
  const [ofertas, setOfertas] = useState([])
  const [estado, setEstado] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState(null)
  const [confirmando, setConfirmando] = useState("")
  const [msgPend, setMsgPend] = useState(null)

  async function confirmar(id) {
    setConfirmando(id)
    setMsgPend(null)
    try {
      const r = await fetch("/vendor/hetna-precio-firme/confirmar", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ solicitud_id: id }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || "No se pudo confirmar.")
      setD((x) => ({ ...x, pendientes: (x.pendientes || []).filter((p) => p.id !== id) }))
      setMsgPend({ ok: true, t: "Confirmado. Ya le avisamos al cliente." })
    } catch (e) {
      setMsgPend({ ok: false, t: e.message })
    } finally {
      setConfirmando("")
    }
  }

  useEffect(() => {
    fetch("/vendor/hetna-precio-firme", { credentials: "include" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.message || "No se pudo cargar.")
        setD(j)
        setActivo(!!j.activo)
        setOfertas(j.ofertas || [])
        setEstado(j.estado_mx || "")
      })
      .catch((e) => setError(e.message))
  }, [])

  const tiposDe = () => d?.tipos || []
  const cambiar = (i, k, v) => setOfertas((a) => a.map((o, j) => (j === i ? { ...o, [k]: v } : o)))
  const agregar = () => setOfertas((a) => [...a, { servicio: "laser", tipo_id: tiposDe()[0]?.id || "", dias: 3 }])
  const quitar = (i) => setOfertas((a) => a.filter((_, j) => j !== i))

  async function guardar() {
    setGuardando(true)
    setMsg(null)
    try {
      const r = await fetch("/vendor/hetna-precio-firme", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo, ofertas, estado_mx: estado }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || "No se pudo guardar.")
      setOfertas(j.ofertas || [])
      setActivo(!!j.activo)
      setMsg({ ok: true, t: j.activo ? "Listo: ya apareces con precio firme." : "Guardado. El precio firme está apagado." })
    } catch (e) {
      setMsg({ ok: false, t: e.message })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Precio firme HETNA</T></h1>
      <p style={S.sub}>
        <T>Cuando un cliente sube su archivo en hetnacnc.com, le mostramos al instante tu precio, calculado con las tarifas y costos de tu app del Cotizador. Si te elige, paga en ese momento y tú tienes</T>{" "}
        <b>{d?.horas_confirmar || 12} <T>horas</T></b> <T>para confirmar el trabajo.</T>
      </p>

      {error && <p style={S.err}><T>{error}</T></p>}
      {!d && !error && <p style={S.sub}><T>Cargando…</T></p>}

      {d && (d.pendientes || []).length > 0 && (
        <section style={{ ...S.card, border: "2px solid #C2560A" }}>
          <p style={S.titulo}>⚡ <T>Pedidos pagados por confirmar</T></p>
          {d.pendientes.map((p) => (
            <div key={p.id} style={{ ...S.fila, justifyContent: "space-between", borderTop: "1px solid #F0EDE5", paddingTop: 10 }}>
              <div style={{ fontSize: 14 }}>
                <b>{p.folio}</b> · {p.servicio} · {p.tipo} · {p.cantidad} <T>pzas</T> · {p.medidas}
                <div style={{ color: "#6B675C", fontSize: 13 }}>
                  ${Number(p.precio).toLocaleString("es-MX")} · {p.dias} <T>días</T> · <T>confirma antes del</T>{" "}
                  {new Date(p.confirmar_antes).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </div>
              </div>
              <button type="button" style={S.btn} disabled={confirmando === p.id} onClick={() => confirmar(p.id)}>
                <T>{confirmando === p.id ? "Confirmando…" : "Confirmar pedido"}</T>
              </button>
            </div>
          ))}
          <p style={S.hint}><T>El archivo y los datos del cliente están en Bolsa de proyectos → Mis propuestas → Ganadas.</T></p>
        </section>
      )}
      {msgPend && <p style={msgPend.ok ? S.ok : S.err}><T>{msgPend.t}</T></p>}

      {d && !d.app && (
        <section style={S.card}>
          <p style={S.titulo}><T>Primero necesitas la app del Cotizador</T></p>
          <p style={S.hint}>
            <T>El precio firme se calcula con las tarifas de tu simulador. Abre la app del Cotizador con el mismo correo de tu taller, captura tus tarifas y vuelve aquí.</T>
          </p>
          <a href="https://hetnacnc.com/mx/servicios/cotizador-cnc" target="_blank" rel="noreferrer" style={{ ...S.btn, display: "inline-block", marginTop: 12, textDecoration: "none" }}>
            <T>Conocer la app del Cotizador</T>
          </a>
        </section>
      )}

      {d && d.app && (
        <>
          <section style={S.card}>
            <p style={S.titulo}><T>Cómo funciona</T></p>
            <ol style={S.pasos}>
              <li><T>Elige qué trabajos de tu app ofreces y en cuántos días entregas.</T></li>
              <li><T>El cliente ve tu precio al instante (los de tu estado salen primero) y paga en HETNA.</T></li>
              <li><T>Te avisamos por WhatsApp y correo; confirmas en tu panel. Si no confirmas a tiempo, el pedido pasa a otro taller.</T></li>
              <li><T>Cobras como en las licitaciones, con la misma comisión.</T></li>
            </ol>
          </section>

          <section style={S.card}>
            <p style={S.titulo}><T>Trabajos con precio firme</T></p>
            {!tiposDe().length && (
              <p style={S.err}><T>Tu app todavía no tiene tipos de trabajo que se puedan calcular con el archivo (por área, por metro, por minuto, por volumen o por pieza). Revísalos en el simulador.</T></p>
            )}
            {ofertas.map((o, i) => (
              <div key={i} style={S.fila}>
                <label style={S.campo}>
                  <span style={S.label}><T>Servicio en HETNA</T></span>
                  <select style={{ ...S.input, minWidth: 150 }} value={o.servicio} onChange={(e) => cambiar(i, "servicio", e.target.value)}>
                    {SERVICIOS.map(([k, n]) => (
                      <option key={k} value={k}>{n}</option>
                    ))}
                  </select>
                </label>
                <label style={{ ...S.campo, flex: "1 1 220px" }}>
                  <span style={S.label}><T>Tipo de trabajo de tu app</T></span>
                  <select style={S.input} value={o.tipo_id} onChange={(e) => cambiar(i, "tipo_id", e.target.value)}>
                    <option value=""><T>Elige…</T></option>
                    {tiposDe().map((t) => (
                      <option key={t.id} value={t.id}>{t.servicio_nombre ? `${t.servicio_nombre} · ` : ""}{t.nombre}</option>
                    ))}
                  </select>
                </label>
                <label style={S.campo}>
                  <span style={S.label}><T>Días de entrega</T></span>
                  <input style={{ ...S.input, width: 90 }} type="number" min={1} max={30} value={o.dias} onChange={(e) => cambiar(i, "dias", e.target.value)} />
                </label>
                <button type="button" style={S.quitar} onClick={() => quitar(i)}><T>Quitar</T></button>
              </div>
            ))}
            {tiposDe().length > 0 && (
              <button type="button" style={S.btn2} onClick={agregar}><T>+ Agregar trabajo</T></button>
            )}
            <p style={S.hint}><T>Ejemplo: Corte láser → «Corte MDF 3 mm» → 3 días. El precio sale de tus tarifas; si las cambias en la app, el precio firme cambia solo.</T></p>
          </section>

          <section style={S.card}>
            <div style={S.fila}>
              <label style={S.campo}>
                <span style={S.label}><T>Estado donde está tu taller</T></span>
                <select style={{ ...S.input, minWidth: 220 }} value={estado} onChange={(e) => setEstado(e.target.value)}>
                  <option value=""><T>Elige tu estado</T></option>
                  {ESTADOS.map((e) => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, fontWeight: 600, height: 40 }}>
                <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
                <T>Aparecer con precio firme</T>
              </label>
            </div>
            <button type="button" style={S.btn} disabled={guardando} onClick={guardar}>
              <T>{guardando ? "Guardando…" : "Guardar"}</T>
            </button>
            {msg && <p style={msg.ok ? S.ok : S.err}><T>{msg.t}</T></p>}
          </section>
        </>
      )}
    </div>
  )
}
