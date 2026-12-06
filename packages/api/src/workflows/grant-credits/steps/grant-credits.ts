import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
  generateEntityId,
} from "@medusajs/framework/utils"

import { CREDIT_MODULE } from "../../../modules/credit"
import CreditModuleService from "../../../modules/credit/service"

export type GrantCreditsStepInput = {
  customer_id: string
  amount: number
  type: "compra" | "reembolso" | "ajuste"
  reference_id?: string | null
  description?: string | null
}

// Suma atómica al saldo: un solo INSERT ... ON CONFLICT DO UPDATE con
// balance = balance + amount. Antes se leía el saldo y luego se escribía
// saldo + amount: dos abonos al mismo tiempo (p. ej. el pedido pagado y el
// reembolso de un escaneo) leían el mismo saldo y uno de los dos se perdía.
export async function sumarAlSaldo(knex: any, customerId: string, amount: number) {
  const filas = await knex.raw(
    `INSERT INTO credit_balance (id, customer_id, balance, created_at, updated_at)
     VALUES (?, ?, ?, now(), now())
     ON CONFLICT (customer_id) WHERE deleted_at IS NULL
     DO UPDATE SET balance = credit_balance.balance + EXCLUDED.balance, updated_at = now()
     RETURNING balance`,
    [generateEntityId(undefined, "credbal"), customerId, amount]
  )
  return Number(filas?.rows?.[0]?.balance ?? 0)
}

export const grantCreditsStep = createStep(
  "grant-credits-step",
  async (input: GrantCreditsStepInput, { container }) => {
    if (!input.customer_id || !Number.isFinite(input.amount) || input.amount === 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cantidad de créditos inválida")
    }

    const creditModuleService = container.resolve<CreditModuleService>(CREDIT_MODULE)
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

    await sumarAlSaldo(knex, input.customer_id, input.amount)

    // Si el renglón del ledger no se puede guardar, se deshace el abono para
    // que el saldo siga siendo la suma exacta del historial.
    let entry: { id: string }
    try {
      ;[entry] = await creditModuleService.createCreditLedgerEntries([
        {
          customer_id: input.customer_id,
          amount: input.amount,
          type: input.type,
          reference_id: input.reference_id ?? null,
          description: input.description ?? null,
        },
      ])
    } catch (e) {
      await sumarAlSaldo(knex, input.customer_id, -input.amount)
      throw e
    }

    return new StepResponse(
      { entry_id: entry.id, customer_id: input.customer_id, amount: input.amount },
      entry.id
    )
  },
  async (entryId: string | undefined, { container }) => {
    if (!entryId) return

    const creditModuleService = container.resolve<CreditModuleService>(CREDIT_MODULE)
    const entry = await creditModuleService.retrieveCreditLedgerEntry(entryId)
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

    await sumarAlSaldo(knex, entry.customer_id, -entry.amount)
    await creditModuleService.deleteCreditLedgerEntries(entryId)
  }
)
