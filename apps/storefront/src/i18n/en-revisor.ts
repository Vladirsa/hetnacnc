// Inglés del «Revisor del diseño» y del árbol de estructura de Un mueble (components/hetna/cam/muebles/RevisorDiseno.tsx
// y lib/muebles/revisor.ts). Las frases con números se traducen con reglas.
export const EN_REVISOR: Record<string, string> = {
  "Revisor del diseño": "Design reviewer",
  "Urgente": "Urgent",
  "Conviene revisar": "Worth checking",
  "Sugerencia": "Suggestion",
  "Revisar": "Review",
  "Aplicar": "Apply",
  "Todo en orden: sin sugerencias por ahora.": "All good: no suggestions for now.",
  "Buscando cómo ahorrar tablero…": "Looking for ways to save board…",
  "Hay un problema en el diseño": "There is a problem with the design",
  "Nota del diseño": "Design note",
  "Una pieza no cabe en la hoja": "A part does not fit on the sheet",
  "Piezas que no caben en la hoja": "Parts that do not fit on the sheet",
  "Usar esa hoja": "Use that sheet",
  "Una repisa larga se puede pandear": "A long shelf can sag",
  "Repisas largas se pueden pandear": "Long shelves can sag",
  "Usar tablero de 18 mm": "Use 18 mm board",
  "Puedes ahorrar una hoja": "You can save a sheet",

  // Árbol de estructura (ArbolEstructura.tsx)
  "Estructura del mueble": "Furniture structure",
  "Estructura": "Carcass",
  "Repisas": "Shelves",
  "Puertas y frentes": "Doors and fronts",
  "Fondo y cubierta": "Back and top",
  "Lado izquierdo": "Left side",
  "Lado derecho": "Right side",
  "Frente interior": "Inner front",
  "Trasera": "Back",
  "Cubierta": "Countertop",
}

export const REGLAS_REVISOR: [RegExp, string][] = [
  [/^Cajón (\d+)$/, "Drawer $1"],
  [/^Puedes ahorrar (\d+) hojas$/, "You can save $1 sheets"],
  [/^Bajar (\d+) mm$/, "Lower by $1 mm"],
  [/^No cabe en la hoja elegida: (.+)\. Con la hoja (.+) sí cabe\.$/, "Does not fit on the chosen sheet: $1. It fits on the $2 sheet."],
  [/^No caben en la hoja elegida: (.+)\. Con la hoja (.+) sí cabe\.$/, "They do not fit on the chosen sheet: $1. They fit on the $2 sheet."],
  [/^No cabe en la hoja elegida: (.+)\. Ninguna hoja de la lista la acepta: divide la pieza o usa tablero más grande\.$/, "Does not fit on the chosen sheet: $1. No sheet on the list takes it: split the part or use larger board."],
  [/^No caben en la hoja elegida: (.+)\. Ninguna hoja de la lista la acepta: divide la pieza o usa tablero más grande\.$/, "They do not fit on the chosen sheet: $1. No sheet on the list takes them: split the parts or use larger board."],
  [/^Una repisa mide (\d+) mm de largo y el tablero es de ([\d.]+) mm: con peso se dobla\. Usa tablero de 18 mm o ponle una división en medio\.$/, "A shelf is $1 mm long and the board is $2 mm thick: under load it bends. Use 18 mm board or add a divider in the middle."],
  [/^(\d+) repisas miden más de (\d+) mm \(la más larga, (\d+) mm\) y el tablero es de ([\d.]+) mm: con peso se doblan\. Usa tablero de 18 mm o ponles una división en medio\.$/, "$1 shelves are longer than $2 mm (the longest, $3 mm) and the board is $4 mm thick: under load they bend. Use 18 mm board or add a divider in the middle."],
  [/^Si bajas (\d+) mm el ancho \(de (\d+) a (\d+) mm\) el mueble cabe en (\d+) hojas? en vez de (\d+) hojas?\.$/, "If you lower the width by $1 mm (from $2 to $3 mm) the piece fits on $4 sheet(s) instead of $5."],
  [/^Si bajas (\d+) mm el alto \(de (\d+) a (\d+) mm\) el mueble cabe en (\d+) hojas? en vez de (\d+) hojas?\.$/, "If you lower the height by $1 mm (from $2 to $3 mm) the piece fits on $4 sheet(s) instead of $5."],
  [/^Si bajas (\d+) mm el fondo \(de (\d+) a (\d+) mm\) el mueble cabe en (\d+) hojas? en vez de (\d+) hojas?\.$/, "If you lower the depth by $1 mm (from $2 to $3 mm) the piece fits on $4 sheet(s) instead of $5."],
]
