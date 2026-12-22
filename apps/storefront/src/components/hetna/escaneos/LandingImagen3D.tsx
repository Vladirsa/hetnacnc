import { TS } from "@/i18n/TS"
import { traductor } from "@/i18n/servidor"
import { JsonLd } from "@/components/hetna/JsonLd"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CREDITOS_MODELO_IA, MODELOS_IA_GRATIS_MES, PRECIO_CREDITO_MXN, precioCreditosTexto } from "@/lib/hetna/precio-credito"

import { FAQ_IMAGEN_3D } from "./PromoImagen3D"
import { VisorMuestras3D } from "./VisorMuestras3D"
import { muestras } from "@/lib/escaneos/muestras"

// Página de venta de "Imagen a 3D con IA" (dic 2026, opción A elegida por Vlado,
// fondo blanco). Arriba lo que hace con un antes y después REAL, luego la
// herramienta (#probar) y abajo cómo funciona, ejemplos, para qué sirve, qué te
// llevas, precio, fabricar con un taller y preguntas. Los ejemplos salen de
// GET /store/hetna-muestras-3d (modelos hechos con las cuentas de HETNA, nunca
// de un cliente); sin muestras, el ejemplo real fijo de /img/estudio.
// Con sesión no va el encabezado de venta: primero la herramienta.

// El botón ☀️ del estudio (tema-claro-estudio.css) vuelve oscuro todo texto
// blanco y aclara los fondos oscuros. Aquí la página ya es blanca y sus bloques
// azul marino/naranja necesitan su color original: se restaura sólo dentro de
// .landing-i3d (16 dic 2026: los íconos GLB/STL y el banner de precio no se leían).
const COLORES_FIJOS = [
  [".text-white", "color:#fff"],
  [".text-white\\/80", "color:rgb(255 255 255/.8)"],
  [".text-\\[\\#C9D2E0\\]", "color:#C9D2E0"],
  [".bg-white\\/\\[0\\.06\\]", "background-color:rgb(255 255 255/.06)"],
  [".bg-white\\/10", "background-color:rgb(255 255 255/.1)"],
  [".hover\\:bg-white\\/20:hover", "background-color:rgb(255 255 255/.2)"],
  [".border-white\\/15", "border-color:rgb(255 255 255/.15)"],
  [".bg-\\[\\#0B0F15\\]", "background-color:#0B0F15"],
]
  // Fuera de la herramienta: dentro de ella manda el tema claro del estudio
  // (si no, sus textos blancos quedaban blancos sobre blanco y la galería negra).
  .map(([c, v]) => `.zona-estudio .landing-i3d.landing-i3d ${c}:not(.herramienta-i3d *){${v}}`)
  .join("") +
  // Fondo blanco en el escenario de la herramienta (sin el brillo naranja/crema).
  `.zona-estudio[data-tema="claro"] .herramienta-i3d [style*="rgba(240,122,26"]{background-image:none!important}`

const EJEMPLO_FIJO = "/img/estudio/ejemplo-imagen-a-3d.jpg"

const PASOS = [
  { ico: "📷", t: "Toma o sube una foto", d: "Un solo objeto, fondo liso y buena luz. Puedes agregar vistas de los lados." },
  { ico: "✦", t: "La IA arma el modelo", d: "En 3 a 5 minutos convierte la foto en un modelo 3D con su textura y color." },
  { ico: "⬇", t: "Revisa y descarga", d: "Gíralo en el navegador y baja el GLB con color o el STL para fabricar." },
]

const USOS = [
  { ico: "🖨️", t: "Figuras para imprimir", d: "Una mascota, un personaje o un trofeo: de la foto a una figura para tu impresora 3D." },
  { ico: "🪵", t: "Relieves para router", d: "Usa el modelo como base para tallar en madera con tu router CNC." },
  { ico: "🛍️", t: "Productos para tu tienda", d: "Muestra tus piezas en 3D en tu tienda o en redes, sin estudio de fotografía." },
  { ico: "🎁", t: "Regalos personalizados", d: "Bustos, adornos y recuerdos a partir de una foto del cliente." },
  { ico: "📐", t: "Prototipos rápidos", d: "Una base 3D de una idea o de un boceto para ajustarla en tu CAD." },
  { ico: "🏛️", t: "Maquetas y exhibición", d: "Piezas para aparadores, maquetas y presentaciones con clientes." },
]

// Lo que la herramienta ya deja elegir (EstudioModeloIA): como Hunyuan 3D, que
// enseña cada modelo con color y como "modelo blanco".
const MODOS = [
  { ico: "🎨", t: "Con color y textura", d: "Toma los colores de tu foto. Para mostrar y vender: tienda, redes, catálogo.", extra: "GLB" },
  { ico: "⚪", t: "Solo forma (modelo blanco)", d: "Sin color, sólo la geometría: ideal para imprimir en 3D o maquinar en router.", extra: "STL" },
  { ico: "🔍", t: "Nivel de detalle", d: "Ligero (150 mil caras), Normal (400 mil) o Alto (1 millón) según tu pieza.", extra: "3 niveles" },
  { ico: "📸", t: "Una o varias fotos", d: "Con fotos de frente, lados y atrás la IA reconstruye mejor lo que no se ve.", extra: "Hasta 4 vistas" },
]

const SI = ["Un solo objeto, completo y centrado", "Fondo liso de otro color (pared, cartulina)", "Buena luz; mejor de tres cuartos que de frente"]
const NO = ["Varios objetos o fondo con cosas", "Contraluz, sombras fuertes o foto borrosa", "Vidrio, espejos y cosas muy brillantes"]

const titulo = "text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#142033] lg:text-[40px]"
const etiqueta = "inline-block rounded-full bg-[#FCE7D6] px-3 py-1 text-[12.5px] font-bold text-[#B34D07]"
const boton =
  "inline-flex min-h-[52px] items-center justify-center rounded-[12px] bg-[#B34D07] px-6 text-[16px] font-bold text-white hover:bg-[#9A4206]"

function Encabezado({ chip, h2, p }: { chip: string; h2: string; p?: string }) {
  return (
    <div className="mx-auto mb-9 max-w-[720px] text-center">
      <span className={etiqueta}><TS>{chip}</TS></span>
      <h2 className={`m-0 mt-3 ${titulo}`}><TS>{h2}</TS></h2>
      {p ? <p className="m-0 mt-2.5 text-[16.5px] leading-relaxed text-[#5C5B55]"><TS>{p}</TS></p> : null}
    </div>
  )
}

export async function LandingImagen3D({ herramienta, conSesion }: { herramienta: React.ReactNode; conSesion: boolean }) {
  const t = await traductor()
  const lista = await muestras()
  const principal = lista[0]
  // las que traen GLB se pueden girar en el visor
  const con3d = lista.filter((m) => m.glb).slice(0, 8)

  return (
    <div className="landing-i3d bg-white text-[#1B1B18]" data-testid="landing-imagen-3d">
      <style dangerouslySetInnerHTML={{ __html: COLORES_FIJOS }} />
      {/* Opción C (Vlado, 16 dic 2026): "herramienta primero". Sin sesión, arriba el
          título, un ejemplo real chico y, a un lado, la tarjeta para subir la foto. */}
      {!conSesion ? (
        <section id="probar" className="scroll-mt-16 border-b border-[#ECEAE4] bg-white px-4 pb-10 pt-7 lg:px-8 lg:pb-14 lg:pt-12">
          <div className="mx-auto grid max-w-[1200px] items-start gap-7 lg:grid-cols-2 lg:gap-12">
            <div>
              <h1 className="m-0 text-[34px] font-bold leading-[1.05] tracking-[-0.02em] text-[#142033] lg:text-[50px]">
                <TS>Convierte una foto en modelo 3D para imprimir o maquinar</TS>
              </h1>
              <p className="m-0 mt-4 max-w-[560px] text-[16px] leading-relaxed text-[#44433D] lg:text-[18px]">
                <TS>La IA de HETNA arma el modelo con textura en 3 a 5 minutos. Descargas GLB y STL.</TS>{" "}
                <b className="text-[#B34D07]"><TS>Tu primer modelo de cada mes es gratis.</TS></b>
              </p>
              {principal ? (
                <div className="mt-6 flex w-full items-center justify-center gap-3.5 rounded-[18px] border border-[#ECEAE4] bg-white p-3.5 shadow-[0_14px_30px_-22px_rgba(20,32,51,0.4)] sm:w-fit">
                  <figure className="m-0 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={principal.foto} alt={`${t("Foto original:")} ${t(principal.titulo)}`} className="h-[116px] w-[116px] rounded-[12px] bg-white object-contain lg:h-[132px] lg:w-[132px]" />
                    <figcaption className="mt-1.5 text-[11.5px] font-semibold text-[#5C5B55]"><TS>Tu foto</TS></figcaption>
                  </figure>
                  <span className="text-[24px] font-extrabold text-[#B34D07]" aria-hidden="true">→</span>
                  <figure className="m-0 text-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={principal.modelo} alt={`${t("Modelo 3D generado:")} ${t(principal.titulo)}`} className="h-[116px] w-[116px] rounded-[12px] object-contain lg:h-[132px] lg:w-[132px]" style={{ background: "radial-gradient(#26354E, #142033)" }} />
                    <figcaption className="mt-1.5 text-[11.5px] font-semibold text-[#5C5B55]"><TS>Modelo 3D</TS></figcaption>
                  </figure>
                </div>
              ) : (
                <figure className="relative m-0 mt-6 w-full max-w-[340px] overflow-hidden rounded-[18px] bg-[#0B0F15] shadow-[0_14px_30px_-22px_rgba(20,32,51,0.4)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={EJEMPLO_FIJO} alt={t("Ejemplo de modelo 3D con textura hecho con Imagen a 3D")} className="aspect-[4/3] w-full object-contain" />
                  <figcaption className="absolute left-3 top-3 rounded-full bg-[#E8792B] px-2.5 py-1 text-[11px] font-extrabold tracking-[0.05em] text-white"><TS>EJEMPLO REAL</TS></figcaption>
                </figure>
              )}
              <ul className="m-0 mt-6 hidden list-none gap-2.5 p-0 text-[15px] text-[#33332E] lg:grid">
                {["Ves el modelo en 3D antes de descargar", "Funciona desde el celular, sin instalar nada", "Sin mensualidad: pagas sólo lo que conviertes"].map((t) => (
                  <li key={t} className="flex items-center gap-2.5">
                    <span className="font-extrabold text-[#2F5A23]" aria-hidden="true">✓</span>
                    <TS>{t}</TS>
                  </li>
                ))}
              </ul>
            </div>
            <div className="herramienta-i3d">{herramienta}</div>
          </div>
        </section>
      ) : (
        <section id="probar" className="herramienta-i3d">{herramienta}</section>
      )}

      <section className="px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <Encabezado chip="Así de fácil" h2="Tres pasos, sin saber modelar" p="No necesitas Blender, ZBrush ni un escáner. Sólo tu teléfono." />
          <ol className="m-0 grid list-none gap-5 p-0 md:grid-cols-3">
            {PASOS.map((p, i) => (
              <li key={p.t} className="relative rounded-[20px] border border-[#ECEAE4] bg-white p-7">
                <span className="absolute right-6 top-4 text-[52px] font-bold leading-none text-[#F3D9C2]">{i + 1}</span>
                <span className="grid h-[54px] w-[54px] place-items-center rounded-[14px] bg-[#142033] text-[24px] text-white">{p.ico}</span>
                <h3 className="m-0 mt-4 text-[21px] font-bold text-[#142033]"><TS>{p.t}</TS></h3>
                <p className="m-0 mt-2 text-[15px] leading-relaxed text-[#5C5B55]"><TS>{p.d}</TS></p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-[#ECEAE4] bg-[#F7F8FA] px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <Encabezado chip="Tú decides" h2="Elige cómo lo quieres" p="Las mismas opciones que usan las plataformas profesionales de 3D con IA, en español y desde tu navegador." />
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {MODOS.map((x) => (
              <li key={x.t} className="rounded-[20px] border border-[#ECEAE4] bg-white p-6">
                <div className="flex items-center justify-between">
                  <span className="text-[30px]" aria-hidden="true">{x.ico}</span>
                  <span className="rounded-full bg-[#142033] px-2.5 py-1 text-[11.5px] font-bold text-white"><TS>{x.extra}</TS></span>
                </div>
                <h3 className="m-0 mt-3 text-[18px] font-bold text-[#142033]"><TS>{x.t}</TS></h3>
                <p className="m-0 mt-1.5 text-[14.5px] leading-relaxed text-[#5C5B55]"><TS>{x.d}</TS></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="ejemplos" className="scroll-mt-16 border-t border-[#ECEAE4] px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <Encabezado chip="Ejemplos reales" h2="Lo que entra y lo que sale" p={con3d.length > 0 ? "Fotos de entrada y el modelo que entregó la herramienta. Gíralo y cámbialo entre color, forma y malla." : "Así queda un modelo hecho con la herramienta, con su color y textura."} />
          {con3d.length > 0 && (
            <div className="mb-10">
              <VisorMuestras3D muestras={con3d.map(({ id, titulo, foto, modelo, tipo }) => ({ id, titulo, foto, modelo, tipo }))} />
            </div>
          )}
          {lista.length > 0 ? (
            <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {lista.map((m) => (
                <li key={m.id} className="overflow-hidden rounded-[20px] border border-[#ECEAE4] bg-white">
                  <div className="relative grid grid-cols-2">
                    <figure className="m-0 aspect-square bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.foto} alt={`${t("Foto original:")} ${t(m.titulo)}`} loading="lazy" className="h-full w-full object-contain" />
                    </figure>
                    <figure className="m-0 aspect-square" style={{ background: "radial-gradient(#26354E, #142033)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.modelo} alt={`${t("Modelo 3D generado:")} ${t(m.titulo)}`} loading="lazy" className="h-full w-full object-contain" />
                    </figure>
                    <span className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#B34D07] font-extrabold text-white" aria-hidden="true">→</span>
                  </div>
                  <p className="m-0 truncate px-4 py-3 text-[15px] font-bold text-[#142033]"><TS>{m.titulo}</TS></p>
                </li>
              ))}
            </ul>
          ) : (
            <figure className="relative mx-auto m-0 max-w-[560px] overflow-hidden rounded-[20px] bg-[#0B0F15]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={EJEMPLO_FIJO} alt={t("Ejemplo de modelo 3D con textura hecho con Imagen a 3D")} loading="lazy" className="w-full object-contain" />
              <figcaption className="absolute left-3 top-3 rounded-full bg-[#E8792B] px-3 py-1 text-[12px] font-bold text-white"><TS>Así queda tu modelo 3D</TS></figcaption>
            </figure>
          )}
        </div>
      </section>

      <section className="border-t border-[#ECEAE4] px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[1200px]">
          <Encabezado chip="Para qué sirve" h2="Un modelo 3D en minutos, para lo que tú necesites" />
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {USOS.map((u) => (
              <li key={u.t} className="rounded-[18px] border border-[#ECEAE4] bg-[#F7F8FA] p-6">
                <span className="text-[28px]" aria-hidden="true">{u.ico}</span>
                <h3 className="m-0 mt-2 text-[18px] font-bold text-[#142033]"><TS>{u.t}</TS></h3>
                <p className="m-0 mt-1.5 text-[14.5px] leading-relaxed text-[#5C5B55]"><TS>{u.d}</TS></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-[#ECEAE4] px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-[1200px] gap-6 lg:grid-cols-2">
          <div className="rounded-[22px] border border-[#ECEAE4] bg-white p-7">
            <h3 className="m-0 text-[24px] font-bold text-[#142033]"><TS>Lo que te llevas</TS></h3>
            <ul className="m-0 mt-3 list-none p-0">
              {[
                ["GLB", "#142033", "Modelo con color y textura", "Para verlo en 3D o mostrarlo en tu página."],
                ["STL", "#B34D07", "Malla para fabricar", "Para tu laminador (Cura, PrusaSlicer, Bambu Studio) o tu CAM. Sale a 100 mm por su lado más largo: escálalo a tu medida."],
                ["3D", "#2F5A23", "Vista previa en el navegador", "Gíralo y revísalo antes de descargar. Tus modelos se guardan en tu cuenta."],
              ].map(([ext, color, t, d]) => (
                <li key={ext} className="flex items-center gap-4 border-b border-[#ECEAE4] py-3.5 last:border-b-0">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[12px] text-[15px] font-bold text-white" style={{ background: color }}>{ext}</span>
                  <span>
                    <b className="block text-[16px] text-[#142033]"><TS>{t}</TS></b>
                    <span className="mt-0.5 block text-[14px] leading-relaxed text-[#5C5B55]"><TS>{d}</TS></span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[22px] border border-[#ECEAE4] bg-white p-7">
            <h3 className="m-0 text-[24px] font-bold text-[#142033]"><TS>Toma la foto así</TS></h3>
            <ul className="m-0 mt-4 grid list-none gap-3 p-0">
              {SI.map((t) => (
                <li key={t} className="flex gap-3 text-[15.5px] text-[#33332E]">
                  <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] bg-[#E9F2E4] text-[13px] font-extrabold text-[#2F5A23]">✓</span>
                  <TS>{t}</TS>
                </li>
              ))}
              {NO.map((t) => (
                <li key={t} className="flex gap-3 text-[15.5px] text-[#33332E]">
                  <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[8px] bg-[#FBE7E4] text-[13px] font-extrabold text-[#9B3225]">✕</span>
                  <TS>{t}</TS>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="px-4 pb-14 lg:px-8 lg:pb-20">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid items-center gap-8 rounded-[26px] bg-[#142033] p-7 text-white lg:grid-cols-[1.2fr_1fr] lg:p-11">
            <div>
              <h2 className="m-0 text-[30px] font-bold tracking-[-0.02em] lg:text-[38px]"><TS>Pruébala hoy, gratis</TS></h2>
              <p className="m-0 mt-2.5 text-[16px] leading-relaxed text-[#C9D2E0]">
                <TS>Cada mes tu primer modelo no cuesta nada. Si te gusta, sigue con créditos: sin mensualidad, pagas sólo lo que usas.</TS>
              </p>
              <a href="#probar" className={`${boton} mt-5`}><TS>Convertir mi foto gratis</TS> →</a>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-[18px] bg-[#B34D07] p-5">
                <p className="m-0 text-[40px] font-bold leading-none">$0</p>
                <p className="m-0 mt-2 text-[14px] text-[#FFE6D3]">{MODELOS_IA_GRATIS_MES} <TS>modelo gratis cada mes</TS></p>
              </div>
              <div className="rounded-[18px] border border-white/15 bg-white/[0.06] p-5">
                <p className="m-0 text-[40px] font-bold leading-none">{precioCreditosTexto(CREDITOS_MODELO_IA).replace(" MXN", "")}</p>
                <p className="m-0 mt-2 text-[14px] text-[#C9D2E0]">
                  {CREDITOS_MODELO_IA} <TS>créditos por modelo después</TS> · 1 <TS>crédito</TS> = ${PRECIO_CREDITO_MXN} MXN
                </p>
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-col items-start gap-4 rounded-[22px] border border-[#ECEAE4] bg-white p-6 sm:flex-row sm:items-center lg:px-8">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[16px] bg-[#FCE7D6] text-[30px]" aria-hidden="true">🏭</span>
            <span>
              <b className="block text-[21px] text-[#142033]"><TS>¿No tienes impresora o router?</TS></b>
              <span className="mt-1 block text-[15px] text-[#5C5B55]"><TS>Manda tu modelo a fabricar con un taller de HETNA y recibe precio al instante.</TS></span>
            </span>
            <LocalizedClientLink
              href="/cnc/impresion-3d"
              className="inline-flex min-h-[48px] items-center rounded-[12px] border-[1.5px] border-[#B34D07] px-5 text-[15px] font-bold text-[#B34D07] hover:bg-[#B34D07] hover:text-white sm:ml-auto"
            >
              <TS>Mandar a fabricar</TS> →
            </LocalizedClientLink>
          </div>
        </div>
      </section>

      <section className="border-t border-[#ECEAE4] px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-[820px]">
          <Encabezado chip="Preguntas" h2="Lo que más nos preguntan" />
          {FAQ_IMAGEN_3D.map((f, i) => (
            <details key={f.p} open={i === 0} className="group mb-2.5 rounded-[14px] border border-[#ECEAE4] bg-white px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold text-[#142033]">
                <TS>{f.p}</TS>
                <span className="text-[20px] text-[#B34D07] transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="m-0 mt-2.5 text-[15px] leading-relaxed text-[#5C5B55]"><TS>{f.r}</TS></p>
            </details>
          ))}
        </div>
      </section>

      <section className="border-t border-[#ECEAE4] px-4 py-16 text-center lg:py-20">
        <h2 className={`m-0 ${titulo}`}><TS>Tu próxima pieza empieza con una foto</TS></h2>
        <p className="m-0 mt-3 text-[17px] text-[#5C5B55]"><TS>El primer modelo de cada mes es gratis.</TS></p>
        <a href="#probar" className={`${boton} mt-6`}><TS>Probar gratis con mi foto</TS> →</a>
      </section>

      {/* celular: botón fijo abajo (opción C) */}
      {!conSesion && (
        <div className="sticky bottom-0 z-30 border-t border-[#ECEAE4] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <a href="#probar" className={`${boton} w-full`}><TS>Probar con mi foto</TS> →</a>
        </div>
      )}

      <JsonLd
        datos={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ_IMAGEN_3D.map((f) => ({ "@type": "Question", name: f.p, acceptedAnswer: { "@type": "Answer", text: f.r } })),
        }}
      />
    </div>
  )
}
