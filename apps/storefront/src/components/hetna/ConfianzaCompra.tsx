import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { EMPRESA } from "@/lib/hetna/empresa"

import { LogosPago } from "./LogosPago"

// Las razones para pagar tranquilo, en el carrito y en la pasarela.
//
// Va en UNA tarjeta compacta y no en tres. El motivo no es de gusto: la columna
// derecha está pegada al scroll, y un bloque pegajoso más alto que la pantalla
// nunca se ve pegado -- se queda quieto hasta que ya lo pasaste. Con tres
// tarjetas la columna medía más de 900 px y por eso el resumen "no se movía".
//
// Cada punto dice algo que HETNA de verdad hace hoy y que está publicado en una
// página del sitio: si no se puede enlazar, no va aquí. Prometer en el carrito
// lo que no se cumple en la entrega es la forma más cara de ganar una venta.
const PUNTOS = [
  {
    // Mismos plazos que /devoluciones: 48 h para reportar daño y N días para devolver sin uso (ronda 15, Marisol)
    texto: `Si llegó dañado, repórtalo en 48 horas y el regreso no te cuesta. Productos sin uso: ${EMPRESA.diasDevolucion} días para devolver.`,
    href: "/devoluciones",
  },
  {
    texto: "Pagas dentro de HETNA. Tu tarjeta no pasa por el taller.",
    href: "/formas-de-pago",
  },
  {
    texto: "Tu dirección se comparte sólo con el taller que te envía.",
    href: "/aviso-de-privacidad",
  },
]

// Compra sólo digital (tarea 4): no hay envío ni dirección que proteger
const PUNTOS_DIGITAL = [
  {
    texto: "Si el archivo está dañado o no corresponde, te lo cambiamos o te devolvemos tu dinero.",
    href: "/devoluciones",
  },
  {
    texto: "Pagas dentro de HETNA. Tu tarjeta no pasa por el vendedor.",
    href: "/formas-de-pago",
  },
  {
    // Ronda 19 (Sofía): también se usa con servicios en línea, que no se descargan
    texto: "Sin paquetería: lo recibes en línea (los archivos en Mis descargas; los servicios, en el plazo que te confirma el vendedor).",
    href: "/preguntas-frecuentes",
  },
]

export const ConfianzaCompra = ({ conPaypal = false, soloDigital = false }: { conPaypal?: boolean; soloDigital?: boolean }) => (
  <div className="rounded-[14px] border border-[#E7E4DC] bg-white p-4">
    <div className="flex items-center gap-2">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#1E7A52"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2l8 3.5v5.9c0 5-3.4 9.3-8 10.6-4.6-1.3-8-5.6-8-10.6V5.5L12 2z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
      <h3 className="text-[14px] font-bold text-[#1B1B18]"><T>Tu compra está protegida</T></h3>
    </div>

    <ul className="mt-2.5 flex flex-col gap-2">
      {(soloDigital ? PUNTOS_DIGITAL : PUNTOS).map((p) => (
        <li key={p.href} className="flex gap-2 text-[13px] leading-relaxed text-[#4A4943]">
          <span className="font-bold text-[#1E7A52]">✓</span>
          <span>
            <T>{p.texto}</T><T>{" "}</T>
            <LocalizedClientLink href={p.href} className="font-semibold text-[#B34D07] underline">
              <T>Ver</T>
            </LocalizedClientLink>
          </span>
        </li>
      ))}
    </ul>

    <div className="mt-3 border-t border-[#EDEAE2] pt-3">
      <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-[#6B6A63]">
        <T>Puedes pagar con</T>
      </p>
      <LogosPago conPaypal={conPaypal} />
    </div>
  </div>
)
