// @ts-nocheck
// "Cotización en 1 minuto" (dic 2026).
//
// El taller arma la cotización de cualquier cliente aquí mismo, sin abrir la
// app del Cotizador. Se guarda en la base de su app (packages/api/src/lib/
// cotizacion-panel.ts), así que también aparece en la app, con el folio y el
// cupo de su plan. Al guardar recibe la liga pública hetnacnc.com/c/<token>,
// donde el cliente acepta y paga el anticipo (lib/cotizacion-liga.ts: Mercado
// Pago o PayPal del taller, o comprobante de transferencia).
//   GET  /vendor/hetna-cotizaciones   { app, taller, moneda, ultimas }
//   POST /vendor/hetna-cotizaciones   -> { folio, liga, total, anticipo, whatsapp, mensaje }
// Si el taller no tiene la app ligada a su correo, se le manda a activarla.
import { T } from "../../lib/idioma"
import { useEffect, useMemo, useState } from "react"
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
  titulo: { fontSize: 15, fontWeight: 700, margin: "0 0 10px" },
  lista: { margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.7 },
  hint: { color: "#6B675C", fontSize: 13, margin: 0, lineHeight: 1.5 },
  btn: { background: "#111", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 600, fontSize: 14, cursor: "pointer", display: "inline-block", textDecoration: "none" },
  btn2: { background: "#fff", color: "#111", border: "1px solid #D6D2C8", borderRadius: 8, padding: "9px 14px", fontWeight: 600, fontSize: 14, cursor: "pointer", display: "inline-block", textDecoration: "none" },
  wa: { background: "#25D366", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 600, fontSize: 14, cursor: "pointer", display: "inline-block", textDecoration: "none" },
  input: { width: "100%", border: "1px solid #D6D2C8", borderRadius: 8, padding: "8px 10px", fontSize: 14, boxSizing: "border-box", background: "#fff" },
  label: { fontSize: 12, color: "#6B675C", display: "block", marginBottom: 4 },
  fila: { display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 10 },
  partida: { display: "grid", gap: 8, gridTemplateColumns: "1fr 80px 110px 100px 32px", alignItems: "end", marginBottom: 8 },
  total: { display: "flex", justifyContent: "space-between", fontSize: 14, padding: "3px 0" },
  error: { color: "#B42318", fontSize: 13, margin: "8px 0 0" },
  chip: (e) => ({ fontSize: 12, fontWeight: 600, borderRadius: 999, padding: "2px 8px", background: e === "pagada" ? "#DCFCE7" : e === "aceptada" ? "#DBEAFE" : "#F3F1EC", color: e === "pagada" ? "#166534" : e === "aceptada" ? "#1E40AF" : "#57534E" }),
}

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const dinero = (n, m = "MXN") => `$${(Number(n) || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${m}`
const vacia = () => ({ concepto: "", cantidad: 1, precio: "" })

// Al imprimir sólo sale la hoja de la cotización (Descargar PDF = Guardar como PDF)
const CSS_IMPRIMIR = `
@media print {
  body * { visibility: hidden !important; }
  #cot-imprimir, #cot-imprimir * { visibility: visible !important; }
  #cot-imprimir { display: block !important; position: absolute; left: 0; top: 0; width: 100%; padding: 24px; }
}
#cot-imprimir { display: none; }
`

const ESTADOS = { abierta: "Abierta", aceptada: "Aceptada", pagada: "Pagada" }

export default function CotizacionRapida() {
  const [datos, setDatos] = useState(null)
  const [cliente, setCliente] = useState({ nombre: "", whatsapp: "", correo: "" })
  const [partidas, setPartidas] = useState([vacia()])
  const [iva, setIva] = useState(false)
  const [ivaPct, setIvaPct] = useState(16)
  const [anticipoPct, setAnticipoPct] = useState(50)
  const [vigencia, setVigencia] = useState(7)
  const [notas, setNotas] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState("")
  const [hecha, setHecha] = useState(null)
  const [copiada, setCopiada] = useState(false)

  const cargar = () =>
    fetch("/vendor/hetna-cotizaciones", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { app: false }))
      .then(setDatos)
      .catch(() => setDatos({ app: false }))

  useEffect(() => {
    cargar()
  }, [])

  const moneda = datos?.moneda || "MXN"
  const t = useMemo(() => {
    const filas = partidas.map((p) => ({ ...p, subtotal: r2((Number(p.cantidad) || 0) * (Number(p.precio) || 0)) }))
    const subtotal = r2(filas.reduce((s, p) => s + p.subtotal, 0))
    const ivaMonto = iva ? r2((subtotal * (Number(ivaPct) || 0)) / 100) : 0
    const total = r2(subtotal + ivaMonto)
    return { filas, subtotal, ivaMonto, total, anticipo: r2((total * (Number(anticipoPct) || 0)) / 100) }
  }, [partidas, iva, ivaPct, anticipoPct])

  const cambiar = (i, campo, v) => setPartidas((ps) => ps.map((p, j) => (j === i ? { ...p, [campo]: v } : p)))

  const guardar = async () => {
    setGuardando(true)
    setError("")
    try {
      const r = await fetch("/vendor/hetna-cotizaciones", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente,
          partidas: partidas.map((p) => ({ concepto: p.concepto, cantidad: Number(p.cantidad), precio: Number(p.precio) })),
          iva,
          iva_pct: Number(ivaPct),
          anticipo_pct: Number(anticipoPct),
          vigencia_dias: Number(vigencia),
          notas,
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d?.message || "No se pudo guardar la cotización.")
      setHecha(d)
      cargar()
    } catch (e) {
      setError(e.message)
    } finally {
      setGuardando(false)
    }
  }

  const nueva = () => {
    setHecha(null)
    setCliente({ nombre: "", whatsapp: "", correo: "" })
    setPartidas([vacia()])
    setNotas("")
    setCopiada(false)
  }

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(hecha.liga)
      setCopiada(true)
    } catch {
      window.prompt("Copia la liga:", hecha.liga)
    }
  }

  const taller = datos?.taller || {}

  return (
    <div style={S.page}>
      <style>{CSS_IMPRIMIR}</style>
      <h1 style={S.h1}><T>Cotización en 1 minuto</T></h1>
      <p style={S.sub}>
        <T>Deja la libreta, el Word y los mensajes largos de WhatsApp. Arma la cotización de cualquier cliente, aunque no haya llegado por HETNA, y mándasela lista para aceptar y pagar.</T>
      </p>

      {datos === null && <p style={S.hint}><T>Cargando…</T></p>}

      {datos?.app === false && (
        <>
          <section style={S.card}>
            <p style={S.titulo}><T>Qué recibe tu cliente</T></p>
            <ul style={S.lista}>
              <li><T>Un PDF con tu logo y tus datos, sin marca de agua.</T></li>
              <li><T>Un mensaje de WhatsApp ya escrito con el desglose, que tú envías desde tu teléfono.</T></li>
              <li><T>Una liga donde acepta la cotización y paga el anticipo a tu cuenta de Mercado Pago o PayPal, o sube su comprobante de transferencia.</T></li>
            </ul>
          </section>
          <section style={S.card}>
            <p style={S.titulo}><T>Activa la app del Cotizador</T></p>
            <p style={S.hint}><T>Ábrela con el mismo correo de tu taller para que quede ligada a este panel. Ahí capturas tu logo, tus datos y tus precios una sola vez.</T></p>
            <a href={CONOCER_COTIZADOR} target="_blank" rel="noreferrer" style={{ ...S.btn, marginTop: 12 }}>
              <T>Conocer la app del Cotizador</T>
            </a>
          </section>
        </>
      )}

      {datos?.app && hecha && (
        <section style={S.card}>
          <p style={S.titulo}>✅ <T>Cotización lista</T> {hecha.folio}</p>
          <p style={S.hint}>
            <T>Total</T>: <b>{dinero(hecha.total, moneda)}</b>
            {hecha.anticipo > 0 && <> · <T>Anticipo</T>: <b>{dinero(hecha.anticipo, moneda)}</b></>}
          </p>
          <p style={{ ...S.hint, margin: "8px 0 12px", wordBreak: "break-all" }}>{hecha.liga}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {hecha.whatsapp && (
              <a href={hecha.whatsapp} target="_blank" rel="noreferrer" style={S.wa}><T>Enviar por WhatsApp</T></a>
            )}
            <button type="button" style={S.btn2} onClick={copiar}>{copiada ? <T>¡Liga copiada!</T> : <T>Copiar liga</T>}</button>
            <button type="button" style={S.btn2} onClick={() => window.print()}><T>Descargar PDF</T></button>
            <a href={hecha.liga} target="_blank" rel="noreferrer" style={S.btn2}><T>Ver como cliente</T></a>
            <button type="button" style={S.btn2} onClick={nueva}><T>Nueva cotización</T></button>
          </div>
          {!hecha.whatsapp && <p style={{ ...S.hint, marginTop: 10 }}><T>Sin WhatsApp del cliente: copia la liga y mándasela por donde prefieras.</T></p>}
        </section>
      )}

      {datos?.app && !hecha && (
        <section style={S.card}>
          <p style={S.titulo}><T>Cliente</T></p>
          <div style={S.fila}>
            <div>
              <label style={S.label}><T>Nombre</T> *</label>
              <input style={S.input} value={cliente.nombre} onChange={(e) => setCliente({ ...cliente, nombre: e.target.value })} />
            </div>
            <div>
              <label style={S.label}>WhatsApp</label>
              <input style={S.input} inputMode="tel" placeholder="55 1234 5678" value={cliente.whatsapp} onChange={(e) => setCliente({ ...cliente, whatsapp: e.target.value })} />
            </div>
            <div>
              <label style={S.label}><T>Correo (opcional)</T></label>
              <input style={S.input} type="email" value={cliente.correo} onChange={(e) => setCliente({ ...cliente, correo: e.target.value })} />
            </div>
          </div>

          <p style={{ ...S.titulo, marginTop: 8 }}><T>Partidas</T></p>
          {partidas.map((p, i) => (
            <div key={i} style={S.partida}>
              <div>
                {i === 0 && <label style={S.label}><T>Concepto</T></label>}
                <input style={S.input} value={p.concepto} onChange={(e) => cambiar(i, "concepto", e.target.value)} />
              </div>
              <div>
                {i === 0 && <label style={S.label}><T>Cantidad</T></label>}
                <input style={S.input} type="number" min="1" step="1" value={p.cantidad} onChange={(e) => cambiar(i, "cantidad", e.target.value)} />
              </div>
              <div>
                {i === 0 && <label style={S.label}><T>Precio unitario</T></label>}
                <input style={S.input} type="number" min="0" step="0.01" value={p.precio} onChange={(e) => cambiar(i, "precio", e.target.value)} />
              </div>
              <div style={{ fontSize: 14, textAlign: "right", paddingBottom: 9 }}>{dinero(t.filas[i]?.subtotal, "")}</div>
              <button type="button" title="Quitar" style={{ ...S.btn2, padding: "6px 8px" }} disabled={partidas.length === 1} onClick={() => setPartidas((ps) => ps.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          <button type="button" style={S.btn2} onClick={() => setPartidas((ps) => [...ps, vacia()])}>+ <T>Agregar partida</T></button>

          <div style={{ ...S.fila, marginTop: 16 }}>
            <div>
              <label style={{ ...S.label, display: "flex", gap: 6, alignItems: "center" }}>
                <input type="checkbox" checked={iva} onChange={(e) => setIva(e.target.checked)} /> <T>Agregar IVA</T>
              </label>
              {iva && <input style={S.input} type="number" min="0" max="100" step="0.01" value={ivaPct} onChange={(e) => setIvaPct(e.target.value)} />}
            </div>
            <div>
              <label style={S.label}><T>Anticipo (%)</T></label>
              <input style={S.input} type="number" min="0" max="100" step="1" value={anticipoPct} onChange={(e) => setAnticipoPct(e.target.value)} />
            </div>
            <div>
              <label style={S.label}><T>Vigencia (días)</T></label>
              <input style={S.input} type="number" min="1" max="365" step="1" value={vigencia} onChange={(e) => setVigencia(e.target.value)} />
            </div>
          </div>
          <label style={S.label}><T>Notas para el cliente (opcional)</T></label>
          <textarea style={{ ...S.input, minHeight: 60 }} value={notas} onChange={(e) => setNotas(e.target.value)} />

          <div style={{ marginTop: 14, borderTop: "1px solid #E7E4DC", paddingTop: 10, maxWidth: 320, marginLeft: "auto" }}>
            <div style={S.total}><span><T>Subtotal</T></span><span>{dinero(t.subtotal, moneda)}</span></div>
            {iva && <div style={S.total}><span>IVA {ivaPct}%</span><span>{dinero(t.ivaMonto, moneda)}</span></div>}
            <div style={{ ...S.total, fontWeight: 700, fontSize: 16 }}><span><T>Total</T></span><span>{dinero(t.total, moneda)}</span></div>
            {t.anticipo > 0 && <div style={S.total}><span><T>Anticipo</T></span><span>{dinero(t.anticipo, moneda)}</span></div>}
          </div>

          {error && <p style={S.error}>{error}</p>}
          <div style={{ marginTop: 14, textAlign: "right" }}>
            <button type="button" style={S.btn} disabled={guardando} onClick={guardar}>
              {guardando ? <T>Guardando…</T> : <T>Crear cotización y liga</T>}
            </button>
          </div>
          <p style={{ ...S.hint, marginTop: 10 }}><T>Se guarda también en tu app del Cotizador y cuenta para el cupo de tu plan. Para cobrar en línea, conecta Mercado Pago o PayPal en la app.</T></p>
        </section>
      )}

      {datos?.app && datos.ultimas?.length > 0 && (
        <section style={S.card}>
          <p style={S.titulo}><T>Tus últimas cotizaciones</T></p>
          {datos.ultimas.map((c, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14, padding: "6px 0", borderTop: i ? "1px solid #F0EEE8" : 0 }}>
              <span style={{ fontWeight: 600, minWidth: 90 }}>{c.folio}</span>
              <span style={{ flex: 1, color: "#57534E" }}>{c.cliente || "—"}</span>
              <span>{dinero(c.total, moneda)}</span>
              <span style={S.chip(c.estado)}><T>{ESTADOS[c.estado]}</T></span>
              {c.liga && <a href={c.liga} target="_blank" rel="noreferrer" style={{ fontSize: 13 }}><T>Ver</T></a>}
            </div>
          ))}
          <p style={{ ...S.hint, marginTop: 8 }}>
            <a href={APP_COTIZADOR} target="_blank" rel="noreferrer"><T>Abrir la app del Cotizador</T></a>
          </p>
        </section>
      )}

      {hecha && (
        <div id="cot-imprimir" style={{ fontFamily: "Arial, sans-serif", color: "#111" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
            <div>
              {taller.logo && <img src={taller.logo} alt="" style={{ maxHeight: 70, maxWidth: 220, marginBottom: 6 }} />}
              <div style={{ fontSize: 18, fontWeight: 700 }}>{taller.nombre}</div>
              <div style={{ fontSize: 12, color: "#444" }}>{[taller.direccion, taller.telefono, taller.correo, taller.sitio].filter(Boolean).join(" · ")}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>COTIZACIÓN</div>
              <div style={{ fontSize: 13 }}>{hecha.folio}</div>
              <div style={{ fontSize: 12, color: "#444" }}>{new Date().toLocaleDateString("es-MX")} · Vigencia {vigencia} días</div>
            </div>
          </div>
          <div style={{ fontSize: 13, marginBottom: 12 }}>
            <b>Cliente:</b> {cliente.nombre}
            {cliente.whatsapp ? ` · ${cliente.whatsapp}` : ""}
            {cliente.correo ? ` · ${cliente.correo}` : ""}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#F3F1EC" }}>
                <th style={{ textAlign: "left", padding: 6 }}>Concepto</th>
                <th style={{ textAlign: "right", padding: 6 }}>Cant.</th>
                <th style={{ textAlign: "right", padding: 6 }}>P. unitario</th>
                <th style={{ textAlign: "right", padding: 6 }}>Importe</th>
              </tr>
            </thead>
            <tbody>
              {t.filas.filter((p) => p.concepto).map((p, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #E7E4DC" }}>
                  <td style={{ padding: 6 }}>{p.concepto}</td>
                  <td style={{ padding: 6, textAlign: "right" }}>{p.cantidad}</td>
                  <td style={{ padding: 6, textAlign: "right" }}>{dinero(p.precio, "")}</td>
                  <td style={{ padding: 6, textAlign: "right" }}>{dinero(p.subtotal, "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ width: 260, marginLeft: "auto", marginTop: 10, fontSize: 13 }}>
            <div style={S.total}><span>Subtotal</span><span>{dinero(t.subtotal, moneda)}</span></div>
            {iva && <div style={S.total}><span>IVA {ivaPct}%</span><span>{dinero(t.ivaMonto, moneda)}</span></div>}
            <div style={{ ...S.total, fontWeight: 700, fontSize: 15 }}><span>Total</span><span>{dinero(t.total, moneda)}</span></div>
            {t.anticipo > 0 && <div style={S.total}><span>Anticipo</span><span>{dinero(t.anticipo, moneda)}</span></div>}
          </div>
          {notas && <p style={{ fontSize: 12, marginTop: 14, whiteSpace: "pre-wrap" }}><b>Notas:</b> {notas}</p>}
          <p style={{ fontSize: 12, marginTop: 18 }}>Acepta y paga en línea: {hecha.liga}</p>
        </div>
      )}
    </div>
  )
}
