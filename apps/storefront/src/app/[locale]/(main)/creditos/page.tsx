import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import { obtenerTipoCambio } from "@/lib/moneda/tipo-cambio"
import { LEYENDA_COBRO_MXN, esLocaleUsd, soloUsd } from "@/lib/moneda/formato"
import { CREDITOS_IMAGEN_MUEBLE, CREDITOS_MODELO_IA, MAX_CREDITOS_DESCARGA_MUEBLE, PIEZAS_POR_CREDITO_DESCARGA, PRECIO_CREDITO_MXN, precioCreditosTexto } from "@/lib/hetna/precio-credito"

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
  ["Diseñador de muebles", `Ver y editar en 3D es gratis con tu cuenta; bajar los archivos cuesta 1 crédito por cada ${PIEZAS_POR_CREDITO_DESCARGA} piezas (máximo ${MAX_CREDITOS_DESCARGA_MUEBLE})`],
  ["Mueble desde una imagen", `Leer la imagen con IA: ${CREDITOS_IMAGEN_MUEBLE} créditos (se regresan si no sirve); bajar los archivos, igual que el diseñador de muebles`],
  ["Molduras", "1 crédito por descarga"],
  ["Generadores 2D (letreros, cajas, adornos)", "Gratis, sin cuenta; no gastan créditos"],
]

export default async function PreciosCreditos({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const tc = esLocaleUsd(locale) ? await obtenerTipoCambio() : null
  const usd = (mxn: number) => soloUsd(mxn, locale, tc)
  // Sin sesión, /user/creditos manda a /login sin regresar: entra por /login con
  // volver (si ya hay sesión, /login redirige directo) y el paquete para el aviso.
  // Ronda 9 (Irene): quien compra créditos por primera vez no tiene cuenta;
  // ahora entra por /register (con sesión, /register redirige directo a volver).
  const comprar = (paquete?: string) =>
    `/${locale}/register?volver=${encodeURIComponent(`/${locale}/user/creditos`)}${paquete ? `&paquete=${encodeURIComponent(paquete)}` : ""}`
  return (
    <PaginaInfo
      etiqueta="Créditos"
      titulo="Precios de los créditos HETNA"
      resumen={`1 crédito = $${PRECIO_CREDITO_MXN} MXN. Se compran en paquetes desde tu cuenta.`}
    >
      <h2>
        <TS>Paquetes</TS>
      </h2>
      {tc && esLocaleUsd(locale) && (
        <p className="text-[13px] text-[#6B6A63]">
          {LEYENDA_COBRO_MXN} 1 USD = {tc.mxnPorUsd.toFixed(2)} MXN.
        </p>
      )}
      <ul>
        {PAQUETES.map((p) => (
          <li key={p.nombre}>
            <strong>
              <TS>{p.nombre}</TS>: {precioCreditosTexto(p.pagados)}{usd(p.pagados * PRECIO_CREDITO_MXN) && ` (≈ ${usd(p.pagados * PRECIO_CREDITO_MXN)} USD)`}
            </strong>{" "}
            · {p.pagados + p.regalo} <TS>créditos</TS>
            {p.regalo > 0 && (
              <>
                {" "}
                (<TS>pagas</TS> {p.pagados} × ${PRECIO_CREDITO_MXN} <TS>y te regalamos</TS> {p.regalo})
              </>
            )}{" "}
            · <a href={comprar(p.nombre)} className="font-semibold underline" data-testid="comprar-paquete">
              <TS>Comprar este paquete</TS>
            </a>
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
        <a href={comprar()} className="font-semibold underline">
          <TS>Comprar créditos</TS>
        </a>
      </p>
    </PaginaInfo>
  )
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
