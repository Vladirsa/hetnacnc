// Ronda 5 de arreglos (dic 2026), área F. Textos en español → inglés para /us.
export const EN_R5_F: Record<string, string> = {
  // Cotizador (landing y vista sin cuenta de herramientas)
  "Ya tengo cuenta: abrir la app": "I have an account: open the app",
  "Solo en tu cotización de muestra": "Only in your sample quote",
  "Sí en la demo; en tu cuenta, sólo en la cotización de muestra": "Yes in the demo; in your account, only in the sample quote",
  "Vista previa sin cuenta.": "Preview without an account.",
  "Prueba todo lo que quieras; para descargar el archivo crea tu cuenta gratis.": "Try everything you want; to download the file, create your free account.",
  "Crea tu cuenta gratis para descargar": "Create your free account to download",
  "es gratis con tu cuenta. Al entrar regresas a esta herramienta; si tu diseño no se guarda, vuelve a poner tus medidas.":
    "is free with your account. After signing in you come back to this tool; if your design isn't saved, enter your measurements again.",
  "Seguir probando": "Keep trying",
  // CAM 2D
  "Probar con una pieza de ejemplo": "Try a sample part",
  "Calcular y ver la trayectoria es gratis y sin cuenta. Descargar el G-code pide tu cuenta gratis: 5 programas al mes.":
    "Calculating and viewing the toolpath is free, no account needed. Downloading the G-code requires your free account: 5 programs a month.",
  "Entra a tu cuenta para descargar. Este programa es de 4 o 5 ejes: se descarga con el plan Industrial. Con la cuenta gratis bajas 5 programas al mes de 2D y 3D (3 ejes).":
    "Sign in to download. This is a 4- or 5-axis program: it downloads with the Industrial plan. The free account gives you 5 programs a month in 2D and 3D (3-axis).",
  // Visores
  "arrastra para girar · pellizca para acercar": "drag to rotate · pinch to zoom",
  "pellizca para acercar · arrastra para mover": "pinch to zoom · drag to pan",
  "Arrastra para girar · pellizca para acercar": "Drag to rotate · pinch to zoom",
  "Arrastra para rotar; acerca con la rueda del mouse o pellizcando.": "Drag to rotate; zoom with the mouse wheel or by pinching.",
  // Diseñador de muebles
  "Las piezas van a tope. Los barrenos de la cara salen en el archivo con su diámetro y profundidad (los marcados «abajo» se hacen volteando la pieza). Los del canto van marcados en la orilla y se hacen con taladro y guía.":
    "Parts are butt-jointed. Face holes come in the file with their diameter and depth (those marked “bottom” are drilled with the part flipped). Edge holes are marked on the edge and drilled with a drill and jig.",
  "Los barrenos de la cara van en el archivo. Los del canto se hacen con taladro y guía: van marcados en la orilla de cada pieza.":
    "Face holes are in the file. Edge holes are drilled with a drill and jig: they're marked on the edge of each part.",
}

export const REGLAS_R5_F: [RegExp, string][] = [
  [/^Listo: «(.+)» ya está en el editor 3D\. Cambia material, puertas o repisas, o baja a ver las piezas\.$/, "Done: “$1” is now in the 3D editor. Change material, doors or shelves, or scroll down to see the parts."],
  [/^Fondo total con puertas y frentes\. El cuerpo mide (\d+) mm de fondo\.$/, "Total depth including doors and fronts. The body is $1 mm deep."],
  [/^El fondo que eliges \((\d+) mm\) es el del cuerpo: costados y piso miden eso\. Arriba dice (\d+) mm porque las puertas y frentes suman su grueso al frente\.$/, "The depth you choose ($1 mm) is the body's: sides and bottom measure that. The top says $2 mm because doors and fronts add their thickness at the front."],
]
