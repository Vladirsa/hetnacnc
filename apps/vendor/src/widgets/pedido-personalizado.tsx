// @ts-nocheck
// Página del pedido en el panel del taller: lo que el cliente eligió en cada
// pieza de Impresión 3D bajo pedido (color, colores de cada parte en las piezas
// "· 2 colores" y el texto de llaveros y letras), para imprimirla tal cual.
// Backend: packages/api/src/api/vendor/hetna-impresion/pedido/[id].
import { T } from "../lib/idioma"
import { useEffect, useState } from "react"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"

/** El id del pedido: el que da el panel o, si no, el de la dirección (/orders/order_…). */
const idPedido = (data) => data?.id || (window.location.pathname.match(/\/orders\/(order_[A-Za-z0-9]+)/) || [])[1] || ""

function PedidoPersonalizado({ data }) {
  const [piezas, setPiezas] = useState([])
  const id = idPedido(data)

  useEffect(() => {
    if (!id) return
    let vivo = true
    fetch(`/vendor/hetna-impresion/pedido/${id}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { piezas: [] }))
      .then((j) => vivo && setPiezas(Array.isArray(j.piezas) ? j.piezas : []))
      .catch(() => vivo && setPiezas([]))
    return () => {
      vivo = false
    }
  }, [id])

  if (!piezas.length) return null
  return (
    <div style={{ background: "#FFF7EC", border: "1px solid #F2C98F", borderRadius: 12, padding: 16 }}>
      <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 2 }}><T>Cómo lo quiere el cliente</T></div>
      <div style={{ fontSize: 13, color: "#6B675C", marginBottom: 10 }}><T>Hazlo tal cual: lo que eligió y escribió al comprar (la liga de cada imagen dura una hora; recarga la página si venció).</T></div>
      {piezas.map((p) => (
        <div key={p.id} style={{ borderTop: "1px solid #F2C98F", padding: "8px 0" }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            <T>{p.titulo}</T>
            {p.variante ? <span style={{ fontWeight: 400, color: "#6B675C" }}> · <T>{p.variante}</T></span> : null}
            {p.cantidad > 1 ? <span style={{ fontWeight: 400, color: "#6B675C" }}> · {p.cantidad} <T>piezas</T></span> : null}
          </div>
          {p.detalle.map(([k, v], n) => (
            <div key={`${k}-${n}`} style={{ fontSize: 14, marginTop: 2 }}>
              <span style={{ color: "#6B675C" }}><T>{k}</T>:</span> <b>{v}</b>
            </div>
          ))}
          {p.diseno ? (
            <div style={{ fontSize: 14, marginTop: 4 }}>
              <a href={p.diseno} target="_blank" rel="noopener noreferrer" style={{ color: "#C2560A", fontWeight: 600 }}>
                ✂ <T>Abrir el diseño para cortar</T>
              </a>
            </div>
          ) : null}
          {(p.archivos || []).map((a, n) => (
            <div key={n} style={{ fontSize: 14, marginTop: 4 }}>
              <a href={a.url} target="_blank" rel="noopener noreferrer" style={{ color: "#C2560A", fontWeight: 600 }}>
                ⬇ <T>Descargar</T> {a.etiqueta}: {a.nombre}
              </a>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "orders.detail.main.before",
})

export default PedidoPersonalizado
