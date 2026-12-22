"use client"

// «Diseña con IA» (Un mueble): se describe el mueble con palabras y se arma. Salió de
// EstudioMuebles.tsx para que ese archivo no crezca más.
import Link from "next/link"

import { T, useT } from "@/components/hetna/i18n/Idioma"

import { Titulo } from "./PiezasUi"

type Props = {
  pedido: string
  alEscribir: (texto: string) => void
  pensando: boolean
  respuesta: { texto: string; error?: boolean; login?: boolean } | null
  crear: () => void
  locale: string
}

export function PedirConIA({ pedido, alEscribir, pensando, respuesta, crear, locale }: Props) {
  const t = useT()
  return (
    <section>
      <Titulo>Diseña con IA</Titulo>
      {/* celular: el botón va al lado, para que el catálogo se vea sin bajar */}
      <div className="flex gap-1.5 lg:block">
      <textarea
        value={pedido}
        onChange={(e) => alEscribir(e.target.value.slice(0, 600))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            crear()
          }
        }}
        rows={2}
        placeholder={t("Ej.: ropero de 1.20 m de ancho con 2 puertas, estilo colonial")}
        aria-label={t("Describe tu mueble")}
        className="w-full min-w-0 flex-1 resize-none rounded-[10px] border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[16px] leading-snug text-white outline-none placeholder:text-[13px] placeholder:text-white/35 lg:min-h-[64px] lg:text-[12.5px] lg:placeholder:text-[12.5px] focus:border-[#F07A1A]"
      />
      <button type="button" onClick={crear} disabled={pensando || pedido.trim().length < 3} className="w-[84px] shrink-0 rounded-[8px] bg-white/[0.08] px-2 py-2 text-[13px] font-semibold lg:mt-1.5 lg:w-full lg:px-3 text-white transition hover:bg-[#F07A1A] hover:text-[#0B0E13] disabled:opacity-40">
        {pensando ? t("Diseñando…") : t("Crear mueble")}
      </button>
      </div>
      {respuesta && (
        <p role="status" className={`m-0 mt-1.5 text-[11.5px] leading-snug ${respuesta.error ? "text-[#F6B8AE]" : "text-[#9FE0B5]"}`}>
          <T>{respuesta.texto}</T>{" "}
          {respuesta.login && (
            <Link href={`/${locale}/login`} className="underline">
              <T>Iniciar sesión</T>
            </Link>
          )}
        </p>
      )}
    </section>
  )
}
