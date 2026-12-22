"use client"

// Lista de corte de «Un mueble» (Despiece): las piezas agrupadas por medida, con su número
// grabado, y los herrajes por comprar. Tocar un renglón elige la pieza (se resalta en el 3D).
// Salió de EstudioMuebles.tsx para que ese archivo no crezca más.
import { T } from "@/components/hetna/i18n/Idioma"
import type { listaCorte } from "@/lib/generador/planosTaller"

import { Titulo } from "./PiezasUi"

type Props = {
  filas: ReturnType<typeof listaCorte>
  /** pieza elegida (índice de mueble.piezas) */
  sel: number | null
  setSel: (indice: number) => void
  /** número grabado de una pieza (índice → número) */
  numero: (indice: number) => number
  herrajes: { nombre: string; cantidad: number }[]
  /** aclaración cuando el fondo total no es el que se eligió (puertas y frentes suman) */
  notaFondo: string | null
  /** medida a la que se corta una pieza cuando el taller descuenta el canto (null: igual que la final) */
  corte: ((indice: number) => { largo: number; ancho: number }) | null
  gruesoCanto: number
}

export function ListaCorte({ filas, sel, setSel, numero, herrajes, notaFondo, corte, gruesoCanto }: Props) {
  return (
    <>
      <Titulo>Lista de corte</Titulo>
      <table className="w-full min-w-[620px] border-collapse text-[13px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-white/55">
            {["#", "Pieza", "Largo", "Ancho", "Grosor", "Cant.", "Material", "Canto", "Barrenos"].map((h) => (
              <th key={h} className="border-b border-white/10 px-2 py-2 font-semibold">
                <T>{h}</T>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => {
            const elegida = sel !== null && f.nums.includes(sel + 1)
            const mc = corte?.(f.nums[0] - 1)
            const nums = f.nums.map((n) => numero(n - 1)).sort((a, b) => a - b)
            return (
              <tr key={i} onClick={() => setSel(f.nums[0] - 1)} className={`cursor-pointer border-b border-white/[0.06] transition hover:bg-white/[0.04] ${elegida ? "bg-[#F07A1A]/[0.08]" : ""}`}>
                <td className="whitespace-nowrap px-2 py-2 font-mono text-[11.5px] text-white/40" title={nums.join(" ")}>
                  {nums.slice(0, 3).join(" ")}
                  {nums.length > 3 ? " …" : ""}
                </td>
                <td className="px-2 py-2 text-white/90" title={f.nombres.join(", ")}>
                  <T>{f.nombres[0]}</T>
                  {f.nombres.length > 1 && <span className="text-white/45"> +{f.nombres.length - 1}</span>}
                </td>
                <td className="px-2 py-2 font-mono text-white">{f.largo}{mc && mc.largo !== f.largo && <span className="block text-[11px] text-[#F7A45C]">{mc.largo}</span>}</td>
                <td className="px-2 py-2 font-mono text-white">{f.ancho}{mc && mc.ancho !== f.ancho && <span className="block text-[11px] text-[#F7A45C]">{mc.ancho}</span>}</td>
                <td className="px-2 py-2 font-mono text-white/70">{f.grosor}</td>
                <td className="px-2 py-2 font-mono text-[#F7A45C]">×{f.nums.length}</td>
                <td className="whitespace-nowrap px-2 py-2 text-white/70"><T>{f.material}</T></td>
                <td className="px-2 py-2 font-mono text-white/70">{f.canto}</td>
                <td className="px-2 py-2 font-mono text-white/70">{f.barrenos || "—"}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-3 text-[12px] text-white/40">
        <T>Canto: L = orillas largas, C = orillas cortas. Medidas en mm. «+2» junto al nombre: hay otras piezas iguales (pasa el cursor para verlas).</T>
      </p>
      {corte && (
        <p className="mt-1.5 text-[12px] text-[#F7A45C]">
          <T>{`En naranja, la medida de corte: ya se descontaron ${gruesoCanto} mm en cada orilla con canto.`}</T>
        </p>
      )}
      {notaFondo && (
        <p className="mt-1.5 text-[12px] text-white/40">
          <T>{notaFondo}</T>
        </p>
      )}
      {herrajes.length > 0 && (
        <>
          <div className="mt-7" />
          <Titulo>Herrajes y compras</Titulo>
          <ul className="grid gap-x-8 gap-y-1.5 text-[13px] sm:grid-cols-2">
            {herrajes.map((c, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 border-b border-white/[0.06] py-1.5">
                <span className="text-white/80"><T>{c.nombre}</T></span>
                <span className="font-mono text-[#F7A45C]">×{c.cantidad}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
