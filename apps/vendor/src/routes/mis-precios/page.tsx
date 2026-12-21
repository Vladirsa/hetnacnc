// @ts-nocheck
// Panel del taller > Mis precios (dic 2026).
//
// El taller pone sus precios una sola vez y el cliente ve, junto a su taller,
// un estimado con ESOS precios según su material y las medidas de su pieza
// (apps/storefront: lib/hetna/estimado.ts y TalleresCerca), en vez de un precio
// general. Antes esto vivía al fondo de "Perfil del taller" y era un solo $/m²
// para cualquier material.
//   GET  /vendor/hetna-mis-precios   { tarifas, servicios, sugeridos, avance }
//   POST /vendor/hetna-mis-precios   { tarifas, descuentos }
// La "referencia" de cada material es lo que HETNA estima hoy por 1 m² con su
// calculadora (packages/api/src/lib/mis-precios.ts); el taller la corrige.
import { T, traducir } from "../../lib/idioma"
import { useEffect, useMemo, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Pesos = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
)

export const config: RouteConfig = {
  label: "Mis precios",
  // Nombre traducido con src/i18n/{es,en}.json (llave = texto en español)
  translationNs: "translation",
  icon: Pesos,
  rank: 5,
}

const S = {
  page: { maxWidth: 900, margin: "0 auto", padding: "24px 16px 96px", fontFamily: "inherit" },
  h1: { fontSize: 22, fontWeight: 700, margin: 0 },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 14px", lineHeight: 1.5 },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 16, marginBottom: 12 },
  h2: { fontSize: 16, fontWeight: 700, margin: "0 0 4px" },
  h3: { fontSize: 14, fontWeight: 700, margin: "0 0 8px" },
  hint: { color: "#6B675C", fontSize: 13, margin: "0 0 10px", lineHeight: 1.5 },
  input: { width: "100%", border: "1px solid #D6D2C8", borderRadius: 8, padding: "7px 9px", fontSize: 14, boxSizing: "border-box", background: "#fff" },
  label: { fontSize: 12, color: "#6B675C", display: "block" },
  th: { padding: "4px 8px 4px 0", fontWeight: 600, color: "#6B675C", textAlign: "left", fontSize: 12 },
  td: { padding: "3px 8px 3px 0", fontSize: 13, verticalAlign: "middle" },
  btn: { background: "#C2560A", color: "#fff", border: 0, borderRadius: 8, padding: "10px 18px", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  btn2: { background: "#fff", color: "#142033", border: "1px solid #C9C5BA", borderRadius: 8, padding: "6px 12px", fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" },
  num: { display: "inline-grid", placeItems: "center", width: 22, height: 22, borderRadius: 11, background: "#142033", color: "#FFC53D", fontSize: 12, fontWeight: 800, marginRight: 8 },
  barra: { position: "sticky", bottom: 0, background: "#FBFAF7", borderTop: "1px solid #E7E4DC", padding: "10px 0", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" },
}

const CAMPOS_3D = {
  "Maquinado CNC": [["hora", "$ por hora de máquina"], ["preparacion", "Preparación por lote $"], ["minimo", "Pedido mínimo $"]],
  "Torno CNC": [["hora", "$ por hora de máquina"], ["preparacion", "Preparación por lote $"], ["minimo", "Pedido mínimo $"]],
  "Impresión 3D": [["cm3", "$ por cm³ de pieza"], ["gramo", "o $ por gramo"], ["minimo", "Pedido mínimo $"]],
}
// Pieza de ejemplo para la vista previa: 30 × 20 cm con 1.2 m de corte
const EJEMPLO = { area: 0.06, corte: 1.2 }
const n = (v) => Math.max(0, Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0)
const txt = (v) => (Number(v) > 0 ? String(v) : "")
const pesos = (x) => `$${Math.round(x).toLocaleString("es-MX")}`

/** Mismo cálculo que ve el cliente (lib/hetna/estimado.ts de la tienda). */
function ejemplo(t, familia, cantidad, descuentos) {
  const m2 = n(t?.materiales?.[familia]) || n(t?.m2)
  const porPieza = EJEMPLO.area * m2 + EJEMPLO.corte * n(t?.metro)
  if (!(porPieza > 0)) return 0
  let pct = 0
  for (const d of descuentos) if (cantidad >= d.desde) pct = d.pct
  return Math.round(Math.max(n(t?.minimo), porPieza * cantidad * (1 - pct / 100)) / 10) * 10
}

export default function MisPreciosPage() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState("")
  const [tar, setTar] = useState({})
  const [desc, setDesc] = useState([{ desde: "", pct: "" }, { desde: "", pct: "" }, { desde: "", pct: "" }])
  const [diseno, setDiseno] = useState({ cobra: "", desde: "" })
  const [cantidad, setCantidad] = useState(10)
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    fetch("/vendor/hetna-mis-precios", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        setDatos(d)
        const t = d.tarifas || {}
        const inicial = {}
        for (const p of d.procesos_corte) {
          const o = t[p] || {}
          inicial[p] = { m2: txt(o.m2), metro: txt(o.metro), minimo: txt(o.minimo), materiales: Object.fromEntries(Object.entries(o.materiales || {}).map(([k, v]) => [k, txt(v)])) }
        }
        for (const p of d.procesos_3d) {
          const o = t[p] || {}
          inicial[p] = Object.fromEntries(["hora", "preparacion", "cm3", "gramo", "minimo"].map((c) => [c, txt(o[c])]))
        }
        setTar(inicial)
        setDiseno({ cobra: d.diseno?.cobra || "", desde: txt(d.diseno?.desde) })
        const con = Object.values(t).find((x) => Array.isArray(x?.descuentos) && x.descuentos.length)
        const ds = con ? con.descuentos.slice(0, 3).map((x) => ({ desde: String(x.desde), pct: String(x.pct) })) : []
        while (ds.length < 3) ds.push({ desde: "", pct: "" })
        setDesc(ds)
      })
      .catch(() => setError("No se pudieron cargar tus precios. Recarga la página."))
  }, [])

  const pon = (proceso, campo) => (e) => {
    setMsg(null)
    setTar((x) => ({ ...x, [proceso]: { ...(x[proceso] || {}), [campo]: e.target.value } }))
  }
  const ponMaterial = (proceso, familia, valor) => {
    setMsg(null)
    setTar((x) => ({ ...x, [proceso]: { ...(x[proceso] || {}), materiales: { ...(x[proceso]?.materiales || {}), [familia]: valor } } }))
  }
  // Llena con la referencia sólo lo que está vacío: lo que el taller ya escribió no se pisa
  const usarReferencia = (proceso) => {
    setMsg(null)
    setTar((x) => {
      const actual = x[proceso] || {}
      const materiales = { ...(actual.materiales || {}) }
      for (const s of datos.sugeridos[proceso] || []) if (!n(materiales[s.familia])) materiales[s.familia] = String(s.m2)
      return { ...x, [proceso]: { ...actual, materiales } }
    })
  }

  const descuentos = useMemo(() => {
    const ds = []
    for (const d of desc) {
      const desde = Math.floor(n(d.desde)), pct = n(d.pct)
      if (desde >= 2 && pct >= 1 && pct <= 50 && !ds.some((x) => x.desde === desde)) ds.push({ desde, pct })
    }
    return ds.sort((a, b) => a.desde - b.desde)
  }, [desc])

  const conPrecio = (p) => {
    const t = tar[p] || {}
    return n(t.m2) > 0 || n(t.metro) > 0 || n(t.hora) > 0 || n(t.cm3) > 0 || n(t.gramo) > 0 || Object.values(t.materiales || {}).some((v) => n(v) > 0)
  }

  const guardar = async () => {
    setGuardando(true)
    setMsg(null)
    try {
      const r = await fetch("/vendor/hetna-mis-precios", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tarifas: tar, descuentos: desc, diseno }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || "No se pudo guardar. Intenta de nuevo.")
      setDatos((d) => ({ ...d, tarifas: j.tarifas, diseno: j.diseno }))
      setMsg({ ok: true, t: Object.keys(j.tarifas).length ? "Precios guardados. En corte, el cliente que sube su archivo ya ve tu estimado." : "Guardado. Sin precios, el cliente no ve estimado junto a tu taller." })
    } catch (e) {
      setMsg({ ok: false, t: e.message })
    } finally {
      setGuardando(false)
    }
  }

  if (error) return <div style={S.page}><p style={{ color: "#B3261E" }}><T>{error}</T></p></div>
  if (!datos) return <div style={S.page}><p style={S.hint}><T>Cargando…</T></p></div>

  // El estimado junto al taller sale hoy en corte (con el archivo del cliente): eso se cuenta
  const hace = datos.procesos_corte.filter((p) => datos.servicios.includes(p))
  const lista = hace.length ? hace : datos.procesos_corte
  const listos = lista.filter(conPrecio).length

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Mis precios</T></h1>
      <p style={S.sub}>
        <T>Pon tus precios una vez. Cuando un cliente cotice con su material y las medidas de su pieza, verá junto a tu taller un estimado con TUS precios, no uno general. Es orientativo: el precio formal lo pones tú en tu propuesta.</T>
      </p>

      <div style={{ ...S.card, background: listos ? "#E7F5EC" : "#FDEEE1", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ fontSize: 26, fontWeight: 800, color: listos ? "#0F7A4A" : "#B34D07", lineHeight: 1 }}>{listos}/{lista.length}</div>
        <div style={{ flex: 1, minWidth: 220, fontSize: 14 }}>
          <b>{hace.length ? <T>Procesos de corte que haces con precio puesto</T> : <T>Procesos de corte con precio puesto</T>}</b>
          <div style={{ color: "#4A473F" }}>
            {listos ? <T>En los que no tienen precio, el cliente sólo ve "pide propuesta".</T> : <T>Sin precios, el cliente ve un estimado general de HETNA o ninguno. Llena al menos el proceso que más vendes.</T>}
          </div>
        </div>
      </div>

      <section style={S.card}>
        <h2 style={S.h2}><span style={S.num}>1</span><T>Corte: tu precio por material</T></h2>
        <p style={S.hint}>
          <T>Precio por m² de pieza ya cortada, con el material incluido si lo pones tú. La referencia es lo que HETNA estima hoy por 1 m²; cámbiala por tu precio real. Deja en blanco lo que no cortas.</T>
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {datos.procesos_corte.map((p) => {
            const t = tar[p] || {}
            const sug = datos.sugeridos[p] || []
            return (
              <div key={p} style={{ border: "1px solid #E7E4DC", borderRadius: 10, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <h3 style={{ ...S.h3, margin: 0 }}><T>{p}</T>{datos.servicios.includes(p) ? "" : <span style={{ fontWeight: 400, color: "#9A978C" }}> · <T>no está en tus servicios</T></span>}</h3>
                  <button type="button" style={S.btn2} onClick={() => usarReferencia(p)}><T>Usar la referencia</T></button>
                </div>
                <table style={{ borderCollapse: "collapse", width: "100%" }}>
                  <thead>
                    <tr>
                      <th style={S.th}><T>Material</T></th>
                      <th style={S.th}><T>Referencia</T></th>
                      <th style={{ ...S.th, width: 96 }}><T>Tu $ por m²</T></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sug.map((s) => (
                      <tr key={s.familia}>
                        <td style={S.td}><b><T>{s.nombre}</T></b><span style={{ display: "block", fontSize: 11, color: "#9A978C" }}><T>{s.con}</T></span></td>
                        <td style={{ ...S.td, color: "#6B675C" }}>{pesos(s.m2)}</td>
                        <td style={S.td}><input style={S.input} inputMode="decimal" aria-label={`${p} ${s.nombre}`} value={t.materiales?.[s.familia] ?? ""} onChange={(e) => ponMaterial(p, s.familia, e.target.value)} /></td>
                      </tr>
                    ))}
                    <tr>
                      <td style={S.td} colSpan={2}><b><T>Otro material</T></b><span style={{ display: "block", fontSize: 11, color: "#9A978C" }}><T>Si el cliente no dice cuál o no está arriba</T></span></td>
                      <td style={S.td}><input style={S.input} inputMode="decimal" aria-label={`${p} general`} value={t.m2 ?? ""} onChange={pon(p, "m2")} /></td>
                    </tr>
                  </tbody>
                </table>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 }}>
                  <label style={S.label}><T>$ por metro de corte (opcional)</T><input style={S.input} inputMode="decimal" value={t.metro ?? ""} onChange={pon(p, "metro")} /></label>
                  <label style={S.label}><T>Pedido mínimo $</T><input style={S.input} inputMode="decimal" value={t.minimo ?? ""} onChange={pon(p, "minimo")} /></label>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><span style={S.num}>2</span><T>Piezas 3D: maquinado, torno e impresión</T></h2>
        <p style={S.hint}><T>Se guardan para el estimado de piezas 3D (volumen y tiempo de máquina del archivo del cliente). Hoy el estimado junto a tu taller sale sólo en corte; el de piezas 3D todavía no se le muestra al cliente. Deja en blanco lo que no haces.</T></p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {datos.procesos_3d.map((p) => (
            <div key={p} style={{ border: "1px solid #E7E4DC", borderRadius: 10, padding: 12 }}>
              <h3 style={S.h3}><T>{p}</T></h3>
              <div style={{ display: "grid", gap: 8 }}>
                {CAMPOS_3D[p].map(([c, etiqueta]) => (
                  <label key={c} style={S.label}><T>{etiqueta}</T><input style={S.input} inputMode="decimal" value={tar[p]?.[c] ?? ""} onChange={pon(p, c)} /></label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><span style={S.num}>3</span><T>Descuento por cantidad (opcional)</T></h2>
        <p style={S.hint}><T>Hasta 3 escalones. Aplica a todos tus procesos; nunca baja de tu pedido mínimo.</T></p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          {desc.map((d, i) => {
            const cambia = (campo) => (e) => { setMsg(null); setDesc((x) => x.map((y, j) => (j === i ? { ...y, [campo]: e.target.value } : y))) }
            return (
              <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
                <T>Desde</T>
                <input style={{ ...S.input, width: 70 }} inputMode="numeric" value={d.desde} onChange={cambia("desde")} placeholder={traducir("Ej. 10")} />
                <T>piezas,</T>
                <input style={{ ...S.input, width: 60 }} inputMode="decimal" value={d.pct} onChange={cambia("pct")} placeholder={traducir("Ej. 5")} />
                <T>% menos</T>
              </div>
            )
          })}
        </div>
      </section>

      <section style={S.card}>
        <h2 style={S.h2}><span style={S.num}>4</span><T>El dibujo o diseño de la pieza</T></h2>
        <p style={S.hint}><T>Muchos clientes llegan sólo con una foto, sin medidas. Diles desde antes si les cobras el dibujo con medidas; lo ven junto a tu taller al cotizar.</T></p>
        <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
          {[["no", "No lo cobro: va incluido si fabrican conmigo"], ["descuenta", "Lo cobro y lo descuento si fabrican conmigo"], ["si", "Lo cobro aparte"]].map(([v, etiqueta]) => (
            <label key={v} style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
              <input type="radio" name="cobro_diseno" checked={diseno.cobra === v} onChange={() => { setMsg(null); setDiseno((x) => ({ ...x, cobra: v })) }} />
              <T>{etiqueta}</T>
            </label>
          ))}
        </div>
        {(diseno.cobra === "si" || diseno.cobra === "descuenta") && (
          <label style={{ ...S.label, marginTop: 8, maxWidth: 220 }}><T>Desde $ (opcional)</T><input style={S.input} inputMode="decimal" aria-label="Dibujo desde" value={diseno.desde} onChange={(e) => { setMsg(null); setDiseno((x) => ({ ...x, desde: e.target.value })) }} /></label>
        )}
      </section>

      <section style={{ ...S.card, background: "#F3F1EA" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
          <h2 style={{ ...S.h2, margin: 0 }}><T>Así lo ve el cliente</T></h2>
          <label style={{ fontSize: 13 }}>
            <T>Cantidad:</T>{" "}
            <select style={{ ...S.input, width: "auto" }} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}>
              {[1, 10, 50, 100].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <p style={S.hint}><T>Pieza de ejemplo de 30 × 20 cm con 1.2 m de corte. Se calcula con lo que tienes escrito arriba, aunque no hayas guardado.</T></p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {datos.procesos_corte.map((p) => {
            const filas = [...(datos.sugeridos[p] || []).map((s) => [s.nombre, ejemplo(tar[p], s.familia, cantidad, descuentos)]), ["Otro material", ejemplo(tar[p], "", cantidad, descuentos)]].filter(([, v]) => v > 0)
            return (
              <div key={p} style={{ background: "#fff", borderRadius: 10, padding: 12, border: "1px solid #E7E4DC" }}>
                <h3 style={S.h3}><T>{p}</T></h3>
                {filas.length === 0 ? (
                  <p style={{ ...S.hint, margin: 0 }}><T>Sin precio: el cliente no ve estimado tuyo en este proceso.</T></p>
                ) : (
                  filas.map(([nombre, v]) => (
                    <div key={nombre} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}>
                      <span><T>{nombre}</T></span>
                      <b style={{ color: "#0F7A4A" }}>~{pesos(v)}</b>
                    </div>
                  ))
                )}
              </div>
            )
          })}
        </div>
      </section>

      <div style={S.barra}>
        <button type="button" style={{ ...S.btn, opacity: guardando ? 0.6 : 1 }} disabled={guardando} onClick={guardar}>{guardando ? <T>Guardando…</T> : <T>Guardar mis precios</T>}</button>
        {msg && <span style={{ fontSize: 13, color: msg.ok ? "#0F7A4A" : "#B3261E" }}><T>{msg.t}</T></span>}
      </div>
    </div>
  )
}
