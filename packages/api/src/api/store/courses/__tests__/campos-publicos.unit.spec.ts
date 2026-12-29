// La tienda pública nunca debe entregar el video de las lecciones: se prueba
// el filtro de campos real de Medusa con la configuración de las rutas.
import path from "path"

import { storeCourseQueryConfig } from "../query-config"

const { prepareListQuery } = require(
  path.join(path.dirname(require.resolve("@medusajs/framework/http")), "utils/get-query-config.js")
)

const INTENTOS = [
  "+sections.lessons.video_asset_id,+sections.lessons.video_provider",
  "sections.lessons.video_asset_id",
  "*sections.lessons",
  "+*sections.lessons",
  "sections.lessons.*",
  "*sections",
  "*sections.lessons.section.course.sections.lessons",
  "*product.course.sections.lessons",
  "+product.course.sections.lessons.video_asset_id",
]

const pedir = async (config: any, fields: string) =>
  (await prepareListQuery({ fields }, config)).remoteQueryConfig.fields as string[]

describe("campos públicos de los cursos", () => {
  it.each(INTENTOS)("no entrega videos al pedir %s", async (fields) => {
    for (const config of [storeCourseQueryConfig.list, storeCourseQueryConfig.retrieve]) {
      const campos = await pedir(config, fields)
      expect(campos.filter((c) => /video|\*|product\.course|section\.course/.test(c))).toEqual([])
    }
  })

  it("la tienda sigue recibiendo lo que ya pedía", async () => {
    const detalle = storeCourseQueryConfig.retrieve.defaults
    const campos = await pedir(storeCourseQueryConfig.retrieve, detalle.join(","))
    expect([...campos].sort()).toEqual([...detalle].sort())
  })
})
