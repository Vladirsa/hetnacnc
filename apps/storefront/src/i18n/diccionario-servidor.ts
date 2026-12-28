// Diccionario del SERVIDOR: el de todo el sitio (diccionario.ts) más textos que
// sólo se dibujan en el servidor (guías por ciudad, planos, Fabricación,
// programas…). Estos archivos (en-s-*.ts) nunca se mandan al navegador, así la
// página en inglés no carga más JavaScript.
// Lo usa i18n/servidor.ts (traductor, <TS>, traducirDatos, metadata).
import { EN as EN_SITIO, REGLAS as REGLAS_SITIO } from "./diccionario"
import { EN_S, REGLAS_S } from "./en-s"
import { EN_S_IMAGEN3D, REGLAS_S_IMAGEN3D } from "./en-s-imagen3d"
import { EN_S_CELULAR_DRON } from "./en-s-celular-dron"
import { EN_S_DISENOS2D, REGLAS_S_DISENOS2D } from "./en-s-disenos2d"
import { EN_S_PLANOS, REGLAS_S_PLANOS } from "./en-s-planos"
import { EN_S_INDUSTRIAL, REGLAS_S_INDUSTRIAL } from "./en-s-industrial"
import { EN_S_SEO_DIC, REGLAS_S_SEO_DIC } from "./en-s-seo-dic"
import { EN_S_PREGUNTAS } from "@/lib/hetna/preguntas-herramientas"
import { EN_META_A } from "./en-meta-a"
import { EN_META_B } from "./en-meta-b"
import { EN_META_C } from "./en-meta-c"
import { EN_META_D } from "./en-meta-d"
import { EN_META_E } from "./en-meta-e"
import { EN_META_F } from "./en-meta-f"
import { REGLAS_SIN_PRECIO } from "./en-sin-precio"

// Metadata de las páginas (títulos y descripciones para Google): sólo en el servidor
const EN_META = { ...EN_META_A, ...EN_META_B, ...EN_META_C, ...EN_META_D, ...EN_META_E, ...EN_META_F }

export const EN: Record<string, string> = { ...EN_S_PREGUNTAS, ...EN_S_INDUSTRIAL, ...EN_S_PLANOS, ...EN_S_SEO_DIC, ...EN_S, ...EN_S_IMAGEN3D, ...EN_S_CELULAR_DRON, ...EN_S_DISENOS2D, ...EN_META, ...EN_SITIO }
export const REGLAS: [RegExp, string][] = [...REGLAS_S_INDUSTRIAL, ...REGLAS_S_DISENOS2D, ...REGLAS_SITIO, ...REGLAS_S, ...REGLAS_S_IMAGEN3D, ...REGLAS_SIN_PRECIO, ...REGLAS_S_PLANOS, ...REGLAS_S_SEO_DIC]
