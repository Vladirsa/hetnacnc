// A dónde le transfiere HETNA a un taller: la cuenta que guardó en su panel
// (datos de pago del vendedor). Para los correos internos de "Transferir al
// taller", que antes traían el monto pero no la cuenta.
import { clabeValida } from "./archivo-pagos"
import { esc } from "./licitacion"

type Cuenta = { holder_name?: string | null; bank_name?: string | null; account_number?: string | null; iban?: string | null }

/** El renglón del correo. Pura. */
export function textoCuentaTaller(c: Cuenta | null | undefined): string {
  const numero = String(c?.account_number || c?.iban || "").trim()
  if (!numero) return "Cuenta del taller: no la ha guardado en su panel. Pídesela antes de transferir."
  const clabe = clabeValida(numero)
  return (
    `${clabe ? "CLABE" : "Cuenta"} del taller: <strong>${esc(numero)}</strong>` +
    (c?.bank_name ? ` · ${esc(c.bank_name)}` : "") +
    (c?.holder_name ? ` · Titular: ${esc(c.holder_name)}` : " · Falta el nombre del titular") +
    (clabe ? "" : ". No es una CLABE válida de 18 dígitos: confírmala con el taller.")
  )
}

/** Si no se puede leer, el correo sale igual y lo dice. */
export async function cuentaParaTransferir(knex: any, sellerId: string | null | undefined): Promise<string> {
  try {
    if (!sellerId) return textoCuentaTaller(null)
    const c = await knex("payment_details").where({ seller_id: sellerId }).whereNull("deleted_at").orderBy("updated_at", "desc").first("holder_name", "bank_name", "account_number", "iban")
    return textoCuentaTaller(c)
  } catch {
    return "Cuenta del taller: no se pudo leer. Búscala en Pagos a talleres."
  }
}
