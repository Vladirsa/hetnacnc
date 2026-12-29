// Un libro de Excel (.xlsx) sencillo armado en el navegador: hojas con encabezado, anchos, formatos
// y fórmulas. Un .xlsx es un ZIP con XML adentro; con esto basta y no se carga otra librería.
import { strToU8, zipSync } from "fflate"

/** Una fórmula va con su resultado, para que se vea bien aunque el programa no la recalcule. */
export type Celda = string | number | null | { f: string; v: number }
export type Estilo = "texto" | "entero" | "decimal" | "pesos" | "encabezado" | "titulo" | "total" | "nota"
export type Fila = { celdas: Celda[]; estilo?: Estilo }
export type HojaExcel = { nombre: string; anchos: number[]; /** formato de cada columna */ formatos: Estilo[]; filas: Fila[]; /** renglón (desde 1) del encabezado: se queda fijo al bajar */ encabezado: number }

const ESTILOS: Estilo[] = ["texto", "entero", "decimal", "pesos", "encabezado", "titulo", "total", "nota"]
// los caracteres de control no se permiten en XML: un nombre pegado de otro lado puede traerlos
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
export const columna = (i: number): string => (i >= 26 ? columna(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26))

function hojaXml(h: HojaExcel): string {
  const filas = h.filas.map((fila, r) => {
    const celdas = fila.celdas.map((c, i) => {
      const suelto = typeof c === "string" ? "texto" : h.formatos[i] ?? "texto"
      const s = ESTILOS.indexOf(fila.estilo === "total" ? "total" : fila.estilo ?? suelto), ref = `${columna(i)}${r + 1}`
      if (c === null || c === "") return fila.estilo === "total" ? `<c r="${ref}" s="${s}"/>` : ""
      if (typeof c === "string") return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(c)}</t></is></c>`
      if (typeof c === "number") return `<c r="${ref}" s="${s}"><v>${c}</v></c>`
      return `<c r="${ref}" s="${s}"><f>${xml(c.f)}</f><v>${c.v}</v></c>`
    })
    return `<row r="${r + 1}">${celdas.join("")}</row>`
  })
  const fijo = h.encabezado, ult = columna(h.anchos.length - 1)
  const datos = h.filas.length > fijo ? `<autoFilter ref="A${fijo}:${ult}${h.filas.length}"/>` : ""
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="${fijo}" topLeftCell="A${fijo + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${h.anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${filas.join("")}</sheetData>${h.nombre === "Costos" ? "" : datos}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`
}

const ESTILOS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF5E5C55"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFB34D07"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFAF6EF"/></patternFill></fill></fills>
<borders count="2"><border/><border><left/><right/><top style="thin"><color rgb="FFB34D07"/></top><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1" indent="1" horizontal="left"/></xf><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

export function libroExcel(hojas: HojaExcel[]): Uint8Array {
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", paq = "http://schemas.openxmlformats.org/package/2006"
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const archivos: Record<string, string> = {
    "[Content_Types].xml": `${cab}<Types xmlns="${paq}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${cab}<Relationships xmlns="${paq}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${cab}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`,
    "xl/_rels/workbook.xml.rels": `${cab}<Relationships xmlns="${paq}/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${hojas.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": ESTILOS_XML,
  }
  hojas.forEach((h, i) => (archivos[`xl/worksheets/sheet${i + 1}.xml`] = hojaXml(h)))
  return zipSync(Object.fromEntries(Object.entries(archivos).map(([k, v]) => [k, strToU8(v)])), { level: 6 })
}
