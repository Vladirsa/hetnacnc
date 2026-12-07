// Ronda 5 de arreglos (dic 2026), área E (cotizador público). Textos en español → inglés para /us.
export const EN_R5_E: Record<string, string> = {
  "Maquinado CNC (metal)": "CNC machining (metal)",
  "Fresado de piezas de aluminio o acero en centro de maquinado o torno": "Milling of aluminum or steel parts on a machining center or lathe",
  "El maquinado (fresado de metal) no tiene precio al instante: pide propuestas a talleres.": "Machining (metal milling) has no instant price: request proposals from shops.",
  "Depende del material en barra o placa, la tolerancia y las operaciones. Manda tu plano (PDF, DWG o STEP) y los talleres con centro de maquinado o torno te cotizan.":
    "It depends on the bar or plate material, the tolerance and the operations. Send your drawing (PDF, DWG or STEP) and shops with a machining center or lathe will quote it.",
  "El maquinado (fresado de metal) no tiene precio al instante: pide propuestas a talleres. Manda tu plano en PDF, DWG o STEP con material y tolerancia.":
    "Machining (metal milling) has no instant price: request proposals from shops. Send your drawing as PDF, DWG or STEP with material and tolerance.",
  "Pedir propuestas de maquinado": "Request machining proposals",
  "Pide propuestas de maquinado": "Request machining proposals",
  "¿Dudas? Escríbenos por WhatsApp": "Questions? Message us on WhatsApp",
  "¿Plano en PDF o DWG? Da las medidas a mano y súbelo en la solicitud (siguiente paso).": "Drawing in PDF or DWG? Enter the size by hand and upload it in the request (next step).",
  "¿Plano en PDF o DWG? Captura las medidas y súbelo al pedir precio formal.": "Drawing in PDF or DWG? Enter the size and upload it when you request a formal price.",
  "Tus datos ya van puestos; confirma dónde estás y para cuándo lo necesitas.": "Your details are already filled in; confirm where you are and when you need it.",
  "Tus datos ya van puestos; sube tu plano si lo tienes y confirma dónde estás.": "Your details are already filled in; upload your drawing if you have it and confirm where you are.",
  "Pieza a la medida": "Custom part",
  "Pieza maquinada": "Machined part",
  "Corte láser de fibra (metal)": "Fiber laser cutting (metal)",
  "¿Prefieres WhatsApp? Escríbenos con tus medidas": "Prefer WhatsApp? Message us with your sizes",
  "Pon al menos 1 pieza.": "Enter at least 1 piece.",
  "Necesito factura (CFDI)": "I need an invoice (CFDI)",
  "La emite el taller que haga tu trabajo; así cotiza con IVA.": "The shop that does your job issues it, so it quotes with VAT.",
  "RFC (opcional)": "RFC tax ID (optional)",
  "Razón social (opcional)": "Legal name (optional)",
  ". La emite el taller que haga tu trabajo.": ". The shop that does your job issues it.",
  "Elegiste el": "You chose",
  "(día/mes/año)": "(day/month/year)",
  "Cuéntanos qué necesitas y sube tu plano o fotos: los talleres de la red te mandan propuestas durante": "Tell us what you need and upload your drawing or photos: shops in the network send you proposals for",
  "1 pza": "1 pc",
  "sólo 3D": "3D only",
}

export const REGLAS_R5_E: [RegExp, string][] = [
  [/^(\d+) pzas$/, "$1 pcs"],
  [/^\(dejando (\d+) cm de orilla y (\d+) mm entre piezas para la herramienta\)$/, "(leaving $1 cm of edge and $2 mm between parts for the tool)"],
  [/^Caben (\d+) por hoja de (.+) \(dejando (\d+) cm de orilla y (\d+) mm entre piezas para la herramienta\) · tu pedido usa (.+)$/, "$1 fit per $2 sheet (leaving $3 cm of edge and $4 mm between parts for the tool) · your order uses $5"],
  [/^Cuéntanos qué necesitas y sube tu plano o fotos: los talleres de la red te mandan propuestas durante (\d+) días\. Te llega una liga por correo para compararlas, elegir y pagar dentro de HETNA\.$/, "Tell us what you need and upload your drawing or photos: shops in the network send you proposals for $1 days. You get a link by email to compare them, choose and pay inside HETNA."],
]
