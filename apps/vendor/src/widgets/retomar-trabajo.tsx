// @ts-nocheck
// Después de entrar, Mercur siempre abre "Pedidos". Si el taller venía a cotizar
// un trabajo (lib/trabajo-pendiente.ts), de aquí se le lleva a ese trabajo.
import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"

import { marcarLlevado, trabajoPorAbrir } from "../lib/trabajo-pendiente"

const RetomarTrabajo = () => {
  const navigate = useNavigate()
  useEffect(() => {
    const id = trabajoPorAbrir()
    if (!id) return
    marcarLlevado()
    navigate(`/solicitudes?cotizar=${encodeURIComponent(id)}`, { replace: true })
  }, [navigate])
  return null
}

export const config = defineWidgetConfig({
  zone: "orders.list.before",
})

export default RetomarTrabajo
