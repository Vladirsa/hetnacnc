import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CREDITOS_MODELO_IA, PRECIO_CREDITO_MXN, precioCreditosTexto } from "@/lib/hetna/precio-credito"

// Precios públicos de los créditos (ronda 5, dic 2026): "Ayuda · Comprar
// créditos" llevaba directo al login. Los paquetes son los mismos que vende
// el API (packages/api/src/lib/creditos-compra.ts → PAQUETES).
const metadataEs: Metadata = {
  alternates: { canonical: "https://hetnacnc.com/mx/creditos" },
  title: "Precios de los créditos HETNA",
  description: "Cuánto cuesta un crédito HETNA, los paquetes y qué herramientas los usan.",
}

const PAQUETES = [
  { nombre: "Prueba", pagados: 5, regalo: 0 },
  { nombre: "Básico", pagados: 10, regalo: 0 },
  { nombre: "Estándar", pagados: 20, regalo: 5 },
  { nombre: "Pro", pagados: 50, regalo: 15 },
]

const USOS = [
  ["Imagen a 3D con IA", `1 modelo gratis al mes; después ${CREDITOS_MODELO_IA} créditos por modelo`],
  ["Diseñador de muebles y Mueble desde una imagen", "Ver en 3D es gratis; descargar archivos cuesta desde 1 crédito"],
  ["Molduras", "1 crédito por descarga"],
  ["Generadores 2D (letreros, cajas, adornos)", "Gratis con tu cuenta, no gastan créditos"],
]

export default function PreciosCreditos() {
  return (
    <PaginaInfo
      etiqueta="Créditos"
      titulo="Precios de los créditos HETNA"
      resumen={`1 crédito = $${PRECIO_CREDITO_MXN} MXN. Se compran en paquetes desde tu cuenta.`}
    >
      <h2>
        <TS>Paquetes</TS>
      </h2>
      <ul>
        {PAQUETES.map((p) => (
          <li key={p.nombre}>
            <strong>
              <TS>{p.nombre}</TS>: {precioCreditosTexto(p.pagados)}
            </strong>{" "}
            · {p.pagados + p.regalo} <TS>créditos</TS>
            {p.regalo > 0 && (
              <>
                {" "}
                (<TS>pagas</TS> {p.pagados} × ${PRECIO_CREDITO_MXN} <TS>y te regalamos</TS> {p.regalo})
              </>
            )}
          </li>
        ))}
      </ul>
      <h2>
        <TS>Qué usa créditos</TS>
      </h2>
      <ul>
        {USOS.map(([h, c]) => (
          <li key={h}>
            <strong>
              <TS>{h}</TS>:
            </strong>{" "}
            <TS>{c}</TS>
          </li>
        ))}
      </ul>
      <p>
        <TS>Para comprar necesitas tu cuenta gratis.</TS>{" "}
        <LocalizedClientLink href="/user/creditos" className="font-semibold underline">
          <TS>Comprar créditos</TS>
        </LocalizedClientLink>
      </p>
    </PaginaInfo>
  )
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
