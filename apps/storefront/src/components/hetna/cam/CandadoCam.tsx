"use client"

// Lo que ve quien quiere descargar un programa y su plan no alcanza: por qué,
// y el paso que sigue (entrar a su cuenta o ver los planes). También la línea
// de "te quedan N este mes".
import { conPais, usePais } from "@/lib/hetna/con-pais"
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

export type CupoVista = { incluido: boolean; limite: number | null; usadas: number; restantes: number | null }
export type EstadoCamVista = { plan: string; plan_nombre: string; basico: CupoVista; torno: CupoVista; plasma?: boolean; grabado: boolean; multieje: boolean }
export type OfertaVista = { clave: string; nombre: string; precio: string; nota: string; anual?: string; incluye: string }
export type NegadoCam = { codigo: "sesion" | "plan" | "cupo" | "servicio"; mensaje: string; plan_necesario?: string; estado?: EstadoCamVista; oferta?: OfertaVista | null }

const PLANES = "/mx/servicios/cotizador-cnc#planes"

/** El cupo del plan de quien está viendo la herramienta. `version` cambia para volver a leerlo tras una descarga. */
export function useCupoCam(version = 0) {
  const [cupo, setCupo] = useState<{ sesion: boolean; estado: EstadoCamVista | null } | null>(null)
  useEffect(() => {
    let vivo = true
    fetch("/api/cam/cupo", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => vivo && setCupo(d))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [version])
  return cupo
}

export function textoCupo(sesion: boolean, c: CupoVista | undefined, plan: string | undefined, que: string): string {
  if (!c) return ""
  if (!sesion) return c.incluido ? `Calcular y simular es gratis. Para descargar entra a tu cuenta: tienes ${c.limite} programas gratis al mes.` : `Calcular y simular es gratis. ${que} se descarga con plan Taller o mayor.`
  if (!c.incluido) return `${que} se descarga con plan Taller o mayor. Tu plan es ${plan}.`
  if (c.restantes === null) return `Plan ${plan}: descargas sin límite.`
  return `Plan ${plan}: te quedan ${c.restantes} de ${c.limite} programas este mes.`
}

/** Línea de cupo del corte por plasma: calcular y simular es libre; descargar es desde el plan Taller. */
export function textoCupoPlasma(sesion: boolean, incluido: boolean | undefined, plan: string | undefined): string {
  if (incluido) return `Plan ${plan}: el corte por plasma se descarga sin límite.`
  return sesion ? `El corte por plasma se descarga con plan Taller o mayor. Tu plan es ${plan}. Calcular y simular es gratis.` : "Calcular y simular es gratis. El corte por plasma se descarga con plan Taller o mayor."
}

export function CandadoCam({ negado, oscuro = false, regreso }: { negado: NegadoCam; oscuro?: boolean; regreso: string }) {
  const caja = oscuro ? "border-[#6a3a14] bg-[#2a1a0c] text-[#F6C79B]" : "border-[#F2A65A] bg-[#FDEEE1] text-[#1B1B18]"
  const pais = usePais()
  const boton = "inline-flex items-center justify-center rounded-[8px] bg-[#C2560A] px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-[#A84A08]"
  return (
    <div role="alert" className={`flex flex-col gap-2 rounded-[10px] border p-3 text-[13.5px] leading-snug ${caja}`}>
      <span><T>{negado.mensaje}</T></span>
      {negado.codigo === "sesion" && (
        <a href={conPais(pais, `/mx/login?volver=${encodeURIComponent(conPais(pais, regreso))}`)} className={boton}>
          <T>Entrar o crear mi cuenta</T>
        </a>
      )}
      {(negado.codigo === "plan" || negado.codigo === "cupo") && negado.oferta && (
        // qué plan lo abre, cuánto cuesta y qué trae: sin tener que ir a buscarlo
        <div className={`rounded-[8px] border px-3 py-2 ${oscuro ? "border-[#6a3a14] bg-black/20" : "border-[#F2A65A] bg-white/60"}`}>
          <p className="m-0 text-[14.5px] font-bold">
            <T>Plan</T> {negado.oferta.nombre} · {negado.oferta.precio} <T>{negado.oferta.nota}</T>
          </p>
          {negado.oferta.anual && <p className="m-0 text-[12px] opacity-80"><T>{negado.oferta.anual}</T></p>}
          <p className="m-0 mt-1 text-[13px]"><T>{negado.oferta.incluye}</T></p>
        </div>
      )}
      {(negado.codigo === "plan" || negado.codigo === "cupo") && (
        <a href={conPais(pais, PLANES)} className={boton}>
          {negado.oferta ? <><T>Ver el plan</T> {negado.oferta.nombre}</> : <T>Ver los planes</T>}
        </a>
      )}
    </div>
  )
}
