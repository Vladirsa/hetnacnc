// @ts-nocheck
// Página del producto en el panel del taller: "Personalización". Aquí el taller
// activa o cambia lo que le pide al cliente (texto, logo, tipo de letra…) en su
// oferta de este producto. Mismo editor que "Publicar producto".
// Backend: packages/api/src/api/vendor/hetna-personalizacion.
import { T } from "../lib/idioma"
import { useEffect, useState } from "react"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"
import { EditorPersonalizacion, aServidor, deServidor, faltaEnPersonalizacion } from "../lib/editor-personalizacion"

const subirImagen = async (archivo) => {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) throw new Error("Usa una imagen JPG, PNG o WEBP.")
  if (archivo.size > 8 * 1024 * 1024) throw new Error("La imagen pesa más de 8 MB.")
  const fd = new FormData()
  fd.append("files", archivo)
  const r = await fetch("/vendor/uploads", { method: "POST", credentials: "include", body: fd })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.files?.[0]?.url) throw new Error(d.message || "No se pudo subir la imagen.")
  return d.files[0].url
}

function PersonalizacionProducto({ data }) {
  const productId = data?.id || (window.location.pathname.match(/\/products\/(prod_[A-Za-z0-9]+)/) || [])[1] || ""
  const [ofertas, setOfertas] = useState(null)
  const [valor, setValor] = useState(null)
  const [estado, setEstado] = useState({ guardando: false, error: "", ok: "" })

  useEffect(() => {
    if (!productId) return
    let vivo = true
    fetch(`/vendor/hetna-personalizacion?product_id=${productId}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { ofertas: [] }))
      .then((j) => {
        if (!vivo) return
        const os = Array.isArray(j.ofertas) ? j.ofertas : []
        setOfertas(os)
        setValor(deServidor(os.find((o) => o.personalizacion)?.personalizacion))
      })
      .catch(() => vivo && setOfertas([]))
    return () => {
      vivo = false
    }
  }, [productId])

  if (!ofertas?.length || !valor) return null // sin oferta propia en este producto, nada que configurar

  const guardar = async () => {
    const falta = faltaEnPersonalizacion(valor)
    if (falta) return setEstado({ guardando: false, error: falta, ok: "" })
    setEstado({ guardando: true, error: "", ok: "" })
    try {
      for (const o of ofertas) {
        const r = await fetch("/vendor/hetna-personalizacion", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offer_id: o.id, personalizacion: aServidor(valor) }),
        })
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.message || "No se pudo guardar.")
      }
      setEstado({ guardando: false, error: "", ok: aServidor(valor) ? "Listo: el cliente verá el botón «Personalizar»." : "Listo: el producto ya no pide personalización." })
    } catch (e) {
      setEstado({ guardando: false, error: e.message, ok: "" })
    }
  }

  return (
    <div style={{ background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 18 }}>
      <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}><T>Personalización</T></div>
      <EditorPersonalizacion valor={valor} cambiar={setValor} subirImagen={subirImagen} />
      {estado.error && <div style={{ background: "#FDECEA", color: "#9B3225", borderRadius: 10, padding: "10px 12px", fontSize: 13, marginTop: 12 }}><T>{estado.error}</T></div>}
      {estado.ok && <div style={{ background: "#E6F4EC", color: "#14683F", borderRadius: 10, padding: "10px 12px", fontSize: 13, marginTop: 12 }}><T>{estado.ok}</T></div>}
      <button type="button" disabled={estado.guardando} onClick={guardar} style={{ marginTop: 14, background: "#C2560A", color: "#fff", border: 0, borderRadius: 10, padding: "10px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer", opacity: estado.guardando ? 0.7 : 1 }}>
        <T>{estado.guardando ? "Guardando…" : "Guardar personalización"}</T>
      </button>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.detail.main.after",
})

export default PersonalizacionProducto
