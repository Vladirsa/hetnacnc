// Fase 20: fotos de la galería del taller junto a cada propuesta
import { galeriaTaller } from "../ficha-taller"

it("toma hasta 4 ligas http/https y descarta lo demás", () => {
  expect(galeriaTaller(["https://a.com/1.jpg", "javascript:alert(1)", " http://b.com/2.png ", "", null, "https://c.com/3.webp", "https://d.com/4.jpg", "https://e.com/5.jpg"])).toEqual([
    "https://a.com/1.jpg", "http://b.com/2.png", "https://c.com/3.webp", "https://d.com/4.jpg",
  ])
  expect(galeriaTaller('https://x.com/"onerror=1')).toEqual([])
  expect(galeriaTaller(["https://x.com/a b.jpg"])).toEqual([])
})
