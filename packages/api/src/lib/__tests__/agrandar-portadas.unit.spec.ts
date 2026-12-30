jest.mock("../backblaze", () => ({ uploadFile: jest.fn(), getSignedDownloadUrl: jest.fn() }))
jest.mock("../fabrica/index", () => ({ subir: jest.fn() }))
jest.mock("@medusajs/medusa/core-flows", () => ({ updateProductsWorkflow: jest.fn() }))
import sharp from "sharp"

import { agrandarPortada } from "../agrandar-portadas"

const foto = (alto: number, y = 300) =>
  sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#ffffff" } })
    .composite([{ input: { create: { width: 300, height: alto, channels: 3, background: "#5a3216" } }, left: 200, top: y }])
    .jpeg()
    .toBuffer()

it("una pieza chica queda al 93 % y centrada", async () => {
  const r = (await agrandarPortada(await foto(600)))!
  const { data, info } = await sharp(r).greyscale().raw().toBuffer({ resolveWithObject: true })
  expect([info.width, info.height]).toEqual([1200, 1200])
  const filas = Array.from({ length: 1200 }, (_, y) => data[y * info.width + 600] < 140)
  const alto = filas.lastIndexOf(true) - filas.indexOf(true)
  expect(alto).toBeGreaterThan(1080)
  expect(alto).toBeLessThan(1150)
  expect(Math.abs(filas.indexOf(true) - (1199 - filas.lastIndexOf(true)))).toBeLessThan(12)
})
it("no toca una foto que ya está grande ni una vacía", async () => {
  expect(await agrandarPortada(await foto(1100, 50))).toBeNull()
  expect(await agrandarPortada(await sharp({ create: { width: 1200, height: 1200, channels: 3, background: "#fff" } }).jpeg().toBuffer())).toBeNull()
})
