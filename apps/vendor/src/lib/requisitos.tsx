// @ts-nocheck
// Requisitos para publicar y cotizar en HETNA (términos vigentes + tarjeta
// verificada). Aviso reutilizable para el tablero y las listas del panel.
// Backend: /vendor/hetna-requisitos (packages/api/src/lib/requisitos-vendedor.ts)
import { useEffect, useState } from "react"

import { T } from "./idioma"

export const LLAVE_TERMINOS = "hetna_terminos_aceptados"

export async function leerRequisitos(extra = "") {
  const r = await fetch(`/vendor/hetna-requisitos${extra}`, { credentials: "include" })
  if (!r.ok) throw new Error("No se pudo leer el estado de tu cuenta.")
  return r.json()
}

export async function aceptarTerminos(version: string, nombre = "") {
  const r = await fetch("/vendor/hetna-requisitos/terminos", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ version, nombre }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.message || "No se guardó.")
}

/** Usa el estado de requisitos; si en la entrada marcó "acepto", lo registra solo. */
export function useRequisitos() {
  const [estado, setEstado] = useState(null)
  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        let e = await leerRequisitos()
        // Aceptó los términos en la página de entrada (casilla): se deja constancia
        let marcado = ""
        try {
          marcado = localStorage.getItem(LLAVE_TERMINOS) || ""
        } catch {}
        if (!e.exento && (!e.terminos.ok || e.terminos.nueva) && marcado === e.terminos.version_vigente) {
          await aceptarTerminos(marcado).catch(() => {})
          e = await leerRequisitos()
        }
        if (vivo) setEstado(e)
      } catch {
        if (vivo) setEstado(null)
      }
    })()
    return () => {
      vivo = false
    }
  }, [])
  return estado
}

export function AvisoRequisitos() {
  const e = useRequisitos()
  if (e?.completo && e.terminos.nueva) {
    return (
      <Aviso boton="Leer y aceptar">
        <strong><T>Hay contrato nuevo para talleres.</T></strong> <T>El que aceptaste vale hasta un día antes del</T> {fechaMx(e.terminos.exigible_desde)}. <T>Acéptalo antes para seguir publicando y cotizando sin pausas.</T>
      </Aviso>
    )
  }
  if (!e || e.completo) return null
  // Para publicar y para la primera propuesta bastan los términos; la tarjeta es
  // para seguir cotizando y para cobrar
  const texto = !e.terminos.ok
    ? "para publicar falta aceptar los Términos para vendedores" + (e.tarjeta.ok ? "." : e.primera_propuesta ? "; con eso ya puedes mandar tu primera propuesta, sin tarjeta." : "; la tarjeta la verificas para mandar otra propuesta y cobrar tus ventas.")
    : e.primera_propuesta
      ? "ya puedes publicar y mandar tu primera propuesta. La tarjeta la verificas para mandar la siguiente y cobrar tus ventas."
      : "ya puedes publicar. Para mandar otra propuesta y cobrar tus ventas falta verificar tu tarjeta."
  return (
    <Aviso boton="Activar ahora">
      <strong>Activa tu cuenta:</strong> {texto} Toma un minuto;{" "}
      {e.metodos?.stripe ? "verificar la tarjeta no tiene costo." : `el cargo de $${e.monto_verificacion || 10} de la tarjeta se devuelve al momento.`}
    </Aviso>
  )
}

/** «2027-01-18» → «18 de enero de 2027» (sin que la zona horaria la recorra un día) */
export const fechaMx = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "")

function Aviso({ children, boton }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 12,
        alignItems: "center",
        justifyContent: "space-between",
        padding: "14px 16px",
        borderRadius: 10,
        background: "#FFF4E8",
        border: "1px solid #F2C98F",
        color: "#5A3A12",
        margin: "0 0 12px",
      }}
    >
      <span style={{ fontSize: 14 }}>{children}</span>
      <a
        href="/seller/requisitos"
        style={{ background: "#C2560A", color: "#fff", padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 14, textDecoration: "none" }}
      >
        <T>{boton}</T>
      </a>
    </div>
  )
}
