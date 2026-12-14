"use client"

// Botones «Continuar con Google / Facebook / LinkedIn» en Entrar y Crear cuenta.
// Sólo salen las redes que el servidor tiene configuradas (/api/auth/social).
// Son ligas normales a /api/auth/social/<red>: el viaje a la red no pasa por un formulario.
import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"

import { NOMBRE_RED, type RedSocial, esRedSocial } from "@/lib/auth/social"

const ICONO: Record<RedSocial, React.ReactNode> = {
  google: (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  ),
  facebook: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
    </svg>
  ),
  linkedin: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path fill="#0A66C2" d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.3V9h3.4v1.6c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2zM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2zM7.1 20.5H3.5V9h3.6v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0z" />
    </svg>
  ),
}

export function BotonesSociales({ destino }: { destino: string }) {
  const [redes, setRedes] = useState<RedSocial[]>([])
  const aviso = useSearchParams().get("social")
  const en = String((useParams() as { locale?: string })?.locale || "").toLowerCase().startsWith("us")

  useEffect(() => {
    let vivo = true
    fetch("/api/auth/social")
      .then((r) => r.json())
      .then((d: { redes?: string[] }) => vivo && setRedes((d.redes || []).filter(esRedSocial)))
      .catch(() => undefined)
    return () => {
      vivo = false
    }
  }, [])

  if (!redes.length && !aviso) return null
  return (
    <div className="mb-5">
      {aviso && (
        <p role="alert" className="mb-3 rounded-[10px] border border-[#E7C9B8] bg-[#FBF1EA] px-3 py-2 text-[13.5px] text-[#7A3A12]">
          {aviso.slice(0, 300)}
        </p>
      )}
      {redes.length > 0 && (
        <>
          <div className="flex flex-col gap-2">
            {redes.map((red) => (
              <a
                key={red}
                href={`/api/auth/social/${red}?volver=${encodeURIComponent(destino)}`}
                className={
                  red === "google"
                    ? "flex h-12 items-center justify-center gap-3 rounded-[10px] border-2 border-[#1B1B18] bg-white text-[15.5px] font-bold text-[#1B1B18] hover:bg-[#F3F2EE]"
                    : "flex h-11 items-center justify-center gap-3 rounded-[10px] border border-[#D9D6CE] bg-white text-[14.5px] font-semibold text-[#1B1B18] hover:bg-[#F3F2EE]"
                }
              >
                {ICONO[red]}
                {en ? "Continue with" : "Continuar con"} {NOMBRE_RED[red]}
              </a>
            ))}
          </div>
          {redes.includes("google") && (
            <p className="mt-2 text-center text-[12.5px] text-[#7A776E]">
              {en ? "The fastest way: no password and no code." : "Lo más rápido: sin contraseña y sin código."}
            </p>
          )}
          <div className="my-4 flex items-center gap-3 text-[12.5px] text-[#7A776E]">
            <span className="h-px flex-1 bg-[#FFFFFF]" />{en ? "or with your email" : "o con tu correo"}<span className="h-px flex-1 bg-[#FFFFFF]" />
          </div>
        </>
      )}
    </div>
  )
}
