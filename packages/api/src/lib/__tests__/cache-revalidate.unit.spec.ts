import { diferirGlobales } from "../../subscribers/storefront-cache-revalidate"

describe("revalidación del caché de la tienda", () => {
  it("junta las etiquetas globales y las manda una sola vez por ventana", async () => {
    jest.useFakeTimers()
    const llamadas: string[][] = []
    ;(global as any).fetch = jest.fn(async (_u: string, o: any) => { llamadas.push(JSON.parse(o.body).tags); return { ok: true } })
    diferirGlobales(["products"], "http://x", "s")
    diferirGlobales(["products", "offers"], "http://x", "s")
    jest.runOnlyPendingTimers()
    await Promise.resolve()
    expect(llamadas).toEqual([["products", "offers"]])
    jest.useRealTimers()
  })
})
