// @ts-nocheck
// Página del producto en el panel del taller: «Ficha para el diseñador de
// muebles» (Fase C1). El taller dice a qué herraje de la lista de compra
// corresponde su producto y cuántas piezas trae cada presentación; así
// «Compra los herrajes en HETNA» lo encuentra sin adivinar por el título.
// Backend: packages/api/src/api/vendor/hetna-ficha-herraje.
import { T } from "../lib/idioma"
import { useEffect, useState } from "react"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"

const UNIDAD = { piezas: "Piezas que trae", pares: "Pares que trae", metros: "Metros que trae" }
const caja = { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 18 }
const campo = { border: "1px solid #D9D6CE", borderRadius: 8, padding: "8px 10px", fontSize: 14, width: "100%" }

function FichaHerrajeProducto({ data }) {
  const productId = data?.id || (window.location.pathname.match(/\/products\/(prod_[A-Za-z0-9]+)/) || [])[1] || ""
  const [tipos, setTipos] = useState([])
  const [filas, setFilas] = useState(null)
  const [tipo, setTipo] = useState("")
  const [estado, setEstado] = useState({ guardando: false, error: "", ok: "" })
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    if (!productId) return
    let vivo = true
    fetch(`/vendor/hetna-ficha-herraje?product_id=${productId}`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error()
        return r.json()
      })
      .then((j) => {
        if (!vivo) return
        const os = Array.isArray(j.ofertas) ? j.ofertas : []
        setTipos(Array.isArray(j.tipos) ? j.tipos : [])
        setTipo(os.find((o) => o.ficha)?.ficha.tipo || "")
        setFilas(os.map((o) => ({ id: o.id, variante: o.variante, medida: o.ficha?.medida ?? "", piezas: o.ficha?.piezas ?? 1 })))
      })
      .catch(() => vivo && setFallo(true))
    return () => {
      vivo = false
    }
  }, [productId])

  if (fallo)
    return (
      <div style={caja}>
        <div style={{ fontSize: 16, fontWeight: 700 }}><T>Ficha para el diseñador de muebles</T></div>
        <div style={{ fontSize: 13, color: "#9B3225", marginTop: 6 }}><T>No se pudo cargar la ficha. Recarga la página.</T></div>
      </div>
    )
  if (!filas?.length) return null // cargando, o sin oferta propia en este producto: nada que marcar

  const def = tipos.find((t) => t.id === tipo)
  const cambiar = (id, k, v) => setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, [k]: v } : f)))

  const guardar = async () => {
    if (def && filas.some((f) => !(Number(f.piezas) >= 1))) return setEstado({ guardando: false, error: "Pon cuántas trae cada presentación (al menos 1).", ok: "" })
    if (def?.medida && filas.some((f) => !(Number(f.medida) >= 1))) return setEstado({ guardando: false, error: `Pon el ${def.medida.toLowerCase()} de cada presentación: sin medida el diseñador no puede proponerla.`, ok: "" })
    setEstado({ guardando: true, error: "", ok: "" })
    let actual = null
    try {
      for (const f of filas) {
        actual = f
        const ficha = def ? { tipo: def.id, piezas: Number(f.piezas), ...(def.medida && f.medida !== "" ? { medida: Number(f.medida) } : {}) } : null
        const r = await fetch("/vendor/hetna-ficha-herraje", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offer_id: f.id, ficha }),
        })
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.message || "No se pudo guardar.")
      }
      setEstado({ guardando: false, error: "", ok: def ? "Listo: en unos minutos el diseñador de muebles propone este producto." : "Listo: el producto ya no tiene ficha." })
    } catch (e) {
      const cual = actual && filas.length > 1 ? ` (${actual.variante || "presentación"}; las anteriores sí se guardaron)` : ""
      setEstado({ guardando: false, error: `${e.message}${cual}`, ok: "" })
    }
  }

  return (
    <div style={caja}>
      <div style={{ fontSize: 16, fontWeight: 700 }}><T>Ficha para el diseñador de muebles</T></div>
      <p style={{ fontSize: 13, color: "#6B6A63", margin: "4px 0 12px" }}>
        <T>Si es un herraje, márcalo: cuando alguien diseñe un mueble en HETNA y su lista de compra lo pida, le proponemos tu producto para agregarlo al carrito.</T>
      </p>
      <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
        <T>¿Qué herraje es?</T>
        <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={{ ...campo, marginTop: 4 }}>
          <option value="">— No es un herraje del diseñador —</option>
          {tipos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre}
            </option>
          ))}
        </select>
      </label>
      {def && (
        <div style={{ display: "grid", gap: 8 }}>
          {filas.map((f) => (
            <div key={f.id} style={{ display: "grid", gridTemplateColumns: def.medida ? "1.4fr 1fr 1fr" : "1.4fr 1fr", gap: 8, alignItems: "end" }}>
              <span style={{ fontSize: 13, color: "#40403A", paddingBottom: 8 }}>{f.variante && f.variante !== "Default variant" ? f.variante : <T>Presentación única</T>}</span>
              {def.medida && (
                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  <T>{def.medida}</T> (mm)
                  <input type="number" min={1} max={5000} value={f.medida} onChange={(e) => cambiar(f.id, "medida", e.target.value)} style={{ ...campo, marginTop: 4 }} />
                </label>
              )}
              <label style={{ fontSize: 12, fontWeight: 600 }}>
                <T>{UNIDAD[def.unidad] || "Piezas que trae"}</T>
                <input type="number" min={1} max={100000} value={f.piezas} onChange={(e) => cambiar(f.id, "piezas", e.target.value)} style={{ ...campo, marginTop: 4 }} />
              </label>
            </div>
          ))}
          <span style={{ fontSize: 12, color: "#6B6A63" }}>
            <T>Ejemplo: una bolsa de 100 pijas de 16 mm lleva Largo 16 y 100 piezas; un juego de correderas de 450 mm lleva Largo 450 y 1 par.</T>
          </span>
        </div>
      )}
      {estado.error && <div style={{ background: "#FDECEA", color: "#9B3225", borderRadius: 10, padding: "10px 12px", fontSize: 13, marginTop: 12 }}><T>{estado.error}</T></div>}
      {estado.ok && <div style={{ background: "#E6F4EC", color: "#14683F", borderRadius: 10, padding: "10px 12px", fontSize: 13, marginTop: 12 }}><T>{estado.ok}</T></div>}
      <button type="button" disabled={estado.guardando} onClick={guardar} style={{ marginTop: 14, background: "#C2560A", color: "#fff", border: 0, borderRadius: 10, padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer", opacity: estado.guardando ? 0.7 : 1 }}>
        <T>{estado.guardando ? "Guardando…" : "Guardar ficha"}</T>
      </button>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.detail.main.after",
})

export default FichaHerrajeProducto
