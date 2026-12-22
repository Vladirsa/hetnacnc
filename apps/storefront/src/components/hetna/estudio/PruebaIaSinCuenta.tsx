"use client"

import { useEffect, useState } from "react"

import { AvisoBeta } from "@/components/hetna/comun/InsigniaBeta"
import { T, useT } from "@/components/hetna/i18n/Idioma"

// Ronda 8 (dic 2026, decisión del dueño): las herramientas de IA se prueban
// sin cuenta. Se elige la foto y se ve en pantalla (sólo en el navegador, no
// se sube nada) junto con un ejemplo de lo que entrega la herramienta. La
// cuenta se pide hasta "Procesar", porque ahí sí se llama a la IA y gasta
// créditos. Este componente nunca llama a la IA.
const EJEMPLOS: Record<string, { titulo: string; puntos: string[] }> = {
  "imagen-a-3d": {
    titulo: "Ejemplo: foto de una figura → modelo 3D",
    puntos: [
      "Modelo 3D (GLB y STL) listo para ver, girar e imprimir.",
      "Vista previa 3D en el navegador antes de descargar.",
      "Funciona mejor con un solo objeto, fondo liso y buena luz.",
    ],
  },
  "muebles-desde-imagen": {
    titulo: "Ejemplo: foto de un librero → despiece",
    puntos: [
      "Medidas generales estimadas del mueble (alto, ancho, fondo).",
      "Lista de piezas con medidas y cantidad, para cortar en CNC.",
      "Acomodo en hojas de 122 × 244 cm y archivo de corte.",
    ],
  },
}

export function PruebaIaSinCuenta({
  locale,
  ruta,
  herramienta,
  nombre,
  costo,
  incrustado = false,
}: {
  locale: string
  ruta: string
  herramienta: string
  nombre: string
  costo?: string
  /** Dentro de una página de venta (fondo blanco): sólo la tarjeta para elegir la foto. */
  incrustado?: boolean
}) {
  const tr = useT()
  const [foto, setFoto] = useState<string | null>(null)
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto) }, [foto])
  const volver = encodeURIComponent(`/${locale}${ruta}`)
  const ej = EJEMPLOS[herramienta] || EJEMPLOS["imagen-a-3d"]
  if (incrustado) {
    return (
      <div className="mx-auto w-full max-w-[640px] rounded-[24px] border border-[#ECEAE4] bg-white p-5 shadow-[0_30px_60px_-36px_rgba(20,32,51,0.45)] sm:p-7" data-testid="prueba-ia-sin-cuenta">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-[22px] font-bold text-[#142033]"><T>Prueba con tu foto</T></h2>
          <span className="rounded-full bg-[#EDE6FB] px-3 py-1 text-[12px] font-bold text-[#5B3FA8]">✦ <T>IA · Beta</T></span>
        </div>
        <label className="mt-4 flex min-h-[200px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[18px] border-2 border-dashed border-[#E3B992] bg-[#FFFAF5] p-5 text-center">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt={tr("Tu foto")} className="max-h-[320px] w-full object-contain" />
          ) : (
            <>
              <span className="grid h-16 w-16 place-items-center rounded-[18px] bg-[#B34D07] text-[28px] text-white" aria-hidden="true">📷</span>
              <span className="mt-3 text-[18px] font-bold text-[#142033]"><T>Toca para tomar o elegir una foto</T></span>
              <span className="mt-1 text-[14px] text-[#5C5B55]"><T>Se queda en tu teléfono hasta que decidas procesarla</T></span>
            </>
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            data-testid="foto-ia"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) setFoto(URL.createObjectURL(f))
            }}
          />
        </label>
        <ul className="m-0 mt-3 grid list-none grid-cols-3 gap-2 p-0 text-center text-[12.5px] text-[#44433D]">
          <li className="rounded-[12px] bg-[#F7F8FA] px-2 py-2.5"><T>Un solo objeto</T></li>
          <li className="rounded-[12px] bg-[#F7F8FA] px-2 py-2.5"><T>Fondo liso</T></li>
          <li className="rounded-[12px] bg-[#F7F8FA] px-2 py-2.5"><T>Buena luz</T></li>
        </ul>
        {costo && <p className="m-0 mt-3 rounded-[12px] bg-[#F0F7EC] px-3.5 py-2.5 text-[14px] font-semibold text-[#2F5A23]"><T>{costo}</T></p>}
        <a
          href={`/${locale}/register?volver=${volver}`}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-[12px] bg-[#B34D07] px-5 py-3 text-center text-[16px] font-bold leading-tight text-white hover:bg-[#9A4206]"
          data-testid="procesar-ia"
        >
          <T>Procesar con IA (crear cuenta gratis)</T>
        </a>
        <p className="m-0 mt-2 text-center text-[13.5px] text-[#5C5B55]">
          <T>¿Ya tienes cuenta?</T>{" "}
          <a href={`/${locale}/login?volver=${volver}`} className="font-semibold text-[#B34D07] underline"><T>Entrar</T></a>
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-1 bg-[#0D1015] px-4 py-8 text-white lg:px-10" data-testid="prueba-ia-sin-cuenta">
      <div className="mx-auto grid w-full max-w-[1100px] gap-6 lg:grid-cols-2">
        <div>
          <h1 className="text-[26px] font-bold leading-tight"><T>{nombre}</T></h1>
          <AvisoBeta className="mt-2" />
          <p className="mt-2 text-[15px] text-white/75">
            <T>Pruébala sin cuenta: elige tu foto y mira el ejemplo de lo que obtienes. La cuenta (gratis) se pide sólo al procesar con IA.</T>
          </p>
          {costo && <p className="mt-2 text-[14px] text-[#F59A4A]"><T>{costo}</T></p>}
          <label className="mt-5 flex min-h-[180px] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#2B3648] bg-[#12161D] text-center text-[14px] text-white/70">
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt={tr("Tu foto")} className="max-h-[320px] w-full object-contain" />
            ) : (
              <span className="px-4"><T>Toca para elegir una foto (se queda en tu teléfono, no se sube)</T></span>
            )}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              data-testid="foto-ia"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setFoto(URL.createObjectURL(f))
              }}
            />
          </label>
          <a
            href={`/${locale}/register?volver=${volver}`}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-lg bg-[#F07A1A] px-5 text-[16px] font-bold text-white"
            data-testid="procesar-ia"
          >
            <T>Procesar con IA (crear cuenta gratis)</T>
          </a>
          <p className="mt-2 text-center text-[13px] text-white/60">
            <T>¿Ya tienes cuenta?</T>{" "}
            <a href={`/${locale}/login?volver=${volver}`} className="font-semibold text-[#F59A4A] underline"><T>Entrar</T></a>
          </p>
        </div>
        <div className="rounded-xl border border-[#2B3648] bg-[#12161D] p-5">
          <span className="inline-block rounded-full bg-[#F07A1A]/15 px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[#F59A4A]"><T>Ejemplo de resultado</T></span>
          <h2 className="mt-3 text-[18px] font-bold"><T>{ej.titulo}</T></h2>
          <ul className="mt-3 space-y-2 text-[14.5px] text-white/80">
            {ej.puntos.map((p) => <li key={p}>• <T>{p}</T></li>)}
          </ul>
        </div>
      </div>
    </div>
  )
}
