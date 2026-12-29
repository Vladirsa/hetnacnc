const listFields = [
  "id",
  "title",
  "slug",
  "description",
  "thumbnail_url",
  "level",
  "language",
  "published_at",
  "product.id",
  "product.handle",
  "product.title",
]

const retrieveFields = [
  ...listFields,
  "sections.id",
  "sections.title",
  "sections.position",
  "sections.lessons.id",
  "sections.lessons.title",
  "sections.lessons.description",
  "sections.lessons.position",
  "sections.lessons.duration_seconds",
  "sections.lessons.is_preview",
]

// "allowed" es la lista cerrada de lo que la tienda puede pedir. Sin ella,
// cualquiera podía agregar ?fields=+sections.lessons.video_asset_id y sacar el
// video de las lecciones de un curso de pago. Los videos sólo salen por
// GET /store/courses/:slug/acceso, que revisa la inscripción.
export const storeCourseQueryConfig = {
  list: {
    defaults: listFields,
    allowed: listFields,
    isList: true,
  },
  retrieve: {
    defaults: retrieveFields,
    allowed: retrieveFields,
  },
}
