import { TS } from "@/i18n/TS"
import { EMPRESA } from "@/lib/hetna/empresa"
import type { TipoFicha } from "@/lib/hetna/tipo-ficha"

// Tres razones para comprar tranquilo, justo debajo del precio y las opciones.
// Solo se dice lo que ya es cierto en la plataforma (pago, envío y devoluciones publicados).
// Cada tipo de producto dice lo suyo (auditoría de mejoras, tarea 2): un
// archivo o un servicio no tienen envío.
export default function ConfianzaProducto({ tipo = "fisico", gratis = false, creditos = false }: { tipo?: TipoFicha; gratis?: boolean; creditos?: boolean }) {
  const pago = ["Pago protegido", "Pagas dentro de HETNA con Mercado Pago."]
  const items =
    creditos
      ? [pago, ["Se acreditan al pagar", "Los créditos se suman a tu cuenta y los ves en Mi cuenta › Mis créditos."], ["Sin archivo que descargar", "No es una descarga: usas los créditos en las herramientas de HETNA."]]
      : tipo === "digital" && gratis
      ? [["Gratis con tu cuenta", "No pagas nada: entras con tu cuenta gratis de HETNA."], ["Descarga inmediata", "El archivo queda en Mi cuenta › Mis descargas."]]
      : tipo === "digital"
      ? [pago, ["Descarga inmediata", "El archivo queda en Mi cuenta › Mis descargas."], ["Archivo garantizado", "Si el archivo no abre o no es el que compraste, te lo cambiamos o te devolvemos tu dinero."]]
      : tipo === "servicio"
        ? [pago, ["Entrega en línea", "Recibes tus archivos en tu cuenta; nada va por paquetería."], ["Dudas antes de pagar", "Pregúntale al taller por el chat de HETNA."]]
        : [
            pago,
            ["Envíos HETNA", "Ves el costo y los días de entrega antes de pagar."],
            ["Devoluciones", `${EMPRESA.diasDevolucion} días naturales en productos físicos sin uso.`],
          ]
  return (
    <ul className="my-4 grid gap-2 rounded-lg bg-[#F7F5EF] p-4 text-sm sm:grid-cols-1" data-testid="product-trust">
      {items.map(([t, d]) => (
        <li key={t} className="flex gap-2">
          <span className="font-bold text-[#C2560A]">✓</span>
          <span>
            <strong className="text-[#142033]"><TS>{t}</TS>.</strong> <span className="text-[#40403A]"><TS>{d}</TS></span>
          </span>
        </li>
      ))}
    </ul>
  )
}
