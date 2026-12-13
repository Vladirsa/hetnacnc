// Ronda 20 (Diego, Sam): textos de /us que seguían en español en licencias,
// ficha de diseño, calculadora, cotizador, servicios y CAM.
export const EN_R20_C: Record<string, string> = {
  // Quiénes somos en viñetas
  "Cuando pagas dentro de hetnacnc.com, el pago queda registrado y protegido.": "When you pay inside hetnacnc.com, the payment is recorded and protected.",
  "Si pagas a HETNA, HETNA lo guarda y lo libera al taller cuando confirmas que te llegó bien.": "If you pay HETNA, HETNA holds it and releases it to the shop once you confirm it arrived fine.",
  "Si pagas directo a la cuenta del taller conectada a HETNA, el dinero llega al taller en el momento y aplican las reglas de la cláusula 6 de los Términos.": "If you pay directly to the shop's account connected to HETNA, the money reaches the shop right away and the rules in clause 6 of the Terms apply.",
  "Los talleres aliados fabrican, envían y resuelven las devoluciones; HETNA intermedia, revisa la evidencia y, si no se ponen de acuerdo, decide.": "Partner shops make, ship and handle returns; HETNA mediates, reviews the evidence and, if they can't agree, decides.",
  "La factura (CFDI) no la emite HETNA: la emite el taller que te vende o fabrica.": "HETNA doesn't issue the invoice (CFDI): the shop that sells or makes your order does.",
  "Al tocar «Todo bien, liberar pago» confirmas que llegó completo y en buen estado: después solo queda la garantía.": "By tapping «All good, release payment» you confirm that it arrived complete and in good condition: after that, only the warranty remains.",
  "País": "Country",
  "Tus máquinas (router, láser…) *": "Your machines (router, laser…) *",
  "¿Qué máquinas tienes? (router, láser, plasma, fibra, torno, 3D…)": "Which machines do you have? (router, laser, plasma, fiber, lathe, 3D…)",
  "Enlaces útiles": "Useful links",
  "Ver la tienda": "View the shop",
  "Buscar productos": "Search products",
  // Licencias
  "Personal": "Personal",
  "Comercial limitada": "Limited commercial",
  "Comercial ampliada": "Extended commercial",
  "sin límite de piezas": "no part limit",
  "hasta el número de piezas indicado": "up to the stated number of parts",
  "dentro del mismo límite": "within the same limit",
  "Licencia:": "License:",
  // Ficha de diseño
  "No pagas nada: entras con tu cuenta gratis de HETNA.": "You pay nothing: just sign in with your free HETNA account.",
  "visitas": "views",
  "a este producto en los últimos 7 días": "of this product in the last 7 days",
  "Descarga gratis con tu cuenta gratis": "Free download with your free account",
  // Calculadora
  "necesario": "required",
  "opcional": "optional",
  "pulg": "in",
  // Servicios
  "Es algo sencillo": "It's something simple",
  "Ya sé con quién": "I know who I want",
  "Formato": "Format",
  // CAM
  "Laboratorio CAM 3, 4 y 5 ejes": "CAM Lab: 3, 4 and 5 axis",
  "CAM Studio 2D · generador de G-code gratis": "CAM Studio 2D · free G-code generator",
  "CAM Studio 2D de HETNA, generador de G-code gratis para router CNC": "HETNA CAM Studio 2D, free G-code generator for CNC routers",
  // Cotizador y directorio
  "Corte CNC (router)": "CNC cutting (router)",
  "Sólo verificados": "Verified only",
  "Solo verificados": "Verified only",
  "Ver diseños (hay gratis)": "View designs (some are free)",
  "MXN c/u": "MXN each",
  "Descarga inmediata con tu cuenta; hay gratis y de pago": "Instant download with your account; free and paid designs",
  "Archivos gratis o desde $30 y piezas a la medida": "Free files or from MX$30, plus custom-made parts",
}

export const REGLAS_R20_C: [RegExp, string][] = [
  [/^Incluir todo lo de (.+)$/, "Include everything from ⟪$1⟫"],
  [/^(Personal|Comercial limitada|Comercial ampliada) \(hasta ([\d,]+) piezas\)$/, "⟪$1⟫ (up to $2 parts)"],
  [/^([\d.,]+)% de los ([\d.,]+) kW disponibles a ([\d,]+) RPM$/, "$1% of the $2 kW available at $3 RPM"],
  [/^([\d.,]+)% de los ([\d.,]+) W disponibles a ([\d,]+) RPM$/, "$1% of the $2 W available at $3 RPM"],
  [/^([\d.,]+) mm de voladizo, núcleo ≈ ([\d.,]+) mm$/, "$1 mm stick-out, core ≈ $2 mm"],
  [/^Acrílico (\d+) mm$/, "Acrylic $1 mm"],
  [/^Triplay (\d+) mm$/, "Plywood $1 mm"],
  [/^Melamina (\d+) mm$/, "Melamine $1 mm"],
  [/^PVC espumado (\d+) mm$/, "Foam PVC $1 mm"],
  [/^Aluminio (\d+) mm$/, "Aluminum $1 mm"],
  [/^Espuma de alta densidad (\d+) mm$/, "High-density foam $1 mm"],
  [/^Pino (\d+) mm \(tabla\)$/, "Pine $1 mm (board)"],
  [/^Cedro rojo (\d+) mm \(tabla\)$/, "Red cedar $1 mm (board)"],
  [/^Parota (\d+) mm \(tabla\)$/, "Parota $1 mm (board)"],
  [/^Encino (\d+) mm \(tabla\)$/, "Oak $1 mm (board)"],
  [/^Acero cal\. (\d+) \(([\d.]+) mm\)$/, "Steel ga. $1 ($2 mm)"],
]
