"use client"

// Los botones de un aviso de cobro: crear la cuenta o entrar, y comprar créditos.
// Siempre regresan al diseño que se estaba haciendo (lib/muebles/regreso.ts): son los dos pasos
// donde se cobra, y antes dejaban al carpintero en «Mi cuenta», lejos de su mueble.
import Link from "next/link"

import { T } from "@/components/hetna/i18n/Idioma"
import { ligaCuenta, recordarRegreso, rutaAqui } from "@/lib/muebles/regreso"

type Props = {
  locale: string
  /** hay que entrar a la cuenta */
  login?: boolean
  /** hacen falta créditos */
  creditos?: boolean
}

const BOTON = "inline-flex min-h-[36px] items-center rounded-[8px] px-3 text-[12.5px] font-bold no-underline max-lg:min-h-[44px]"

export function LigasCuenta({ locale, login, creditos }: Props) {
  if (!login && !creditos) return null
  // estos avisos salen después de un toque: ya se está en el navegador y hay «aquí» a dónde volver
  const ruta = typeof window === "undefined" ? "" : rutaAqui()
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-2" data-testid="ligas-cuenta">
      {login && (
        <>
          <Link href={ligaCuenta(locale, "register", ruta)} className={`${BOTON} bg-[#FF6A1A] text-black hover:bg-[#FF8A3D]`} data-testid="liga-crear-cuenta">
            <T>Crear cuenta gratis</T>
          </Link>
          <Link href={ligaCuenta(locale, "login", ruta)} className={`${BOTON} border border-[#2A3546] text-[#C9D2E0] hover:text-white`} data-testid="liga-entrar">
            <T>Ya tengo cuenta</T>
          </Link>
        </>
      )}
      {creditos && (
        <Link href={`/${locale}/user/creditos`} onClick={() => recordarRegreso(ruta)} className={`${BOTON} bg-[#FF6A1A] text-black hover:bg-[#FF8A3D]`} data-testid="liga-creditos">
          <T>Comprar créditos</T>
        </Link>
      )}
    </span>
  )
}
