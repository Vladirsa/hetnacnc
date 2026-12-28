"use client"

// Cotizar un mueble: la cotización se crea en el Cotizador del taller (la app), con su folio y la
// liga donde el cliente la acepta y paga el anticipo. Muebles ya no saca un PDF de presupuesto
// propio: el PDF sale del Cotizador, con los datos y el formato del taller, y cuenta en su plan.
import Link from "next/link"
import { useState } from "react"

import { avisarUso } from "@/lib/generador/uso"
import { mandarAlCotizador } from "@/lib/muebles/acciones"
import type { PedidoCotizador } from "@/lib/muebles/precioCliente"
import { ligaCuenta, rutaAqui } from "@/lib/muebles/regreso"

export type RegistroCotizador = { folio: string | null; liga: string; whatsapp: string | null }
export type FalloCotizador = { texto: string; login?: boolean; vincular?: boolean }

const pesos = (n: number) => `$${n.toLocaleString("es-MX", { maximumFractionDigits: n >= 1000 ? 0 : 2 })}`
const LIGA = "font-bold underline underline-offset-2"

/** Lo que pasó al mandarla: quedó (con su folio y sus ligas) o qué falta para que quede. */
export function AvisoCotizador({ locale, registro, fallo }: { locale: string; registro: RegistroCotizador | null; fallo: FalloCotizador | null }) {
  // al volver de entrar a la cuenta se regresa a esta misma pantalla
  const aqui = rutaAqui()
  return (
    <>
      {registro && (
        <p className="m-0 text-[12.5px] font-semibold leading-snug text-[#9FE0B5]" role="status" data-testid="registro-cotizador">
          Quedó en tu Cotizador{registro.folio ? ` con el folio ${registro.folio}` : ""}. El PDF sale desde tu Cotizador.{" "}
          <a href={registro.liga} target="_blank" rel="noopener noreferrer" className={LIGA}>Ver la cotización</a>
          {registro.whatsapp && <>{" · "}<a href={registro.whatsapp} target="_blank" rel="noopener noreferrer" className={LIGA}>Mandarla por WhatsApp</a></>}
        </p>
      )}
      {fallo && (
        <p className="m-0 rounded-[8px] bg-[#2A1A0E] px-2 py-1.5 text-[12px] leading-snug text-[#FFCF9E]" role="status" data-testid="aviso-cotizador">
          {fallo.login ? "Entra a tu cuenta para cotizar: crearla es gratis." : fallo.vincular ? "Para cotizar, conecta tu Cotizador: si no lo tienes, se activa ahí mismo con 14 días de prueba. Luego vuelve a tocar «Cotizar en mi Cotizador»." : fallo.texto}{" "}
          {fallo.login && (
            <>
              <Link href={ligaCuenta(locale, "register", aqui)} className={LIGA} data-testid="cotizar-crear-cuenta">Crear cuenta gratis</Link>
              {" · "}
              <Link href={ligaCuenta(locale, "login", aqui)} className="underline underline-offset-2" data-testid="cotizar-entrar">Ya tengo cuenta</Link>
            </>
          )}
          {fallo.vincular && <a href="/api/app/entrar-cotizador" target="_blank" rel="noopener noreferrer" className={LIGA} data-testid="cotizar-conectar">Conectar mi Cotizador</a>}
          {/de tu plan/.test(fallo.texto) && <Link href={`/${locale}/servicios/cotizador-cnc#planes`} className={LIGA}>Ver planes</Link>}
        </p>
      )}
    </>
  )
}

type Props = {
  locale: string
  /** lo que se manda, o el aviso de por qué todavía no se puede (faltan precios, el diseño tiene errores) */
  armar: () => PedidoCotizador | string
  /** al pedir cotizar con precios pendientes: lleva a ponerlos */
  alFaltar?: () => void
  /** la cotización ya quedó en el Cotizador */
  alQuedar?: () => void
}

/** El botón «Cotizar» con los dos datos del cliente que pide el Cotizador. */
export function CotizarEnCotizador({ locale, armar, alFaltar, alQuedar }: Props) {
  const [cliente, setCliente] = useState("")
  const [whats, setWhats] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [registro, setRegistro] = useState<RegistroCotizador | null>(null)
  const [fallo, setFallo] = useState<FalloCotizador | null>(null)
  const pedido = armar()
  const cotizar = async () => {
    if (enviando) return
    setRegistro(null)
    setFallo(null)
    if (typeof pedido === "string") {
      alFaltar?.()
      return setFallo({ texto: pedido })
    }
    if (!cliente.trim()) return setFallo({ texto: "Escribe el nombre de tu cliente." })
    setEnviando(true)
    const { total: _total, ...datos } = pedido
    const r = await mandarAlCotizador({ cliente: { nombre: cliente.trim(), ...(whats.trim() ? { whatsapp: whats.trim() } : {}) }, ...datos })
    setEnviando(false)
    if (!r.ok) return setFallo({ texto: r.mensaje, login: r.noAutenticado, vincular: r.sinVinculo })
    setRegistro({ folio: r.folio, liga: r.liga, whatsapp: r.whatsapp })
    avisarUso("cotizar")
    alQuedar?.()
  }
  const CAMPO = "min-h-[44px] w-full rounded-[8px] border border-[#2A3546] bg-[#121923] px-2 text-[16px] text-white outline-none focus:border-[#F07A1A] lg:min-h-[36px] lg:text-[13px]"
  return (
    <div className="flex flex-col gap-2 border-t border-[#1F2937] pt-2" data-testid="cotizar-en-cotizador">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#C9D2E0]">
          Cliente
          <input value={cliente} onChange={(e) => setCliente(e.target.value.slice(0, 80))} placeholder="Nombre" autoComplete="off" className={CAMPO} data-testid="cotizar-cliente" />
        </label>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#C9D2E0]">
          Su WhatsApp
          <input value={whats} onChange={(e) => setWhats(e.target.value.slice(0, 20))} inputMode="tel" placeholder="Opcional" autoComplete="off" className={CAMPO} data-testid="cotizar-whatsapp" />
        </label>
      </div>
      <button type="button" onClick={cotizar} disabled={enviando} className="min-h-[44px] w-full rounded-[10px] bg-[#FF6A1A] px-3 text-[13px] font-bold text-black hover:bg-[#FF8A3D] disabled:opacity-50" data-testid="cotizar-boton">
        {enviando ? "Mandando a tu Cotizador…" : typeof pedido === "string" ? "Cotizar en mi Cotizador" : `Cotizar en mi Cotizador · ${pesos(pedido.total)}`}
      </button>
      <AvisoCotizador locale={locale} registro={registro} fallo={fallo} />
      <p className="m-0 text-[11px] leading-snug text-[#8A97AB]">Se guarda en tu Cotizador con folio y una liga para que tu cliente la acepte y pague el anticipo. El PDF sale de ahí, con los datos de tu taller.</p>
    </div>
  )
}
