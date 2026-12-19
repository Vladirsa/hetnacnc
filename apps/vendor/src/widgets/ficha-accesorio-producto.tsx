// @ts-nocheck
// Página del producto en el panel del proveedor: «Ficha de accesorio para el
// diseñador». Si el producto es un refri, mesa, silla, sillón, isla o lámpara,
// el proveedor dice cómo se dibuja (forma, medidas, color) y con qué marca sale;
// así aparece en la biblioteca de accesorios del Cuarto completo, con filtros por
// marca y precio, y se puede comprar en HETNA desde el diseño.
// Backend: packages/api/src/api/vendor/hetna-ficha-accesorio.
import { T } from "../lib/idioma"
import { useEffect, useState } from "react"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"

const COLORES = [
  ["#F2F2F0", "Blanco"],
  ["#9AA0A8", "Gris"],
  ["#C9CED4", "Acero"],
  ["#26292D", "Negro"],
  ["#8B6B4A", "Madera"],
  ["#B5A58E", "Arena"],
  ["#4F6D8F", "Azul"],
  ["#5F7F63", "Verde"],
  ["#A8463C", "Rojo"],
]
const caja = { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 18 }
const campo = { border: "1px solid #D9D6CE", borderRadius: 8, padding: "8px 10px", fontSize: 14, width: "100%" }

function FichaAccesorioProducto({ data }) {
  const productId = data?.id || (window.location.pathname.match(/\/products\/(prod_[A-Za-z0-9]+)/) || [])[1] || ""
  const [dibujos, setDibujos] = useState([])
  const [limites, setLimites] = useState({ ancho: [150, 3000], alto: [200, 2600], fondo: [150, 900] })
  const [filas, setFilas] = useState(null)
  const [dibujo, setDibujo] = useState("")
  const [marca, setMarca] = useState("")
  const [color, setColor] = useState("")
  const [estado, setEstado] = useState({ guardando: false, error: "", ok: "" })
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    if (!productId) return
    let vivo = true
    fetch(`/vendor/hetna-ficha-accesorio?product_id=${productId}`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error()
        return r.json()
      })
      .then((j) => {
        if (!vivo) return
        const os = Array.isArray(j.ofertas) ? j.ofertas : []
        const f0 = os.find((o) => o.ficha)?.ficha
        setDibujos(Array.isArray(j.dibujos) ? j.dibujos : [])
        if (j.limites) setLimites(j.limites)
        setDibujo(f0?.dibujo || "")
        setMarca(f0?.marca || "")
        setColor(f0?.color || "")
        setFilas(os.map((o) => ({ id: o.id, variante: o.variante, ancho: o.ficha?.ancho ?? f0?.ancho ?? "", alto: o.ficha?.alto ?? f0?.alto ?? "", fondo: o.ficha?.fondo ?? f0?.fondo ?? "" })))
      })
      .catch(() => vivo && setFallo(true))
    return () => {
      vivo = false
    }
  }, [productId])

  if (fallo)
    return (
      <div style={caja}>
        <div style={{ fontSize: 16, fontWeight: 700 }}><T>Ficha de accesorio para el diseñador</T></div>
        <div style={{ fontSize: 13, color: "#9B3225", marginTop: 6 }}><T>No se pudo cargar la ficha. Recarga la página.</T></div>
      </div>
    )
  if (!filas?.length) return null

  const cambiar = (id, k, v) => setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, [k]: v } : f)))
  const enRango = (v, eje) => v !== "" && Number(v) >= limites[eje][0] && Number(v) <= limites[eje][1]

  const guardar = async () => {
    if (dibujo && filas.some((f) => !enRango(f.ancho, "ancho") || !enRango(f.alto, "alto") || !enRango(f.fondo, "fondo")))
      return setEstado({ guardando: false, error: `Pon las medidas de cada presentación en milímetros: ancho de ${limites.ancho[0]} a ${limites.ancho[1]}, alto de ${limites.alto[0]} a ${limites.alto[1]} y fondo de ${limites.fondo[0]} a ${limites.fondo[1]}.`, ok: "" })
    setEstado({ guardando: true, error: "", ok: "" })
    let actual = null
    try {
      for (const f of filas) {
        actual = f
        const ficha = dibujo ? { dibujo, ancho: Number(f.ancho), alto: Number(f.alto), fondo: Number(f.fondo), ...(color ? { color } : {}), ...(marca.trim() ? { marca: marca.trim() } : {}) } : null
        const r = await fetch("/vendor/hetna-ficha-accesorio", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offer_id: f.id, ficha }),
        })
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.message || "No se pudo guardar.")
      }
      setEstado({ guardando: false, error: "", ok: dibujo ? "Listo: en unos minutos tu producto sale en la biblioteca de accesorios del diseñador." : "Listo: el producto ya no tiene ficha de accesorio." })
    } catch (e) {
      const cual = actual && filas.length > 1 ? ` (${actual.variante || "presentación"}; las anteriores sí se guardaron)` : ""
      setEstado({ guardando: false, error: `${e.message}${cual}`, ok: "" })
    }
  }

  return (
    <div style={caja}>
      <div style={{ fontSize: 16, fontWeight: 700 }}><T>Ficha de accesorio para el diseñador</T></div>
      <p style={{ fontSize: 13, color: "#6B6A63", margin: "4px 0 12px" }}>
        <T>Si es un refrigerador, mesa, silla, sillón, isla o lámpara, dinos cómo se ve: quien diseñe un cuarto en HETNA lo puede poner en su 3D con tus medidas, ver tu marca y comprarlo.</T>
      </p>
      <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
        <T>¿Qué forma tiene?</T>
        <select value={dibujo} onChange={(e) => setDibujo(e.target.value)} style={{ ...campo, marginTop: 4 }}>
          <option value="">— No es un accesorio del diseñador —</option>
          {dibujos.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nombre}
            </option>
          ))}
        </select>
      </label>
      {dibujo && (
        <div style={{ display: "grid", gap: 10 }}>
          <label style={{ fontSize: 12, fontWeight: 600 }}>
            <T>Marca</T>
            <input value={marca} maxLength={40} onChange={(e) => setMarca(e.target.value)} style={{ ...campo, marginTop: 4 }} />
          </label>
          <div style={{ fontSize: 12, fontWeight: 600 }}>
            <T>Color</T>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
              {COLORES.map(([hex, nombre]) => (
                <button key={hex} type="button" title={nombre} aria-label={nombre} aria-pressed={color === hex} onClick={() => setColor(color === hex ? "" : hex)} style={{ width: 28, height: 28, borderRadius: 14, background: hex, border: color === hex ? "3px solid #C2560A" : "1px solid #D9D6CE", cursor: "pointer" }} />
              ))}
            </div>
          </div>
          {filas.map((f) => (
            <div key={f.id} style={{ display: "grid", gap: 4 }}>
              {filas.length > 1 && <span style={{ fontSize: 13, fontWeight: 600, color: "#40403A" }}>{f.variante && f.variante !== "Default variant" ? f.variante : <T>Presentación única</T>}</span>}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {[["ancho", "Ancho"], ["alto", "Alto"], ["fondo", "Fondo"]].map(([k, t]) => (
                <label key={k} style={{ fontSize: 12, fontWeight: 600 }}>
                  <T>{t}</T> (mm)
                  <input type="number" min={limites[k][0]} max={limites[k][1]} value={f[k]} onChange={(e) => cambiar(f.id, k, e.target.value)} style={{ ...campo, marginTop: 4 }} />
                </label>
              ))}
              </div>
            </div>
          ))}
          <span style={{ fontSize: 12, color: "#6B6A63" }}>
            <T>Medidas exteriores del producto. Si tiene varias presentaciones, cada una lleva sus medidas.</T>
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

export default FichaAccesorioProducto
