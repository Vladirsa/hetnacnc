// Pasa por ImagenSegura: estas direcciones vienen de la base o del
// navegador, y next/image TRUENA con las que no empiezan en "/" o
// "https://" (una vista previa "blob:", por ejemplo).
import CasosReales from "@/components/hetna/CasosReales"
import { T } from "@/components/hetna/i18n/Idioma"
import { P_ANTICIPO, cobraSiempreHetna, textosCobro } from "@/lib/hetna/cobro-fabricacion"
import {
  DIAS_CIERRE_AUTOMATICO,
  DIAS_CONSERVACION_ARCHIVOS,
  MINUTOS_LIGA_ARCHIVO,
  DIAS_HABILES_DECISION_DISPUTA,
  DIAS_RETRASO_CANCELACION,
  DIAS_SOLICITUD_ABIERTA,
  HORAS_REVISION_SOLICITUD,
  MAX_ARCHIVOS,
  MAX_MB_ARCHIVO,
  PLAZO_PRIMERA_RESPUESTA,
} from "@/lib/hetna/promesas"
import { ImagenSegura as Image } from '@/components/hetna/ImagenSegura'
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { TarjetaTrabajo } from "@/components/hetna/trabajos/TarjetaTrabajo"
import { listarTalleres, ubicacion } from "@/lib/hetna/talleres"
import { TarjetaPaquete } from "@/components/hetna/taller/PaquetesServicio"
import { trabajosAbiertos } from "@/lib/trabajos/datos"
import { GUIAS } from "@/lib/seo/guias"
import { MIN_EMPRESAS, PAGINAS_SERVICIO, rutaServicioEstado, servicioDeCategoria, servicioPorEstados } from "@/lib/seo/estados"

// Página de las categorías de Servicios. Un servicio no es un producto con
// precio fijo: quien llega aquí busca QUIÉN le fabrique algo, y casi nunca sabe
// cuánto cuesta. La página le contesta eso en orden:
//
//   1. qué es esto y los tres caminos según lo que ya sabe (precio al
//      instante, publicar su trabajo para que los talleres compitan, o ir
//      directo a un taller);
//   2. que hay movimiento real: trabajos abiertos de otros clientes;
//   3. con quién: los talleres de ese servicio;
//   4. cómo se paga y qué pasa con sus datos, que es lo que frena a publicar;
//   5. preguntas frecuentes, que también son lo que Google lee.
//
// Los trabajos abiertos le hablan también al taller que cae aquí buscando
// trabajo: es la mitad del mercado que esta página tiene que atraer.

type Info = { titulo: string; texto: string; servicio: string; necesidad?: string; coincide: string[]; calculadora?: string }

const SERVICIOS: Record<string, Info> = {
  servicios: {
    titulo: "Servicios de fabricación CNC",
    texto: "Corte, maquinado, diseño e impresión 3D con talleres de todo México. Describe tu pieza, recibe propuestas y elige la mejor.",
    servicio: "",
    coincide: [],
  },
  "diseno-2d-3d": {
    titulo: "Diseño 2D / 3D",
    texto: "Convierte tu idea, foto o boceto en un archivo DXF, SVG o STL listo para cortar o maquinar.",
    servicio: "Diseño CAD/CAM",
    coincide: ["Diseño CAD/CAM"],
  },
  "programacion-cam": {
    titulo: "Programación CAM",
    texto: "Trayectorias y G-code para tu máquina: router, fresadora, torno, láser o plasma.",
    servicio: "Diseño CAD/CAM",
    coincide: ["Diseño CAD/CAM"],
  },
  "corte-laser": {
    titulo: "Corte láser",
    texto: "Corte y grabado láser en MDF, madera, acrílico y más. Por pieza o por lote.",
    servicio: "Corte láser",
    coincide: ["Corte láser", "Grabado"],
    calculadora: "/cotizar/corte-laser",
  },
  "corte-plasma": {
    titulo: "Corte plasma",
    texto: "Corte de lámina y placa de acero, inoxidable y aluminio con plasma CNC.",
    servicio: "Corte plasma",
    coincide: ["Corte plasma"],
    calculadora: "/cotizar/corte-plasma",
  },
  "router-cnc": {
    titulo: "Router CNC",
    texto: "Corte y tallado de tableros grandes en MDF, triplay, madera sólida y acrílico.",
    servicio: "Corte CNC",
    coincide: ["Corte CNC", "Fresado de madera", "Maquinado"],
    calculadora: "/cotizar/router-cnc",
  },
  "maquinado-cnc": {
    titulo: "Maquinado CNC",
    texto: "Fresado de piezas en madera, plástico y metal con router o centro de maquinado.",
    servicio: "Maquinado",
    coincide: ["Maquinado", "Fresado de metal", "Fresado de madera", "Corte CNC"],
    calculadora: "/cotizar/router-cnc",
  },
  "torneado-cnc": {
    titulo: "Torneado CNC",
    texto: "Piezas cilíndricas, flechas, bujes y roscas en torno CNC.",
    servicio: "Maquinado",
    coincide: ["Maquinado", "Fresado de metal"],
  },
  "maquinado-4-y-5-ejes": {
    titulo: "Maquinado 4 y 5 ejes",
    texto: "Piezas complejas, moldes y relieves que necesitan 4.º o 5.º eje.",
    servicio: "Maquinado",
    coincide: ["Maquinado", "Fresado de metal"],
  },
  "impresion-3d": {
    titulo: "Impresión 3D",
    texto: "Prototipos y piezas funcionales en PLA, PETG, resina y más.",
    servicio: "Impresión 3D",
    coincide: ["Impresión 3D"],
    calculadora: "/cotizar/impresion-3d",
  },
  prototipado: {
    titulo: "Prototipado",
    texto: "De la idea a la primera pieza: diseño, ajuste y fabricación de prototipos.",
    servicio: "Otro",
    coincide: ["Diseño CAD/CAM", "Impresión 3D", "Maquinado", "Corte CNC"],
  },
  maquila: {
    titulo: "Maquila CNC",
    texto: "Producción por lotes con talleres de la red: corte, maquinado y acabados.",
    // Antes mandaba servicio=Corte CNC y la solicitud abría con 1 pieza: la maquila
    // es por volumen y el servicio lo elige el cliente (prueba 2, dic 2026)
    servicio: "",
    necesidad: "Producción por volumen",
    coincide: ["Corte CNC", "Maquinado", "Corte láser", "Corte plasma"],
  },
}

export const esCategoriaServicio = (handle?: string | null) => Boolean(handle && SERVICIOS[handle])

// Lo que de verdad pasa hoy, sin prometer de más: ver lib licitacion del API.
const PREGUNTAS_BASE: { p: string; r: string }[] = [
  {
    p: "¿Qué archivos aceptan?",
    r: `Para corte y grabado: DXF, DWG, SVG, AI, EPS, PDF o CDR. Para impresión 3D y maquinado: STL, STEP, IGES, 3MF u OBJ. También fotos, bocetos y ZIP. Puedes subir hasta ${MAX_ARCHIVOS} archivos de hasta ${MAX_MB_ARCHIVO} MB cada uno, y se guardan en un almacenamiento privado (ve "¿Cómo protegen mis planos?").`,
  },
  {
    p: "¿Cómo protegen mis planos?",
    r: `Antes de guardar cada archivo rechazamos programas y scripts disfrazados de plano, páginas web, SVG con código y ZIP que traen programas o tienen contraseña. Tú eliges quién puede descargarlos (cualquier taller que cotiza, sólo los que autorices o sólo el que elijas) y, en cuanto eliges una propuesta, sólo el taller elegido conserva el acceso. Cada liga dura ${MINUTOS_LIGA_ARCHIVO} minutos, cada descarga queda registrada y en tu solicitud ves quién descargó qué. Los archivos se borran ${DIAS_CONSERVACION_ARCHIVOS} días después de que la solicitud se cierra, o antes si tú los borras.`,
  },
  {
    p: "¿Puedo pedir solo una pieza?",
    r: "Sí. Muchos talleres hacen piezas sueltas y prototipos. En una sola pieza el precio unitario sale más alto que en lote, porque preparar la máquina cuesta lo mismo para una que para cien.",
  },
  {
    p: "¿Cuánto tarda la fabricación?",
    r: "Como referencia: un prototipo simple de 2 a 5 días, un corte por lote de 3 a 7 días y una pieza con acabado de 5 a 10 días. La producción por volumen depende del proyecto. Cada taller pone su tiempo exacto en la propuesta, y ése es el que se compromete a cumplir. A eso súmale el envío por paquetería.",
  },
  {
    p: "¿Qué pasa si no tengo diseño?",
    r: "Elige \"No tengo archivo, necesito diseño\" y describe la pieza con medidas, para qué sirve y, si puedes, una foto o boceto. Los talleres que también diseñan te cotizan el diseño junto con la fabricación.",
  },
  {
    p: "¿Cuánto tarda la cotización?",
    r: `Contestas unas preguntas sencillas o subes tu archivo. HETNA revisa tu solicitud (normalmente en menos de ${HORAS_REVISION_SOLICITUD} horas) y la publica a los talleres. Las primeras propuestas suelen llegar en ${PLAZO_PRIMERA_RESPUESTA}; los talleres tienen ${DIAS_SOLICITUD_ABIERTA} días para mandarte precio y tiempo, y te avisamos por correo cada vez que llega una.`,
  },
  {
    p: "¿Hacen envíos a todo México?",
    r: "Sí, a todo México por paquetería. Cada taller dice en su propuesta si el precio ya incluye el envío. Si prefieres recoger o que te lo entreguen, indícalo en el formulario.",
  },
  {
    p: "¿Puedo cotizar producción por volumen?",
    r: "Sí. Elige \"Producción por volumen\", pon la cantidad por pedido y, en \"¿Cada cuánto lo necesitas?\", si es una sola vez, cada mes o recurrente. Así te cotizan precio por volumen los talleres con capacidad para sostenerlo.",
  },
  {
    p: "¿Cómo se calcula el precio?",
    r: "Depende del material, el tiempo de máquina, la cantidad, el acabado y el envío. La calculadora te da un rango aproximado; el precio formal lo pone cada taller en su propuesta, con IVA y tiempo de entrega, y tú comparas.",
  },
  {
    p: "¿Puedo hablar directamente con el taller?",
    r: "Puedes elegir un taller del directorio y pedirle la cotización sólo a él. Para cuidar a las dos partes, los datos de contacto no se comparten: las dudas del taller te llegan por HETNA (correo o WhatsApp), y el pago se hace dentro de la plataforma.",
  },
  {
    p: "¿Quién ve mis datos?",
    r: "Tu nombre, correo y WhatsApp sólo los ve HETNA. Los talleres ven el trabajo (qué, cuánto, dónde y para cuándo) y tus archivos, nunca tus datos de contacto.",
  },
  {
    p: P_ANTICIPO,
    r: textosCobro(false).clienteAnticipo,
  },
  {
    p: "¿Y si quiero cancelar o el taller se retrasa?",
    r: `Si cancelas antes de que el taller reporte avance de fabricación, recuperas el 100 % de lo que pagaste. Si pasan ${DIAS_RETRASO_CANCELACION} días de la fecha de entrega que prometió el taller y no te ha entregado, puedes cancelar con reembolso. Si le pagaste directo al taller, el reembolso lo hace él y HETNA se lo exige. Lo pides desde la liga de tu solicitud, en "Reportar un problema o cancelar".`,
  },
  {
    p: "¿Qué pasa si la pieza llega defectuosa?",
    r: `Repórtalo desde la liga de tu solicitud antes de confirmar que la recibiste. Si le pagaste a HETNA, retenemos el pago al taller; en todo caso pedimos evidencia a los dos (fotos, guía, mensajes, acuerdo SafeDeal) y buscamos resolver en ${DIAS_HABILES_DECISION_DISPUTA} días hábiles: liberar el pago, reembolso parcial o total. Esto no limita tu derecho de acudir a la PROFECO.`,
  },
  {
    p: "¿Cuándo recibe el taller su pago?",
    r: `Si pagaste a HETNA, se lo liberamos cuando confirmas que recibiste tu pedido o, si no confirmas ni reportas un problema, ${DIAS_CIERRE_AUTOMATICO} días después de que lo marca como entregado. Con un problema abierto no se libera nada hasta que HETNA decide.`,
  },
  {
    p: "¿Cuánto cuesta pedir cotización?",
    r: "Nada. Pedir y recibir propuestas es gratis; sólo pagas si eliges una, dentro de HETNA con Mercado Pago o tarjeta.",
  },
]

/** Las preguntas frecuentes de fabricación. La del anticipo cambia si HETNA cobra
 *  siempre (lib/hetna/cobro-fabricacion.ts). */
export const preguntasFabricacion = (cobraHetna: boolean): { p: string; r: string }[] =>
  PREGUNTAS_BASE.map((q) => (q.p === P_ANTICIPO ? { ...q, r: textosCobro(cobraHetna).clienteAnticipo } : q))

// "Maquinado CNC" → "maquinado CNC" (toLowerCase dejaba "cnc" y "3d")
const nombreMinuscula = (n: string) => n.charAt(0).toLowerCase() + n.slice(1)

export default async function ServicioCategoria({ handle }: { handle: string }) {
  const preguntas = preguntasFabricacion(await cobraSiempreHetna())
  const info = SERVICIOS[handle]
  if (!info) return null

  const raiz = handle === "servicios"
  const servicioTrabajos = info.servicio && info.servicio !== "Otro" ? info.servicio : undefined

  // Servicio con páginas por estado (lib/seo/estados.ts): esta categoría es su
  // página nacional y liga a cada estado con los conteos reales del directorio
  const servicioEstado = servicioDeCategoria(handle)
  const [todosTalleres, deEsteServicio, recientes, porEstado] = await Promise.all([
    listarTalleres(),
    servicioTrabajos ? trabajosAbiertos({ servicio: servicioTrabajos, limit: 6 }) : Promise.resolve(null),
    trabajosAbiertos({ limit: 6 }),
    servicioEstado ? servicioPorEstados(servicioEstado.clave).catch(() => []) : Promise.resolve([]),
  ])
  // Sólo se ligan los estados cuya página se indexa (MIN_EMPRESAS o más)
  const estadosLigados = porEstado.filter((x) => x.total >= MIN_EMPRESAS)
  const totalEstados = porEstado.reduce((n, x) => n + x.total, 0)
  // Si de este servicio no hay trabajos abiertos se enseñan los recientes de
  // todos: lo que tiene que ver el cliente es que la red se mueve.
  const trabajos = deEsteServicio?.trabajos.length ? deEsteServicio : recientes
  const soloEste = Boolean(deEsteServicio?.trabajos.length)

  const talleres = todosTalleres
    .filter((t) => !info.coincide.length || t.perfil.servicios.some((s) => info.coincide.includes(s)))
    .sort((a, b) => Number(b.verificado) - Number(a.verificado))
    .slice(0, 6)
  // Servicios con precio "desde" que publican diseñadores y talleres en esta
  // categoría (panel > Mis servicios). Primero los verificados.
  const paquetes = todosTalleres
    .flatMap((t) => t.paquetes.filter((p) => p.categoria === handle).map((p) => ({ p, t })))
    .sort((a, b) => Number(b.t.verificado) - Number(a.t.verificado))
    .slice(0, 9)
  const conPaquetes = handle === "diseno-2d-3d" || handle === "programacion-cam"
  // Guías CNC que tratan este servicio; en la página general, todas.
  const guias = GUIAS.filter((g) => raiz || g.coincide.some((c) => info.coincide.includes(c)))
    // la de maquinados industriales primero en las categorías de maquinado
    .sort((a, b) => Number(b.slug === "maquinados-industriales") - Number(a.slug === "maquinados-industriales"))
    .slice(0, 6)
  const qCotizar = new URLSearchParams({ ...(info.servicio ? { servicio: info.servicio } : {}), ...(info.necesidad ? { necesidad: info.necesidad } : {}) }).toString()
  const cotizar = `/cotizar${qCotizar ? `?${qCotizar}` : ""}`

  const caminos = [
    {
      titulo: "No sé cuánto cuesta",
      texto: "Publica tu trabajo gratis y los talleres te mandan su precio y tiempo de entrega. Comparas y eliges.",
      cta: "Publicar mi trabajo",
      href: cotizar,
      principal: true,
    },
    ...(info.calculadora || raiz
      ? [
          {
            titulo: "Es algo sencillo",
            texto: "Contesta unas preguntas sencillas o sube tu archivo, y los talleres te mandan su precio.",
            cta: "Cotizar paso a paso",
            // Sin calculadora propia (maquila, maquinado…) va al cotizador general, no al de láser (ronda 4, Carmen)
            href: info.calculadora || "/cotizar",
            principal: false,
          },
        ]
      : []),
    {
      titulo: "Ya sé con quién",
      texto: "Busca un taller por servicio, máquina o ciudad y pídele cotización directo.",
      cta: "Ver talleres",
      href: "/talleres",
      principal: false,
    },
  ]

  return (
    <section className="mb-8 grid gap-6">
      {/* 1. Qué es y los caminos */}
      <div className="overflow-hidden rounded-3xl bg-[#142033] p-6 text-white sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#F2A25F]"><T>Servicio</T></p>
        <h2 className="mt-1 text-3xl font-extrabold sm:text-4xl">
          <T>{raiz ? "¿Necesitas que te fabriquen algo?" : info.titulo}</T>
        </h2>
        <p className="mt-2 max-w-2xl text-white/75">
          <T>{raiz
            ? "Dinos qué necesitas y talleres de todo México compiten por hacerlo. Comparas precio y tiempo de entrega, eliges y pagas dentro de HETNA."
            : info.texto}</T>
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {caminos.map((c) => (
            <LocalizedClientLink
              key={c.titulo}
              href={c.href}
              className={`flex flex-col gap-1 rounded-2xl p-4 transition ${
                c.principal ? "bg-[#C2560A] hover:brightness-110" : "bg-white/10 hover:bg-white/15"
              }`}
            >
              <span className="text-xs font-bold uppercase tracking-wide text-white/70"><T>{c.titulo}</T></span>
              <span className="text-sm text-white/90"><T>{c.texto}</T></span>
              <span className="mt-1 font-bold"><T>{c.cta}</T> →</span>
            </LocalizedClientLink>
          ))}
        </div>
      </div>

      {/* 1b. Servicios con precio de diseñadores y talleres */}
      {conPaquetes && (
        <div>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-extrabold text-[#142033]"><T>Servicios de</T> {info.titulo.toLowerCase()} <T>con precio</T></h3>
            <a href="/mx/talleres/unete" className="text-sm font-semibold text-[#C2560A]">
              <T>¿Eres diseñador o programador CAM? Publica tus servicios →</T>
            </a>
          </div>
          {paquetes.length > 0 ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {paquetes.map(({ p, t }) => (
                  <TarjetaPaquete key={`${t.handle}-${p.id}`} p={p} handle={t.handle} taller={t.nombre} />
                ))}
              </div>
              <p className="mt-3 text-sm text-[#6B675C]"><T>Precios de referencia: el precio final te lo manda el diseñador en su propuesta y pagas dentro de HETNA.</T></p>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-[#E7E4DC] bg-white p-4 text-sm text-[#6B675C]">
              <T>Pronto verás aquí servicios con precio de diseñadores de la red. Mientras, publica tu trabajo y te mandan su propuesta.</T>
            </p>
          )}
        </div>
      )}

      {/* 2. Movimiento real */}
      {trabajos.trabajos.length > 0 && (
        <div>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-extrabold text-[#142033]">
              <T>{soloEste ? `Trabajos de ${info.titulo.toLowerCase()} buscando taller` : "Trabajos buscando taller ahora"}</T>
            </h3>
            <LocalizedClientLink
              href={soloEste && servicioTrabajos ? `/trabajos?servicio=${encodeURIComponent(servicioTrabajos)}` : "/trabajos"}
              className="text-sm font-semibold text-[#C2560A]"
            >
              <T>Ver los</T> {trabajos.total} →
            </LocalizedClientLink>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trabajos.trabajos.map((t) => (
              <TarjetaTrabajo key={t.folio} trabajo={t} />
            ))}
          </div>
          <p className="mt-3 text-sm text-[#6B675C]">
            <T>¿Tienes taller?</T><T>{" "}</T>
            <a href="/seller/solicitudes" className="font-semibold text-[#C2560A]">
              <T>Entra a tu panel y manda tu propuesta</T>
            </a>
            <T>. Registrarte es gratis.</T>
          </p>
        </div>
      )}

      {/* 2b. Piezas terminadas de este servicio (sin ninguna, no se dibuja) */}
      <CasosReales compacto servicios={raiz ? undefined : info.coincide} />

      {/* 3. Con quién */}
      {talleres.length > 0 && (
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-extrabold text-[#142033]">
              <T>{raiz ? "Talleres de la red" : `Talleres que ofrecen ${info.titulo.toLowerCase()}`}</T>
            </h3>
            <LocalizedClientLink href="/talleres" className="text-sm font-semibold text-[#C2560A]">
              <T>Ver todos →</T>
            </LocalizedClientLink>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {talleres.map((t) => (
              <LocalizedClientLink
                key={t.id}
                href={`/talleres/${t.handle}`}
                className="flex items-center gap-3 rounded-xl border border-[#E7E4DC] p-3 transition hover:shadow-md"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#142033] font-extrabold text-white">
                  {t.logo ? (
                    <Image src={t.logo} alt={`Logo de ${t.nombre}`} className="h-full w-full object-cover" width={300} height={300} />
                  ) : (
                    t.nombre.slice(0, 2).toUpperCase()
                  )}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-bold text-[#142033]"><T>{t.nombre}</T></span>
                    {t.verificado && (
                      <span title="Verificado por HETNA" className="shrink-0 text-xs font-bold text-[#1F5A2B]">
                        ✓
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-[#6B675C]"><T>{ubicacion(t.perfil) || "México"}</T></span>
                </span>
              </LocalizedClientLink>
            ))}
          </div>
        </div>
      )}

      {/* 3b. Por estado: liga la página nacional con las de cada estado */}
      {servicioEstado && estadosLigados.length > 0 && (
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
          <h3 className="text-lg font-extrabold text-[#142033]">
            <T>{`Talleres de ${nombreMinuscula(PAGINAS_SERVICIO[servicioEstado.clave].nombre)} por estado`}</T>
          </h3>
          <p className="mt-1 text-sm text-[#6B675C]">
            <T>{`${totalEstados} talleres de ${nombreMinuscula(PAGINAS_SERVICIO[servicioEstado.clave].nombre)} en ${porEstado.length} ${porEstado.length === 1 ? "estado" : "estados"}: los de HETNA y los del directorio. Elige tu estado para verlos.`}</T>
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {estadosLigados.map((x) => (
              <li key={x.ciudad.slug}>
                <LocalizedClientLink
                  href={rutaServicioEstado(x.ciudad, servicioEstado.clave)}
                  className="inline-block rounded-full border border-[#E7E4DC] bg-white px-3 py-1 text-sm text-[#142033] hover:border-[#C2560A]"
                >
                  <T>{`${PAGINAS_SERVICIO[servicioEstado.clave].nombre} en ${x.ciudad.estado}`}</T> <span className="text-[#6B675C]">({x.total})</span>
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 4. Cómo funciona y qué pasa con sus datos */}
      <ol className="grid gap-3 sm:grid-cols-3">
        {[
          ["1", "Describe tu trabajo", "Material, medidas, cantidad y, si lo tienes, tu archivo. Es gratis."],
          ["2", "Recibe propuestas", "Los talleres ven tu trabajo, nunca tus datos, y te mandan precio y tiempo de entrega."],
          ["3", "Elige y paga en HETNA", "Pagas con Mercado Pago dentro de la plataforma, sin tratar dinero por fuera."],
        ].map(([n, t, d]) => (
          <li key={n} className="flex gap-3 rounded-2xl border border-[#E7E4DC] bg-white p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#FFF1E6] font-extrabold text-[#C2560A]">{n}</span>
            <span>
              <span className="block font-bold text-[#142033]"><T>{t}</T></span>
              <span className="text-sm text-[#6B675C]"><T>{d}</T></span>
            </span>
          </li>
        ))}
      </ol>

      {/* Guías relacionadas (enlaces internos a lib/seo/guias.ts) */}
      {guias.length > 0 && (
        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
          <h3 className="mb-2 text-lg font-extrabold text-[#142033]"><T>Guías relacionadas</T></h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {guias.map((g) => (
              <li key={g.slug}>
                <LocalizedClientLink href={`/cnc/${g.slug}`} className="font-semibold text-[#C2560A] hover:underline"><T>{g.h1}</T></LocalizedClientLink>
                <span className="block text-sm text-[#6B675C]"><T>{g.descripcion}</T></span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 5. Preguntas frecuentes (también para Google) */}
      <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6">
        <h3 className="mb-2 text-lg font-extrabold text-[#142033]"><T>Preguntas frecuentes</T></h3>
        {preguntas.map((q) => (
          <details key={q.p} className="border-t border-[#E7E4DC] py-3 first:border-t-0">
            <summary className="cursor-pointer font-semibold text-[#142033]"><T>{q.p}</T></summary>
            <p className="mt-2 text-sm text-[#44433D]"><T>{q.r}</T></p>
          </details>
        ))}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: preguntas.map((q) => ({
                "@type": "Question",
                name: q.p,
                acceptedAnswer: { "@type": "Answer", text: q.r },
              })),
            }).replace(/</g, String.fromCharCode(92) + "u003c"),
          }}
        />
      </div>
    </section>
  )
}
