// Avisa, arriba de la pantalla nativa "Tiendas" (los talleres que ya tienen
// cuenta), cuántos talleres llenaron el formulario "Únete a la red" y
// todavía no se les ha dado seguimiento — para que Vlado no tenga que
// acordarse de revisar "Talleres nuevos" aparte: lo ve en el mismo lugar
// donde ya revisa sus tiendas/talleres.
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Container, Text, Button } from "@medusajs/ui"
import { defineWidgetConfig } from "@mercurjs/dashboard-sdk"

const tokenLocal = (): string | null => {
  try {
    return localStorage.getItem("medusa_auth_token")
  } catch {
    return null
  }
}

const StoresListTalleresNuevos = () => {
  const [nuevos, setNuevos] = useState<number | null>(null)

  useEffect(() => {
    let vivo = true
    const t = tokenLocal()
    fetch("/admin/hetna-talleres-prospectos?estado=nuevo", {
      credentials: "include",
      headers: t ? { authorization: `Bearer ${t}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (vivo) setNuevos(d?.totales?.nuevo ?? 0)
      })
      .catch(() => {
        if (vivo) setNuevos(null)
      })
    return () => {
      vivo = false
    }
  }, [])

  if (!nuevos) return null

  return (
    <Container className="flex items-center justify-between gap-4 px-6 py-4">
      <Text size="small">
        <span className="font-medium">{nuevos}</span>{" "}
        {nuevos === 1 ? "taller llenó" : "talleres llenaron"} el formulario "Únete a la red" y
        todavía no se les ha dado seguimiento.
      </Text>
      <Button asChild variant="secondary" size="small">
        <Link to="/talleres-nuevos">Ver talleres nuevos</Link>
      </Button>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "stores.list.before",
})

export default StoresListTalleresNuevos
