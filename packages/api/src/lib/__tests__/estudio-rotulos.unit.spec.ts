import { conRotulos, REGLAS_ROTULO } from "../fabrica/estudio"

describe("rótulos del guion", () => {
  // Respuesta enlatada del guionista: nunca se llama a la IA en las pruebas
  const guion = {
    escenas: [
      { narracion: "¿Tu láser quema la orilla?", toma: "láser cortando", personajes: [], rotulo: "Mira esto" },
      { narracion: "El aire de asistencia está bajo", toma: "boquilla", personajes: [], rotulo: "La causa." },
      { narracion: "Súbelo y baja la potencia", toma: "panel", personajes: [], rotulo: "La solución 🔧" },
      { narracion: "La orilla sale limpia", toma: "pieza", personajes: [], rotulo: "Ahorra 50%" },
      { narracion: "Cotiza en hetnacnc.com", toma: "logo", personajes: [], rotulo: "Cotiza gratis" },
    ],
  }

  it("deja sólo los rótulos válidos y quita el campo donde no hay", () => {
    const e = conRotulos(guion.escenas)
    expect(e.map((x: any) => x.rotulo)).toEqual([undefined, "La causa", "La solución", undefined, undefined])
    expect("rotulo" in e[0]).toBe(false)
    expect(e[1].narracion).toBe("El aire de asistencia está bajo")
  })

  it("un guion sin el campo queda igual", () => {
    const viejo: any[] = guion.escenas.map(({ rotulo, ...x }) => x)
    expect(conRotulos(viejo)).toEqual(viejo)
  })

  it("las reglas del guionista piden pocos rótulos y sin cifras", () => {
    expect(REGLAS_ROTULO).toContain("Máximo 3 rótulos por video")
    expect(REGLAS_ROTULO).toContain("Nunca en la escena 1")
  })
})
