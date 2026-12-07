import { TS } from "@/i18n/TS"

// Puerta de las herramientas 2D y 3D: se usan con cuenta (gratis). Quien no ha
// entrado ve qué es la herramienta y la invitación a crear su cuenta; al
// entrar regresa a la misma herramienta (volver=…). La página conserva su
// título, metadatos, JSON-LD y el texto de abajo, así que Google la sigue
// leyendo igual.
//
// Se entra por /login y no por /user: /user manda a /login sin el volver.
export function PuertaCuenta({
  locale,
  ruta,
  nombre,
  descripcion,
  costo,
}: {
  locale: string
  /** ruta sin el país, p. ej. /disenar/letras-3d */
  ruta: string
  nombre: string
  descripcion?: string
  /** Ronda 5: herramientas con créditos dicen cuánto cuestan antes de pedir cuenta. */
  costo?: string
}) {
  const volver = encodeURIComponent(`/${locale}${ruta}`)
  return (
    <div className="flex flex-1 items-center bg-[#0D1015] px-4 py-10 text-white lg:px-10" data-testid="puerta-cuenta">
      <div className="mx-auto grid w-full max-w-[1100px] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <span className="inline-block rounded-full bg-[#F07A1A]/15 px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[#F59A4A]">
            {costo ? <TS>Herramienta con créditos</TS> : <TS>Herramienta gratis con tu cuenta</TS>}
          </span>
          <h1 className="m-0 mt-3 text-[30px] font-bold leading-tight lg:text-[40px]"><TS>{nombre}</TS></h1>
          {costo && (
            <p className="m-0 mt-3 inline-block rounded-[10px] border border-[#F07A1A]/40 bg-[#F07A1A]/10 px-3 py-2 text-[15px] font-semibold text-[#F59A4A]" data-testid="costo-creditos">
              <TS>{costo}</TS> · <TS>1 crédito = $5 MXN</TS>
            </p>
          )}
          {descripcion && (
            <p className="m-0 mt-3 max-w-[640px] text-[16px] leading-relaxed text-white/65"><TS>{descripcion}</TS></p>
          )}
        </div>
        <div className="rounded-[16px] border border-white/10 bg-[#12161D] p-5">
          <p className="m-0 text-[18px] font-bold">
            <TS>Crea tu cuenta gratis para usar</TS> <TS>{nombre}</TS>
          </p>
          <p className="m-0 mt-1.5 text-[14px] leading-relaxed text-white/60">
            {costo ? <><TS>La cuenta es gratis y guardas tus diseños.</TS>{" "}<a href={`/${locale}/creditos`} className="font-semibold text-[#F59A4A] underline underline-offset-2" data-testid="enlace-creditos"><TS>Los créditos se compran en paquetes desde $25 MXN.</TS></a></> : <TS>Es gratis, guardas tus diseños y descargas en DXF, STL y SVG.</TS>}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <a
              href={`/${locale}/register?volver=${volver}`}
              className="inline-flex justify-center rounded-[10px] bg-gradient-to-r from-[#F07A1A] to-[#E0480F] px-5 py-3 text-[15px] font-semibold text-white hover:brightness-110"
            >
              <TS>Crear cuenta gratis</TS>
            </a>
            <a
              href={`/${locale}/login?volver=${volver}`}
              className="inline-flex justify-center rounded-[10px] border border-white/20 px-5 py-3 text-[15px] font-semibold hover:bg-white hover:text-[#0D1015]"
            >
              <TS>Ya tengo cuenta</TS>
            </a>
          </div>
          {/* Ronda 3 (dic 2026): quien busca un letrero o una pieza no siempre
              quiere diseñarla; sin cuenta puede pedir que se la fabriquen. */}
          <p className="m-0 mt-4 border-t border-white/10 pt-3 text-[14px] text-white/65">
            <TS>¿Prefieres que un taller te lo haga?</TS>{" "}
            <a href={`/${locale}/cotizar`} className="font-semibold text-[#F59A4A] underline underline-offset-2">
              <TS>Que me lo fabriquen: cotiza sin cuenta</TS>
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
