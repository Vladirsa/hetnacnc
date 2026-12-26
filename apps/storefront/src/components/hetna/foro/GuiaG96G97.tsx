// Guía debajo del tema «Torno CNC: ¿cuándo usar G96 y cuándo G97?» (26 dic 2026).
// Search Console, 5 semanas: «g97 cnc», «g96 y g97 cnc», «g96 cnc» en la primera
// página y 0 clics; el tema sólo traía cuatro renglones. Aquí va lo que se busca:
// qué hace cada uno, la fórmula, un programa que corre en el simulador y los errores.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { DIAMETROS_EJEMPLO, PROGRAMA_G96_G97, TOPE_EJEMPLO, VC_EJEMPLO, rpmDe } from "@/lib/seo/g96-g97"

export const SLUG_G96_G97 = "torno-cnc-cuando-usar-g96-y-cuando-g97"

const COMPARA: [string, string, string][] = [
  ["Qué deja fijo", "La velocidad de corte", "Las RPM del husillo"],
  ["La S se escribe en", "m/min (pies/min en pulgadas)", "RPM"],
  ["Ejemplo", "G96 S180 M3", "G97 S900 M3"],
  ["Úsalo para", "Careado, cilindrado, perfiles y ranurado", "Roscado, barrenado al centro y machueleado"],
  ["Cuidado con", "Pon antes el tope G50 S…", "Escribe siempre su propia S"],
]

const ERRORES = [
  "Usar G96 sin tope: al acercarse al centro el torno sube hasta su máximo de RPM. Pon G50 S… antes.",
  "Roscar con G96: las RPM cambian con el diámetro entre pasadas y la rosca puede salir mal. Rosca con G97.",
  "Pasar a G97 sin S: el torno puede quedarse con las últimas RPM. Escribe G97 S… en el mismo renglón.",
  "Confundir las unidades: G96 S180 son 180 m/min; G97 S180 son 180 RPM.",
]

const celda = "border-b border-[#EEECE6] px-2 py-2 align-top text-[13.5px] sm:px-3 sm:text-[14px] text-[#23231F]"

export function GuiaG96G97() {
  return (
    <section aria-labelledby="guia-g96-g97" className="flex flex-col gap-5 rounded-[16px] border border-[#E7E4DC] bg-white p-5 sm:p-6">
      <div>
        <h2 id="guia-g96-g97" className="m-0 text-[20px] font-bold text-[#1B1B18]"><TS>G96 y G97 en el torno CNC: qué hace cada uno</TS></h2>
        <p className="m-0 mt-2 text-[15px] leading-relaxed text-[#23231F]">
          <TS>G97 deja fijas las RPM. G96 deja fija la velocidad de corte: el torno sube las RPM conforme baja el diámetro.</TS>
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="text-[14px] text-[#142033]">
              <th scope="col" className="border-b-2 border-[#142033] px-2 py-2 sm:px-3"><span className="sr-only"><TS>Comparación</TS></span></th>
              <th scope="col" className="border-b-2 border-[#142033] px-2 py-2 sm:px-3">G96</th>
              <th scope="col" className="border-b-2 border-[#142033] px-2 py-2 sm:px-3">G97</th>
            </tr>
          </thead>
          <tbody>
            {COMPARA.map(([que, a, b]) => (
              <tr key={que}>
                <th scope="row" className={`${celda} font-semibold`}><TS>{que}</TS></th>
                <td className={celda}><TS>{a}</TS></td>
                <td className={celda}><TS>{b}</TS></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="m-0 text-[17px] font-bold text-[#1B1B18]"><TS>Fórmula de las RPM y por qué hace falta G50</TS></h3>
        <p className="m-0 mt-2 text-[15px] leading-relaxed text-[#23231F]">
          <TS>RPM = 1000 × velocidad de corte ÷ (3.1416 × diámetro en mm). Con G96 S180 y un tope de G50 S2500:</TS>
        </p>
        <ul className="m-0 mt-2 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
          {DIAMETROS_EJEMPLO.map((d) => {
            const n = rpmDe(VC_EJEMPLO, d)
            return (
              <li key={d} className="rounded-[10px] bg-[#FAF9F6] px-3 py-2 text-[14px] text-[#23231F]">
                <span className="block text-[12.5px] text-[#6B6A63]">Ø {d} mm</span>
                <b>{Math.min(n, TOPE_EJEMPLO).toLocaleString("es-MX")} RPM</b>
                {n > TOPE_EJEMPLO ? <span className="block text-[12.5px] text-[#B34D07]"><TS>tope</TS> ({n.toLocaleString("es-MX")})</span> : null}
              </li>
            )
          })}
        </ul>
        <p className="m-0 mt-2 text-[14px] text-[#44433D]">
          <TS>En Fanuc y Haas el tope se escribe con G50 S…; en otros controles puede ser G92 S… o LIMS (Siemens). Revisa el manual del tuyo.</TS>
        </p>
      </div>

      <div>
        <h3 className="m-0 text-[17px] font-bold text-[#1B1B18]"><TS>Programa de ejemplo con G96, G97 y G50</TS></h3>
        <pre className="m-0 mt-2 overflow-x-auto rounded-[12px] bg-[#142033] p-4 text-[13.5px] leading-relaxed text-white"><code>{PROGRAMA_G96_G97}</code></pre>
        <p className="m-0 mt-2 text-[14px] text-[#44433D]">
          <TS>Es para practicar, con barra de 40 mm. Ajusta velocidades, avances y herramientas a tu máquina antes de usarlo.</TS>
        </p>
        <LocalizedClientLink href="/cam/simulador?maquina=torno" className="mt-3 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#C2560A] px-5 text-[14.5px] font-semibold text-white hover:bg-[#A84A08]">
          <TS>Probarlo gratis en el simulador de torno</TS>
        </LocalizedClientLink>
      </div>

      <div>
        <h3 className="m-0 text-[17px] font-bold text-[#1B1B18]"><TS>Errores comunes</TS></h3>
        <ul className="m-0 mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-[#23231F]">
          {ERRORES.map((e) => <li key={e}><TS>{e}</TS></li>)}
        </ul>
      </div>
    </section>
  )
}
