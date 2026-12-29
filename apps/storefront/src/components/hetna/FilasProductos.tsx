import { TS } from "@/i18n/TS"
import { promediosDeProductos } from "@/lib/resenas/acciones"

import TarjetaProducto, { vendedoresPorProducto } from "./TarjetaProducto"
import { HttpTypes } from "@medusajs/types"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import CarruselFila from "./CarruselFila"
import { ProximamenteFisicos } from "./ProximamenteFisicos"
import { tipoFicha } from "@/lib/hetna/tipo-ficha"
import { licenciaDe } from "@/lib/hetna/licencias"
import { precioMinimo } from "@/lib/helpers/filtrar-listado"
import { listCategories } from "@/lib/data/categories"
import { listCollections } from "@/lib/data/collections"
import { listProducts } from "@/lib/data/products"
import { temporadaActiva } from "@/lib/hetna/ofertas-temporada"
import { categoriasConProductos, ordenarDestacados, pesoTaller, tallerPagoDestacado, type Senales } from "@/lib/hetna/destacados"
import { anunciantesPagados } from "@/lib/publicidad/consultas"
import { origenDe } from "@/lib/hetna/origen"
import { FilaCategorias, type CategoriaConFoto } from "./FilaCategorias"
import { memoConVigencia } from "@/lib/hetna/memo-vigencia"
import { getAuthHeaders } from "@/lib/data/cookies"
import { idiomaServidor } from "@/i18n/servidor"

const LIMITE = 24
// Los campos de siempre del listado (lib/data/products.ts) más sus categorías
const CAMPOS_CON_CATEGORIAS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.options,*attribute_values,*attribute_values.attribute,*categories"

type Filtro = { category_id?: string[]; collection_id?: string }

const traer = async (locale: string, filtro: Filtro, limite = LIMITE) => {
  const { response } = await listProducts({
    countryCode: locale,
    category_id: filtro.category_id,
    collection_id: filtro.collection_id,
    queryParams: { limit: limite, order: "-created_at" },
  })
  return response.products
}

// Inicio con varias filas de productos, como una tienda en línea (pedido del
// dueño, 15 nov 2026: "más carruseles, hay más banners que productos").
// Las filas se arman por TIPO de producto y no sólo por categoría, así se
// llenan aunque los productos todavía no estén en una categoría visible.
//
// Regla (auditoría del 19 nov 2026): en la portada cada producto sale UNA sola
// vez. Las filas van en orden de importancia y cada una sólo enseña lo que no
// salió antes; una fila que se queda con menos de MIN_FILA productos no se
// dibuja. Lo que sobre va al final en "Más productos", para que nada se pierda.
// Así la portada es más corta y no repite lo mismo tres veces.
type Fila = { titulo: string; subtitulo?: string; href?: string; productos: HttpTypes.StoreProduct[]; min?: number; hileras?: 1 | 2; antes?: string; max?: number }
// Una fila necesita al menos 6 productos para llenar el ancho en computadora
// (6 tarjetas por renglón, 30 nov 2026); lo que no alcanza pasa a "Más productos".
const MIN_FILA = 6
const MIN_FISICOS = 3

const esCreditos = (p: HttpTypes.StoreProduct) => {
  const m = (p.metadata || {}) as Record<string, unknown>
  return m.producto_creditos_3d === true || m.producto_creditos_3d === "true"
}

// Todo lo que el inicio pide al API, en una sola función para guardarlo en
// memoria (ver memo-vigencia). El orden al azar NO se guarda: se calcula en
// cada visita con estos datos.
const traerDatosPortada = async (locale: string) => {
  const [cats, cols, todosResp] = await Promise.all([
    listCategories({ query: { include_ancestors_tree: true } }).catch(() => ({
      categories: [],
      parentCategories: [],
    })) as Promise<{
      categories: HttpTypes.StoreProductCategory[]
      parentCategories: HttpTypes.StoreProductCategory[]
    }>,
    listCollections().catch(() => ({
      collections: [] as HttpTypes.StoreCollection[],
      count: 0,
    })),
    // Con sus categorías, para los carruseles «Destacados en …» (hasta 200 productos)
    Promise.all(
      [1, 2].map((pagina) =>
        listProducts({ countryCode: locale, pageParam: pagina, queryParams: { limit: 100, order: "-created_at", fields: CAMPOS_CON_CATEGORIAS } as never })
          .then((r) => r.response.products)
          .catch(() => [] as HttpTypes.StoreProduct[])
      )
    ),
  ])
  const todos = [...new Map(todosResp.flat().map((p) => [p.id, p])).values()]
  const sePuedeComprar = (p: HttpTypes.StoreProduct) =>
    precioMinimo(p) !== null || (p.metadata as Record<string, unknown> | null)?.archivo_gratis === true
  const temporada = temporadaActiva(locale)
  const masVendidos = cols.collections.find((c) => c.handle === "mas-vendidos")
  const [vendidos, deTemporada, mapa, pagados] = await Promise.all([
    masVendidos ? traer(locale, { collection_id: masVendidos.id }) : Promise.resolve([] as HttpTypes.StoreProduct[]),
    temporada?.busqueda
      ? listProducts({ countryCode: locale, queryParams: { q: temporada.busqueda, limit: 24 } as never })
          .then((r) => r.response.products.filter(sePuedeComprar))
          .catch(() => [] as HttpTypes.StoreProduct[])
      : Promise.resolve([] as HttpTypes.StoreProduct[]),
    vendedoresPorProducto(locale),
    anunciantesPagados(),
  ])

  const candidatos = [...new Map([...todos, ...vendidos, ...deTemporada].map((p) => [p.id, p])).values()]
  const calificaciones = await promediosDeProductos(candidatos.map((p) => p.id))
  return { cats, todos, masVendidos, vendidos, deTemporada, mapa, pagados, calificaciones }
}

// Sólo visitantes sin sesión: con sesión, los precios pueden ser del cliente
// y no se le enseñan a nadie más. La llave lleva país e idioma.
const datosPortadaGuardados = memoConVigencia(
  (llave: string) => traerDatosPortada(llave.split("|")[0]),
  { fresco: 60_000, maximo: 10 * 60_000, respaldo: 60 * 60_000, guardarSi: (d) => d.todos.length > 0 && d.mapa.size > 0 }
)
const datosPortada = async (locale: string) => {
  const auth = await getAuthHeaders().catch(() => ({}))
  if ("authorization" in auth) return traerDatosPortada(locale)
  return datosPortadaGuardados(`${locale}|${await idiomaServidor()}`)
}

export const FilasProductos = async ({ locale, despuesDePrimera }: { locale: string; despuesDePrimera?: React.ReactNode }) => {
  const { cats, todos, masVendidos, vendidos, deTemporada, mapa, pagados, calificaciones } = await datosPortada(locale)
  const tipo = (p: HttpTypes.StoreProduct) => tipoFicha(p as never)
  const sePuedeComprar = (p: HttpTypes.StoreProduct) =>
    precioMinimo(p) !== null || (p.metadata as Record<string, unknown> | null)?.archivo_gratis === true
  const conPrecio = todos.filter(sePuedeComprar)
  // Dos hileras por fila (pedido del dueño, 30 nov 2026: «que se vean más productos»):
  // las filas con muchos productos enseñan hasta 24 en dos renglones.
  // 12 por fila: lo demás casi nadie lo ve (está al final del carrusel) y
  // duplicaba lo que el celular tenía que preparar en la portada
  const MAX = 12
  // Dos hileras sólo si alcanzan para llenar 6 × 2; con menos, una hilera
  // que se desliza (si no, la rejilla quedaba con huecos, 30 nov 2026)
  const HILERAS_DESDE = 12

  // Rebajados de verdad: el precio de hoy es menor que el de lista
  const rebajado = (p: HttpTypes.StoreProduct) =>
    (p.variants || []).some((v) => {
      const c = v?.calculated_price as { calculated_amount?: number; original_amount?: number } | undefined
      return typeof c?.calculated_amount === "number" && typeof c?.original_amount === "number" && c.original_amount > c.calculated_amount + 0.01
    })
  // De temporada: la búsqueda de la fecha del país (lib/hetna/ofertas-temporada)
  const temporada = temporadaActiva(locale)

  // Más vendidos y las categorías se piden en paralelo (auditoría Thermos)
  const todas = [...cats.categories, ...cats.parentCategories]
  // Los «Destacados en …» salen de las categorías que sí tienen productos
  // (1 dic 2026: con 5 nombres fijos no salía ninguno) y se ordenan al azar
  // con ventaja para patrocinados y talleres destacados.
  const grupos = categoriasConProductos(
    todos.filter((p) => tipo(p) !== "fisico" || sePuedeComprar(p)) as (HttpTypes.StoreProduct & { id: string })[],
    todas as never,
    { min: MIN_FILA, max: 6 }
  )
  // Señales reales de cada producto para el orden de «Destacados»
  const talleresPagados = new Set(pagados.talleres)
  const productosPagados = new Set(pagados.productos)
  const senales = new Map<string, Senales>()
  const senalesDe = (p: HttpTypes.StoreProduct): Senales => {
    const previo = senales.get(p.id)
    if (previo) return previo
    const v = mapa.get(p.id)
    const meta = v?.metaTaller
    const precio = v?.precio ?? null
    const lista = v?.precioLista ?? null
    const creado = p.created_at ? new Date(p.created_at).getTime() : 0
    const s: Senales = {
      patrocinado: productosPagados.has((p.handle || "").toLowerCase()) || (!!v?.handle && v.total === 1 && talleresPagados.has(v.handle.toLowerCase())),
      pesoTaller: pesoTaller(meta) + (tallerPagoDestacado(meta) ? 4 : 0),
      rebaja: precio !== null && lista !== null && lista > precio ? (lista - precio) / lista : rebajado(p) ? 0.1 : 0,
      calificacion: calificaciones.get(p.id),
      pocas: typeof v?.existencias === "number" && v.existencias > 0 && v.existencias <= 10,
      envioGratis: typeof v?.envioGratisDesde === "number",
      nuevo: creado > 0 && Date.now() - creado < 30 * 86400000,
    }
    senales.set(p.id, s)
    return s
  }
  const distintivoDe = (p: HttpTypes.StoreProduct): "patrocinado" | "destacado" | undefined => {
    const s = senalesDe(p)
    if (s.patrocinado) return "patrocinado"
    // La tienda de HETNA no se anuncia a sí misma como «taller destacado»
    const v = mapa.get(p.id)
    return s.pesoTaller >= 3 && v?.total === 1 && origenDe({ handle: v.handle, name: v.nombre }) !== "hetna" ? "destacado" : undefined
  }
  const destacar = (lista: HttpTypes.StoreProduct[]) => ordenarDestacados(lista, senalesDe)

  const filas: Fila[] = []
  if (temporada && deTemporada.length)
    filas.push({ titulo: temporada.titulo, subtitulo: temporada.texto, href: `/categories?query=${encodeURIComponent(temporada.busqueda || "")}`, productos: deTemporada })
  // Una sola fila general de destacados arriba, y sólo si hay patrocinados o
  // talleres destacados; si no, sería otra fila al azar sin razón.
  const conVentaja = conPrecio.filter((p) => distintivoDe(p) !== undefined)
  if (conVentaja.length >= MIN_FILA)
    filas.push({ titulo: "Destacados para ti", subtitulo: "De talleres destacados y verificados de HETNA", href: "/categories", productos: destacar(conVentaja) })
  const ofertas = conPrecio.filter(rebajado)
  filas.push({ titulo: "Ofertas", subtitulo: "Productos con precio rebajado por el taller", href: "/categories", productos: destacar(ofertas) })
  if (masVendidos) filas.push({ titulo: "Más vendidos", productos: vendidos })

  const digitales = todos.filter((p) => tipo(p) === "digital" && !esCreditos(p))
  filas.push({
    titulo: "Diseños DXF y STL listos para cortar",
    subtitulo: "Descarga inmediata con tu cuenta; hay gratis y de pago",
    href: "/tienda/disenos-digitales",
    productos: digitales.slice(0, MAX),
  })
  filas.push({
    titulo: "Programación CAM y servicios",
    subtitulo: "Te entregamos el programa listo para tu máquina",
    href: "/laboratorio-cam",
    productos: todos.filter((p) => tipo(p) === "servicio" && !esCreditos(p)).slice(0, MAX),
  })
  filas.push({
    titulo: "Imagen a 3D con IA",
    subtitulo: "Convierte una foto en modelo 3D: se paga por paquete de créditos",
    href: "/tienda/creditos-3d",
    productos: todos.filter(esCreditos).slice(0, MAX),
  })
  filas.push({
    titulo: "Para vender tus piezas",
    subtitulo: "Diseños con licencia comercial",
    href: "/categories?licencia=comercial",
    productos: digitales.filter((p) => licenciaDe(p.metadata as Record<string, unknown> | null).licencia.clave !== "personal").slice(0, MAX),
  })
  // Carruseles por categoría (1 dic 2026): lo destacado de cada una, al azar.
  // Van después de las filas por tipo (diseños, CAM, 3D) para no dejarlas
  // sin productos: cada producto sale una sola vez en la portada.
  grupos.forEach((g) =>
    filas.push({
      titulo: String(g.categoria.name),
      antes: "Destacados en",
      href: `/categories/${g.categoria.handle}`,
      productos: destacar(g.productos),
      // 8 y no 12: con 12 se llevaban casi todas las piezas y la fila
      // «Piezas listas para comprar» desaparecía
      max: 8,
    })
  )
  filas.push({
    titulo: "Precios bajos",
    subtitulo: "Lo más accesible de la tienda",
    href: "/categories?sortBy=price_asc",
    productos: [...conPrecio].sort((a, b) => (precioMinimo(a) ?? 0) - (precioMinimo(b) ?? 0)).slice(0, MAX),
  })
  filas.push({
    titulo: "Piezas listas para comprar",
    subtitulo: "Hechas por talleres de HETNA, con precio y envío",
    href: "/categories",
    // Sin recortar aquí: el recorte a MAX se hace después de quitar lo que ya
    // salió arriba; si se recortaba antes, según el azar de los carruseles a
    // veces quedaban menos de 6 y la fila no salía.
    productos: conPrecio.filter((p) => tipo(p) === "fisico" && !esCreditos(p)),
  })

  // Y al final, lo que no cupo en ninguna fila
  // Sólo lo que ya se puede comprar: lo que aún no tiene precio (muebles
  // "Próximamente") no sale en la portada hasta que se pueda pagar (27 nov 2026).
  filas.push({ titulo: "Más productos", href: "/categories", productos: conPrecio.slice(0, 100), min: 1 })

  // Cada producto una sola vez: cada fila se queda sólo con lo que no salió antes
  const yaSalio = new Set<string>()
  const finales: Fila[] = []
  for (const f of filas) {
    const nuevos = f.productos.filter((p) => !yaSalio.has(p.id)).slice(0, f.max ?? MAX)
    if (nuevos.length < (f.min ?? MIN_FILA)) continue
    nuevos.forEach((p) => yaSalio.add(p.id))
    finales.push({ ...f, productos: nuevos, hileras: nuevos.length >= HILERAS_DESDE ? 2 : 1 })
  }
  // Sin catálogo físico real todavía (menos de 3), en su lugar va "Próximamente"
  const hayFisicos = todos.filter((p) => tipo(p) === "fisico" && !esCreditos(p)).length >= MIN_FISICOS
  // Sin filas, los banners del mes siguen saliendo
  if (!finales.length) return hayFisicos ? <div>{despuesDePrimera}</div> : <div>{despuesDePrimera}<ProximamenteFisicos /></div>

  // Fila de categorías con foto (diseño parte 2): las que de verdad tienen
  // productos, con la foto de uno de ellos. Mismos datos ya cargados, sin otra consulta.
  const filaCategorias: CategoriaConFoto[] = categoriasConProductos(
    todos as (HttpTypes.StoreProduct & { id: string })[],
    todas as never,
    { min: 2, max: 10 }
  ).map((g) => ({
    handle: String(g.categoria.handle),
    nombre: String(g.categoria.name),
    foto: g.productos.find((p) => p.thumbnail)?.thumbnail || null,
  }))

  // Los promedios de todas las filas ya vinieron en una sola llamada (arriba):
  // una por tarjeta serían veinte peticiones donde más importa la velocidad.

  return (
    <div className="w-full pb-2" data-testid="filas-productos">
      <FilaCategorias categorias={filaCategorias} />
      {/* Los banners del mes y la franja de confianza van después de la
          primera fila: así hay productos en la primera pantalla */}
      {finales.flatMap((f, i) => [
        ...(i === 1 && despuesDePrimera ? [<div key="despues-de-primera">{despuesDePrimera}</div>] : []),
        <section key={(f.antes || "") + f.titulo} className={`px-4 lg:px-16 py-4${i > 0 ? " cv-auto" : ""}`}>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display m-0 text-[20px] font-bold tracking-[-0.01em] text-[#142033] md:text-[22px]">{f.antes && <><TS>{f.antes}</TS>{" "}</>}<TS>{f.titulo}</TS></h2>
              {f.subtitulo && <p className="m-0 mt-0.5 text-[13px] text-[#6B6A63]"><TS>{f.subtitulo}</TS></p>}
            </div>
            {f.href && (
              <LocalizedClientLink href={f.href} className="ver-todo shrink-0 text-[13.5px] font-semibold text-[#B34D07] hover:underline">
                <TS>Ver todo →</TS>
              </LocalizedClientLink>
            )}
          </div>
          <CarruselFila hileras={f.hileras}>
            {f.productos.map((p) => (
              <TarjetaProducto key={p.id} product={p} vendedor={mapa.get(p.id)} calificacion={calificaciones.get(p.id)} locale={locale} distintivo={distintivoDe(p)} />
            ))}
          </CarruselFila>
        </section>,
      ])}
      {finales.length < 2 && despuesDePrimera}
      {!hayFisicos && <ProximamenteFisicos />}
    </div>
  )
}
