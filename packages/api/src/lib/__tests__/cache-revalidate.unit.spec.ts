import { diferirGlobales, reiniciarDiferidas } from "../../subscribers/storefront-cache-revalidate"

const MIN = 60 * 1000

describe("revalidación del caché de la tienda", () => {
  let llamadas: string[][]

  beforeEach(() => {
    jest.useFakeTimers()
    reiniciarDiferidas()
    llamadas = []
    ;(global as any).fetch = jest.fn(async (_u: string, o: any) => {
      llamadas.push(JSON.parse(o.body).tags)
      return { ok: true }
    })
  })

  afterEach(() => {
    reiniciarDiferidas()
    jest.useRealTimers()
  })

  it("junta las etiquetas globales y las manda una sola vez por ventana", async () => {
    diferirGlobales(["products"], "http://x", "s")
    diferirGlobales(["products", "offers"], "http://x", "s")
    jest.runOnlyPendingTimers()
    await Promise.resolve()
    expect(llamadas).toEqual([["products", "offers"]])
  })

  it("altas y bajas en bucle tiran el catálogo como mucho una vez por minuto", async () => {
    // 50 altas/bajas de ofertas en 2 minutos y medio
    for (let i = 0; i < 50; i++) {
      diferirGlobales(["products", "offers"], "http://x", "s", Date.now(), MIN)
      jest.advanceTimersByTime(3000)
    }
    jest.advanceTimersByTime(MIN)
    await Promise.resolve()
    // la primera sale al momento y luego una por minuto: 0, 1, 2 y 3 min
    expect(llamadas.length).toBeLessThanOrEqual(4)
    expect(llamadas.length).toBeGreaterThanOrEqual(3)
  })

  it("la primera alta tras un rato sin cambios sale enseguida", async () => {
    diferirGlobales(["products"], "http://x", "s", Date.now(), MIN)
    jest.advanceTimersByTime(0)
    await Promise.resolve()
    expect(llamadas).toEqual([["products"]])
  })

  it("una alta adelanta un envío de edición que esperaba 10 minutos", async () => {
    diferirGlobales(["products"], "http://x", "s", Date.now(), 10 * MIN)
    jest.advanceTimersByTime(0)
    await Promise.resolve()
    expect(llamadas.length).toBe(1)

    // edición: esperaría hasta el minuto 10
    diferirGlobales(["products"], "http://x", "s", Date.now(), 10 * MIN)
    jest.advanceTimersByTime(30 * 1000)
    // alta: no antes del minuto 1
    diferirGlobales(["offers"], "http://x", "s", Date.now(), MIN)
    jest.advanceTimersByTime(30 * 1000)
    await Promise.resolve()
    expect(llamadas).toEqual([["products"], ["products", "offers"]])

    // y no queda un segundo envío colgado del minuto 10
    jest.advanceTimersByTime(10 * MIN)
    await Promise.resolve()
    expect(llamadas.length).toBe(2)
  })
})
