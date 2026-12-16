"use client"

import { useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"

// Antes y después de "Imagen a 3D": la foto real y la vista del modelo que
// generó la IA (muestras de las cuentas de la casa, nunca de un cliente).
// Se arrastra la línea para comparar; en teclado, con las flechas.
export function ComparadorFoto3D({ foto, modelo, titulo }: { foto: string; modelo: string; titulo: string }) {
  const [pos, setPos] = useState(50)
  return (
    <div
      className="relative aspect-square w-full select-none overflow-hidden rounded-[24px] shadow-[0_30px_60px_-30px_rgba(20,32,51,0.45)]"
      data-testid="comparador-3d"
    >
      <div className="absolute inset-0 bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foto} alt={`Foto original: ${titulo}`} className="h-full w-full object-contain" draggable={false} />
      </div>
      <div
        className="absolute inset-0"
        style={{
          clipPath: `inset(0 0 0 ${pos}%)`,
          background:
            "linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px) 0 0/32px 32px, linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px) 0 0/32px 32px, radial-gradient(120% 90% at 70% 20%, #2A3A55 0%, #142033 70%)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={modelo} alt={`Modelo 3D generado: ${titulo}`} className="h-full w-full object-contain" draggable={false} />
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white" style={{ left: `${pos}%` }} />
      <div
        className="pointer-events-none absolute top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[18px] font-extrabold text-[#142033] shadow-[0_6px_18px_rgba(0,0,0,0.25)]"
        style={{ left: `${pos}%` }}
        aria-hidden="true"
      >
        ⇆
      </div>
      <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-extrabold tracking-[0.08em] text-[#142033]"><T>TU FOTO</T></span>
      <span className="absolute right-4 top-4 rounded-full bg-[#E8792B] px-3 py-1.5 text-[12px] font-extrabold tracking-[0.08em] text-white"><T>MODELO 3D</T></span>
      <span className="absolute bottom-4 left-4 rounded-full bg-black/45 px-3 py-1 text-[12px] font-semibold text-white"><T>Ejemplo real</T> · {titulo}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Comparar la foto con el modelo 3D"
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  )
}
