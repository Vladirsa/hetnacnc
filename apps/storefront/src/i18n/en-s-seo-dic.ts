// Guía de G96/G97 del foro, talleres por municipio y guías por ciudad (26 dic 2026).
// Sólo en el servidor (diccionario-servidor.ts).
export const EN_S_SEO_DIC: Record<string, string> = {
  "Talleres CNC por municipio": "CNC shops by municipality",
  "Router CNC y carpintería": "CNC router and woodworking",
  "Talleres y empresas en": "Shops and companies in",
  "Entra a su perfil para ver qué hacen y pedirles cotización.": "Open their profile to see what they do and ask for a quote.",
  "G96 y G97 en torno CNC: qué son, ejemplo y tope G50": "G96 and G97 on a CNC lathe: meaning, example and G50 limit",
  "G97 deja fijas las RPM: roscado y barrenado. G96 mantiene la velocidad de corte (m/min): careado y cilindrado. Con fórmula, programa de ejemplo y el tope G50.":
    "G97 holds the RPM: threading and drilling. G96 holds the cutting speed (m/min): facing and turning. With formula, sample program and the G50 limit.",
  "G96 y G97 en el torno CNC: qué hace cada uno": "G96 and G97 on a CNC lathe: what each one does",
  "G97 deja fijas las RPM. G96 deja fija la velocidad de corte: el torno sube las RPM conforme baja el diámetro.":
    "G97 holds the RPM. G96 holds the cutting speed: the lathe raises the RPM as the diameter gets smaller.",
  "Comparación": "Comparison",
  "Qué deja fijo": "What it holds",
  "La velocidad de corte": "The cutting speed",
  "Las RPM del husillo": "The spindle RPM",
  "La S se escribe en": "S is given in",
  "m/min (pies/min en pulgadas)": "m/min (ft/min in inch mode)",
  "Ejemplo": "Example",
  "Úsalo para": "Use it for",
  "Careado, cilindrado, perfiles y ranurado": "Facing, turning, profiles and grooving",
  "Roscado, barrenado al centro y machueleado": "Threading, center drilling and tapping",
  "Cuidado con": "Watch out for",
  "Pon antes el tope G50 S…": "Set the G50 S… limit first",
  "Escribe siempre su propia S": "Always give it its own S",
  "Fórmula de las RPM y por qué hace falta G50": "RPM formula and why you need G50",
  "RPM = 1000 × velocidad de corte ÷ (3.1416 × diámetro en mm). Con G96 S180 y un tope de G50 S2500:":
    "RPM = 1000 × cutting speed ÷ (3.1416 × diameter in mm). With G96 S180 and a G50 S2500 limit:",
  "tope": "limit",
  "En Fanuc y Haas el tope se escribe con G50 S…; en otros controles puede ser G92 S… o LIMS (Siemens). Revisa el manual del tuyo.":
    "On Fanuc and Haas the limit is written as G50 S…; on other controls it may be G92 S… or LIMS (Siemens). Check your manual.",
  "Programa de ejemplo con G96, G97 y G50": "Sample program with G96, G97 and G50",
  "Es para practicar, con barra de 40 mm. Ajusta velocidades, avances y herramientas a tu máquina antes de usarlo.":
    "It is for practice, with a 40 mm bar. Adjust speeds, feeds and tools to your machine before using it.",
  "Probarlo gratis en el simulador de torno": "Try it free in the lathe simulator",
  "Errores comunes": "Common mistakes",
  "Usar G96 sin tope: al acercarse al centro el torno sube hasta su máximo de RPM. Pon G50 S… antes.":
    "Using G96 without a limit: near the center the lathe climbs to its maximum RPM. Set G50 S… first.",
  "Roscar con G96: las RPM cambian con el diámetro entre pasadas y la rosca puede salir mal. Rosca con G97.":
    "Threading with G96: the RPM change with the diameter between passes and the thread can come out wrong. Thread with G97.",
  "Pasar a G97 sin S: el torno puede quedarse con las últimas RPM. Escribe G97 S… en el mismo renglón.":
    "Switching to G97 without S: the lathe may keep the last RPM. Write G97 S… on the same line.",
  "Confundir las unidades: G96 S180 son 180 m/min; G97 S180 son 180 RPM.": "Mixing up the units: G96 S180 is 180 m/min; G97 S180 is 180 RPM.",
}

export const REGLAS_S_SEO_DIC: [RegExp, string][] = [
  [/^(\d+) talleres y empresas en (.+), y más con envío a (.+)\.$/, "$1 shops and companies in $2, plus more that ship to $3."],
  [/^(\d+) talleres y empresas de corte láser en (.+)\. Sube tu archivo o una foto con medidas y compara precios gratis\. MDF de 3 a 9 mm\.$/, "$1 laser cutting shops and companies in $2. Upload your file or a photo with dimensions and compare prices for free. 3 to 9 mm MDF."],
  [/^Corte láser con envío a (.+)\. Sube tu archivo o una foto con medidas y compara precios gratis\. MDF de 3 a 9 mm\.$/, "Laser cutting shipped to $1. Upload your file or a photo with dimensions and compare prices for free. 3 to 9 mm MDF."],
  [/^Router CNC y carpintería en (.+) →$/, "CNC router and woodworking in $1 →"],
  [/^¿Cuántos talleres CNC hay en (.+)\?$/, "How many CNC shops are there in $1?"],
  [/^¿Qué servicios CNC hay en (.+)\?$/, "What CNC services are available in $1?"],
  [/^¿Cómo pido cotización a un taller CNC en (.+)\?$/, "How do I ask a CNC shop in $1 for a quote?"],
  [/^¿Puedo pedir a un taller de otro estado y que me lo envíe a (.+)\?$/, "Can I order from a shop in another state and have it shipped to $1?"],
  [/^1 (taller|empresa)$/, "1 company"],
  [/^(\d+) talleres$/, "$1 shops"],
  [/^(\d+) empresas$/, "$1 companies"],
  [/^Compara (\d+) talleres CNC de corte láser, router, plasma y maquinado en (.+)\. Una sola solicitud, propuestas con precio y tiempo de entrega\. Gratis\.$/, "Compare $1 CNC shops for laser cutting, router, plasma and machining in $2. One request, quotes with price and lead time. Free."],
  [/^CNC en (.+): (\d+) talleres de maquinado, láser y router$/, "CNC in $1: $2 machining, laser and router shops"],
]
