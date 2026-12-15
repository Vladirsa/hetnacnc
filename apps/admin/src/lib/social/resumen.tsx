// Social Hub: pestaña "Resumen" — lo primero que ves al entrar.
// No junta datos nuevos: toma lo mismo que ya cargan "Pendientes", "Calendario"
// y "Publicadas" (datos.publicaciones) y pide los totales de la semana al mismo
// endpoint que usa "Resultados" (/metricas?dias=7). De un vistazo: cuánto hay
// pendiente, qué sale hoy, y si la semana está vendiendo. Cada tarjeta tiene un
// botón que te manda directo a esa pestaña.
import { useEffect, useState } from "react"
import { C, api, boton, caja } from "./comun"
import type { Pub } from "./comun"

const hoyISO = () => new Date().toLocaleDateString("en-CA") // YYYY-MM-DD en hora local
const esHoy = (iso: string | null) => !!iso && new Date(iso).toLocaleDateString("en-CA") === hoyISO()

function Tarjeta({ titulo, valor, ayuda, color, accion }: { titulo: string; valor: string | number; ayuda?: string; color?: string; accion: { texto: string; ir: () => void } }) {
  return (
    <div style={{ ...caja, marginBottom: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 108 }}>
      <div>
        <p style={{ margin: 0, fontSize: 12, color: C.tenue }}>{titulo}</p>
        <p style={{ margin: "4px 0 0", fontSize: 28, fontWeight: 800, color: color || C.texto }}>{valor}</p>
        {ayuda && <p style={{ margin: "2px 0 0", fontSize: 12, color: C.tenue }}>{ayuda}</p>}
      </div>
      <button type="button" onClick={accion.ir} style={{ ...boton("normal"), marginTop: 10, alignSelf: "flex-start", fontSize: 12, padding: "4px 10px" }}>
        {accion.texto} →
      </button>
    </div>
  )
}

export function Resumen({ publicaciones, irA }: { publicaciones: Pub[]; irA: (v: string) => void }) {
  const [semana, setSemana] = useState<{ clics: number; registros: number; ingresos: number } | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    api<any>("/metricas?dias=7")
      .then((m) => setSemana(m?.ventas?.totales || { clics: 0, registros: 0, ingresos: 0 }))
      .catch((e) => setError((e as Error).message))
  }, [])

  const pendientes = publicaciones.filter((p) => ["borrador", "error", "parcial"].includes(p.estado))
  const conError = pendientes.filter((p) => p.estado === "error").length
  const hoyProgramadas = publicaciones.filter((p) => p.estado === "programada" && esHoy(p.programada_para))
  const hoyPublicadas = publicaciones.filter((p) => p.estado === "publicada" && esHoy(p.publicada_en))
  const pesos = (n: number) => "$" + Math.round(n || 0).toLocaleString("es-MX")

  return (
    <div>
      <p style={{ margin: "0 0 12px", fontSize: 13, color: C.tenue }}>Lo que necesitas saber hoy, de un vistazo. Si algo te urge, dale clic a su tarjeta.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 16 }}>
        <Tarjeta
          titulo="Pendientes de revisar"
          valor={pendientes.length}
          ayuda={conError ? `${conError} con error` : pendientes.length ? "Esperando tu revisión" : "Todo al día"}
          color={conError ? C.rojo : pendientes.length ? "#8A5A00" : C.verde}
          accion={{ texto: "Ver pendientes", ir: () => irA("pendientes") }}
        />
        <Tarjeta
          titulo="Programadas para hoy"
          valor={hoyProgramadas.length}
          ayuda="Van a salir solas"
          accion={{ texto: "Ver calendario", ir: () => irA("calendario") }}
        />
        <Tarjeta
          titulo="Publicadas hoy"
          valor={hoyPublicadas.length}
          color={hoyPublicadas.length ? C.verde : undefined}
          accion={{ texto: "Ver publicadas", ir: () => irA("publicada") }}
        />
        <Tarjeta
          titulo="Clics esta semana"
          valor={semana ? semana.clics : "…"}
          ayuda={semana ? `${semana.registros} registros · ${pesos(semana.ingresos)} en ventas` : error || "Cargando…"}
          accion={{ texto: "Ver resultados", ir: () => irA("resultados") }}
        />
      </div>
    </div>
  )
}
