"use client"

// En /talleres/unete?trabajo=<folio> (botón «Regístrate gratis y cotiza» de la
// ficha de un trabajo): recuerda qué trabajo está esperando su precio. Se lee en
// el navegador para que la página siga siendo estática y rápida.
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import { diasRestantes, lugarTrabajo, tituloTrabajo, type TrabajoPublico } from "@/lib/trabajos/datos"
import { folioValido } from "@/lib/trabajos/folio"

export function AvisoTrabajo() {
  const folio = folioValido(useSearchParams().get("trabajo"))
  const [trabajo, setTrabajo] = useState<TrabajoPublico | null>(null)

  useEffect(() => {
    if (!folio) return
    fetch("/api/taller/trabajos-abiertos")
      .then((r) => (r.ok ? r.json() : { trabajos: [] }))
      .then((d: { trabajos: TrabajoPublico[] }) => setTrabajo(d.trabajos.find((t) => t.folio === folio) || null))
      .catch(() => {})
  }, [folio])

  if (!trabajo) return null
  const lugar = lugarTrabajo(trabajo)
  const dias = diasRestantes(trabajo)
  return (
    <div className="border-b-2 border-[#C2560A] bg-[#FDEEE1]" data-testid="aviso-trabajo">
      <div className="mx-auto max-w-[1200px] px-4 py-4 text-[#142033] lg:px-8">
        <p className="font-extrabold">
          <T>Este trabajo está esperando tu precio:</T> <T>{tituloTrabajo(trabajo)}</T>
          {lugar ? ` (${lugar})` : ""}
        </p>
        <p className="mt-1 text-sm text-[#40403A]">
          {trabajo.folio}
          {dias !== null && (
            <>
              {" · "}
              <T>{dias <= 1 ? "cierra pronto" : `cierra en ${dias} días`}</T>
            </>
          )}
          {". "}
          <T>Registra tu taller gratis y al terminar te llevamos a cotizarlo. Antes de tu primera propuesta aceptas los términos y verificas una tarjeta.</T>{" "}
          <a href="#registro" className="font-semibold text-[#C2560A] underline">
            <T>Ir al registro</T>
          </a>
        </p>
      </div>
    </div>
  )
}
