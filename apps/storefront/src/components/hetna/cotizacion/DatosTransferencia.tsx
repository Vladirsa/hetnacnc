"use client"

// A dónde depositar el anticipo: el banco que el taller puso en su Cotizador
// (Configuración → Diseño de tu cotización), lo mismo que ya imprime su PDF.
// El dinero va directo a su cuenta: HETNA no lo recibe.
import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"
import type { BancoTaller } from "@/lib/cotizador/liga"

const enGrupos = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ")

export function DatosTransferencia({ banco, taller }: { banco: BancoTaller; taller: string }) {
  const [copiado, setCopiado] = useState("")
  const copiar = async (n: string) => {
    try {
      await navigator.clipboard.writeText(n)
      setCopiado(n)
      setTimeout(() => setCopiado(""), 2000)
    } catch {
      // Sin permiso para copiar: el número se puede seleccionar a mano
    }
  }
  const numeros: [string, string, string][] = [
    ["CLABE", banco.clabe, banco.clabe],
    ["Número de cuenta", banco.cuenta, banco.cuenta],
    ["Tarjeta de débito", banco.tarjeta, enGrupos(banco.tarjeta)],
  ]
  return (
    <div className="mt-3 rounded-[12px] border border-[#E7E4DC] bg-[#FBFAF7] p-4">
      <p className="m-0 text-[14px] font-bold text-[#142033]"><T>Datos para transferencia o depósito</T></p>
      <dl className="m-0 mt-2 grid gap-2 text-[14px] text-[#1B1B18]">
        {banco.banco ? <Renglon k="Banco">{banco.banco}</Renglon> : null}
        {banco.titular ? <Renglon k="Titular">{banco.titular}</Renglon> : null}
        {numeros.filter(([, n]) => n).map(([k, n, visible]) => (
          <Renglon key={k} k={k}>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="break-all text-[16px] font-bold tabular-nums">{visible}</span>
              <button type="button" onClick={() => copiar(n)} className="min-h-[32px] rounded-[8px] border border-[#E7E4DC] bg-white px-3 text-[13px] font-semibold text-[#B34D07]">
                {copiado === n ? <T>Copiado</T> : <T>Copiar</T>}
              </button>
            </span>
          </Renglon>
        ))}
      </dl>
      <p className="m-0 mt-2 text-[12.5px] text-[#6B6A63]"><T>El pago llega directo a</T> {taller}.</p>
    </div>
  )
}

function Renglon({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[12.5px] text-[#6B6A63]"><T>{k}</T></dt>
      <dd className="m-0">{children}</dd>
    </div>
  )
}
