// Textos de las páginas de diseños 2D y sus títulos: sólo en el servidor
export const EN_S_DISENOS2D: Record<string, string> = {
  "Diseños para cortar, a tu medida": "Made-to-measure designs, ready to cut",
  "Elige uno, ponle tu texto y tus medidas, y descarga gratis el DXF, SVG o PDF. Se ajusta al grueso de tu material y a tu máquina.": "Pick one, add your text and measurements, and download the DXF, SVG, or PDF for free. It adjusts to your material thickness and your machine.",
  "Se ajusta al grueso de tu material y a la holgura de tu máquina. Descargar el DXF, SVG o PDF es gratis.": "It adjusts to your material thickness and your machine's clearance. Downloading the DXF, SVG, or PDF is free.",
  "Lo que puedes cambiar": "What you can change",
  "Sale para:": "Works with:",
  "¿No tienes máquina? Un taller de HETNA te lo corta: pídele precio →": "No machine? A HETNA shop can cut it for you: ask for a price →",
  "Ver todos los diseños 2D →": "See all 2D designs →",
  "Más de": "More from",
  "Diseños 2D a tu medida": "Made-to-measure 2D designs",
  "Letreros, exhibidores, señales, herrería, juegos, recuerdos y más: pon tu texto y tus medidas y descarga el DXF.": "Signs, displays, metalwork, games, favors, and more: add your text and measurements and download the DXF.",
  "Diseños para láser, router y plasma a tu medida (DXF gratis)": "Made-to-measure designs for laser, router, and plasma (free DXF)",
  "Un catálogo de diseños que se arman solos con tus datos: elige uno, escribe tu texto, pon tus medidas y el grueso de tu material, y sale con sus uniones a la medida. Descarga gratis el DXF, SVG o PDF para láser, router o plasma.": "A catalog of designs that build themselves from your details: pick one, type your text, enter your measurements and material thickness, and it comes out with joints made to fit. Download the DXF, SVG, or PDF for laser, router, or plasma for free.",
  "Diseños para láser, router y plasma que se ajustan a tu texto, medidas y material: letreros, exhibidores, herrería, juegos y recuerdos. DXF gratis.": "Laser, router, and plasma designs that adjust to your text, size, and material: signs, displays, metalwork, games, and favors. Free DXF.",
}
export const REGLAS_S_DISENOS2D: [RegExp, string][] = [
  [/^(.+): DXF y SVG gratis a tu medida$/, "⟪$1⟫: free made-to-measure DXF and SVG"],
  [/^(.+?\.) Ponle tu texto y tus medidas y descarga gratis el DXF, SVG o PDF para cortar\.$/, "⟪$1⟫ Add your text and measurements and download the DXF, SVG, or PDF for free, ready to cut."],
]
