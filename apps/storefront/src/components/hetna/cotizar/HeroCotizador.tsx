import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { PLAZO_PRIMERA_RESPUESTA } from "@/lib/hetna/promesas"
import { AsistenteCotizar } from "@/components/hetna/cotizador/AsistenteCotizar"
import { ColumnasCotizar } from "./ColumnasCotizar"

// Sólo lo que HETNA ya cumple hoy (nada inventado): llena la última tarjeta
// para que no quede un bloque vacío junto al formulario.
const GARANTIAS = [
  "Sólo talleres verificados por HETNA",
  "Comparas varias propuestas antes de decidir",
  "Factura (CFDI) del taller que hace tu trabajo",
  "Seguimiento de tu pedido dentro de HETNA",
  "Envíos a toda la República Mexicana",
]

export type Consejo = { texto: string; liga?: { texto: string; href: string } }

type DatosMaquina = { etiqueta: string; titulo: string; texto: string; consejos: Consejo[]; servicio: string }

// Páginas /cotizar/<máquina> (dic 2026): un solo cotizador para clientes. Cada
// página conserva su URL y su texto para buscadores, pero cotiza con el mismo
// asistente paso a paso de /cotizar (sin precio: lo ponen los talleres). El
// título va arriba a todo lo ancho y el asistente junto a una columna fija
// (sticky) que lo acompaña al bajar, así no queda hueco al cambiar de paso.
export function CotizarMaquina({ etiqueta, titulo, texto, consejos, servicio }: DatosMaquina) {
  return (
    <div className="flex flex-col gap-6" data-testid="cotizar-maquina">
      <div className="bg-[#142033] text-white rounded-[18px] p-6 lg:px-10 lg:py-8 flex flex-col gap-3">
        <span className="self-start text-[12px] font-bold tracking-wide uppercase bg-[#C2560A] px-3 py-1 rounded-full">
          <TS>{etiqueta}</TS>
        </span>
        <h1 className="font-display text-[28px] lg:text-[38px] leading-[1.1] font-bold m-0 max-w-[900px]">
          <TS>{titulo}</TS>
        </h1>
        <p className="m-0 text-[15px] lg:text-[16px] text-[#C9D2E0] max-w-[820px] leading-relaxed">
          <TS>{texto}</TS>
        </p>
      </div>
      <ColumnasCotizar
        principal={<AsistenteCotizar servicio={servicio} />}
        lado={[<ComoFunciona key="como" />, <Consejos key="consejos" consejos={consejos} />, <PlaticaTalleres key="platica" />]}
        abajo={<PagasProtegido estirar={false} />}
      />
    </div>
  )
}

function Consejos({ consejos }: { consejos: Consejo[] }) {
  return (
    <div className="rounded-[18px] border border-[#E7E4DC] bg-[#F7F6F2] p-6">
      <h2 className="m-0 text-[17px] font-bold text-[#142033]"><TS>Lo que conviene saber</TS></h2>
      <ul className="m-0 mt-3 grid gap-2.5 pl-5 text-[14.5px] leading-relaxed text-[#40403A]">
        {consejos.map((c, i) => (
          <li key={i}>
            <TS>{c.texto}</TS>
            {c.liga && (
              <>
                {" "}
                <LocalizedClientLink href={c.liga.href} className="font-semibold text-[#B34D07] underline underline-offset-2">
                  <TS>{c.liga.texto}</TS>
                </LocalizedClientLink>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Dic 2026 (Vlado): la plática con los talleres es dentro de HETNA, no por WhatsApp */
export function PlaticaTalleres({ larga }: { larga?: boolean }) {
  if (!larga)
    return (
      <p className="m-0 rounded-[18px] border border-[#E7E4DC] bg-white px-5 py-4 text-[14.5px] leading-relaxed text-[#40403A]" data-testid="platica-talleres">
        <b className="text-[#142033]"><TS>Platicas con los talleres aquí en HETNA:</TS></b>{" "}
        <TS>te hacen sus preguntas en la plataforma y contestas desde tu correo, sin dar tu teléfono.</TS>
      </p>
    )
  return (
    <div className="flex flex-col gap-2 rounded-[18px] border border-[#E7E4DC] bg-white p-6" data-testid="platica-talleres">
      <h2 className="m-0 text-[17px] font-bold text-[#142033]"><TS>Platicas con los talleres aquí en HETNA</TS></h2>
      <p className="m-0 text-[14.5px] leading-relaxed text-[#40403A]">
        <TS>Los talleres te hacen sus preguntas dentro de la plataforma y tú contestas desde la liga que te llega por correo. No tienes que dar tu teléfono a nadie.</TS>
      </p>
      <p className="m-0 text-[14.5px] leading-relaxed text-[#40403A]">
        <TS>Cuando eliges una propuesta, sigues la plática con ese taller en tu pedido: dudas, avances y entrega, todo en un solo lugar.</TS>
      </p>
    </div>
  )
}

const PASOS = [
  "Contesta unas preguntas sencillas con dibujos, o sube tu archivo. No necesitas saber de máquinas ni materiales.",
  `Los talleres verificados de HETNA te escriben aquí y te mandan su propuesta con precio (las primeras en ${PLAZO_PRIMERA_RESPUESTA}).`,
  "Comparas, eliges y pagas dentro de HETNA. El taller que hace tu trabajo te factura.",
]

/** Los 3 pasos de pedir precio (también en las guías /cnc/*, junto a su calculadora). */
export function ComoFunciona() {
  return (
    <div className="rounded-[18px] border border-[#E7E4DC] bg-white p-6">
      <h2 className="m-0 text-[17px] font-bold text-[#142033]"><TS>Cómo funciona</TS></h2>
      <ol className="m-0 mt-4 grid list-none gap-3 p-0">
        {PASOS.map((p, i) => (
          <li key={i} className="flex gap-3 text-[14.5px] leading-relaxed text-[#40403A]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FDEEE1] text-[13px] font-bold text-[#B34D07]">{i + 1}</span>
            <span><TS>{p}</TS></span>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Tarjeta verde de pago protegido. Con `estirar` ocupa lo que sobra de la columna en computadora. */
export function PagasProtegido({ estirar = true }: { estirar?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 rounded-[18px] bg-[#EEF7F0] p-6 ${estirar ? "lg:flex-1 lg:justify-between" : ""}`}>
      <h2 className="m-0 text-[17px] font-bold text-[#17633A]"><TS>Pagas protegido</TS></h2>
      <p className="m-0 text-[14.5px] leading-relaxed text-[#2F4A38]">
        <TS>Pagas dentro de HETNA y el taller empieza cuando tu pago está confirmado. Pedir propuestas no te compromete a nada: si ninguna propuesta te convence, no pagas.</TS>
      </p>
      <ul className="m-0 grid list-none gap-2.5 p-0" data-testid="garantias-cotizador">
        {GARANTIAS.map((g) => (
          <li key={g} className="flex gap-2.5 text-[14.5px] leading-snug text-[#2F4A38]">
            <span aria-hidden className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#17633A] text-[11px] font-bold text-white">✓</span>
            <span><TS>{g}</TS></span>
          </li>
        ))}
      </ul>
      <LocalizedClientLink href="/talleres" className="mt-auto self-start text-[14.5px] font-semibold text-[#17633A] underline underline-offset-2">
        <TS>Ver los talleres verificados →</TS>
      </LocalizedClientLink>
    </div>
  )
}
