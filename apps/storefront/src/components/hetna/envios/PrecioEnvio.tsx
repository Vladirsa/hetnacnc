import { TS } from "@/i18n/TS"
import { convertToLocale } from "@/lib/helpers/money"

// Precio del envío en la ficha, antes del carrito (pedido de Vlado, 30 nov 2026:
// «precios sin sorpresas»; los cargos inesperados son de lo que más hace
// abandonar una compra). Es la opción estándar del taller que vende, la misma
// que se cobra al pagar. Si el taller calcula el envío por destino, se dice así.
export const PrecioEnvio = ({ precio, gratisDesde, currency_code = "mxn", fueraDeMexico = false }: { precio: number | null; gratisDesde?: number | null; currency_code?: string; fueraDeMexico?: boolean }) => {
  const dinero = (n: number) => convertToLocale({ amount: n, currency_code, maximumFractionDigits: 0 }) + (currency_code.toLowerCase() === "mxn" && fueraDeMexico ? " MXN" : "")
  if (fueraDeMexico) {
    return (
      <p className="m-0 flex items-start gap-1.5 rounded-[10px] bg-[#FFF6EC] px-3 py-2 text-[13px] leading-snug text-[#40403A]" data-testid="envio-fuera-mexico">
        <span aria-hidden>📦</span>
        <span>
          <TS>El envío a Estados Unidos se cotiza aparte; no se puede pagar en línea todavía.</TS>
          {typeof precio === "number" && precio > 0 && <> <TS>Dentro de México:</TS> {dinero(precio)}.</>}
        </span>
      </p>
    )
  }
  return (
    <p className="m-0 flex items-start gap-1.5 text-[13px] leading-snug text-[#40403A]">
      <span aria-hidden>📦</span>
      {typeof precio === "number" ? (
        precio === 0 ? (
          <span><TS>Envío gratis a todo México.</TS></span>
        ) : (
          <span>
            <TS>Envío a todo México:</TS> <b className="text-[#142033]">{dinero(precio)}</b>
            {typeof gratisDesde === "number" && gratisDesde > 0 && <> · <TS>gratis desde</TS> {dinero(gratisDesde)}</>}
            <TS>. Lo eliges en el pago, con tu dirección, antes de pagar.</TS>
          </span>
        )
      ) : (
        <span><TS>El envío se calcula con tu código postal y lo ves en el carrito antes de pagar.</TS></span>
      )}
    </p>
  )
}

// Pago a meses (pedido de Vlado, 30 nov 2026): Mercado Pago deja pagar hasta en
// 12 meses con tarjeta de crédito; el costo de financiamiento lo paga el
// comprador, por eso NO se anuncia «sin intereses». Sólo en compras de $1,000 o más.
export const PagoAMeses = ({ precio }: { precio: number | null | undefined }) => {
  if (!(typeof precio === "number" && precio >= 1000)) return null
  return (
    <p className="m-0 flex items-start gap-1.5 text-[13px] leading-snug text-[#40403A]">
      <span aria-hidden>💳</span>
      <span><TS>Paga a meses con tarjeta de crédito en Mercado Pago (con el costo de financiamiento que te muestre al pagar).</TS></span>
    </p>
  )
}
