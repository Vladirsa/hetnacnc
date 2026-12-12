import { isEmpty } from "./isEmpty"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits,
  maximumFractionDigits,
  // La tienda es de México y los precios se publican en pesos: con "en-US"
  // Intl escribe "MX$1,234.00" y con "es-MX" escribe "$1,234.00", que es como
  // se ve un precio aquí.
  locale = "es-MX",
}: ConvertToLocaleParams) => {
  return currency_code && !isEmpty(currency_code)
    ? // Ronda 17: es-MX escribe dólares como "USD 4.99" y varios textos ya
      // agregan "USD" al final ("USD 4.99USD"); en-US da "$4.99".
      new Intl.NumberFormat(currency_code.toLowerCase() === "mxn" ? locale : "en-US", {
        style: "currency",
        currency: currency_code,
        minimumFractionDigits,
        maximumFractionDigits,
      }).format(amount)
    : amount.toString()
}
