// @ts-nocheck
// Entrar al panel de taller con Google, Facebook o LinkedIn (debajo del formulario
// de entrada). Sólo entra o une a un taller que ya existe con el mismo correo (ver
// packages/api/src/api/store/hetna-social/taller). El viaje lo hace la tienda:
// /api/auth/social/<red>?para=taller → la red → /api/auth/social/<red>/regreso.
// Si algo falla, la tienda regresa aquí con ?social=<mensaje> y se muestra.
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"
import { T } from "../lib/idioma"

const REDES = [
  { id: "google", nombre: "Google", color: "#ffffff", texto: "#1F1F1F", borde: "#DADCE0" },
  { id: "facebook", nombre: "Facebook", color: "#1877F2", texto: "#ffffff", borde: "#1877F2" },
  { id: "linkedin", nombre: "LinkedIn", color: "#0A66C2", texto: "#ffffff", borde: "#0A66C2" },
]

function EntrarConRedes() {
  const aviso = new URLSearchParams(window.location.search).get("social")
  return (
    <div style={{ marginTop: 16 }}>
      {aviso && (
        <p style={{ margin: "0 0 10px", padding: "10px 12px", borderRadius: 10, background: "#FDECEA", color: "#8C1D18", fontSize: 13, lineHeight: 1.4 }}>
          <T>{aviso}</T>
        </p>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "4px 0 10px", color: "#6B675C", fontSize: 12 }}>
        <span style={{ flex: 1, height: 1, background: "rgba(20,32,51,0.12)" }} />
        <T>o entra con</T>
        <span style={{ flex: 1, height: 1, background: "rgba(20,32,51,0.12)" }} />
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {REDES.map((r) => (
          <a
            key={r.id}
            href={`/api/auth/social/${r.id}?para=taller`}
            style={{ display: "block", textAlign: "center", padding: "10px 12px", borderRadius: 10, border: `1px solid ${r.borde}`, background: r.color, color: r.texto, fontWeight: 700, fontSize: 14, textDecoration: "none" }}
          >
            <T>{`Entrar con ${r.nombre}`}</T>
          </a>
        ))}
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: "#6B675C", lineHeight: 1.4 }}>
        <T>Usa la cuenta con el mismo correo de tu taller. Si todavía no tienes taller, regístrate primero con tu correo.</T>
      </p>
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "login.after",
})

export default EntrarConRedes
