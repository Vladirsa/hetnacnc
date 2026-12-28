// El formulario de una caja en inglés (/us).
//
// El servicio (infra/cajas) entrega todo en español, pero el nombre interno de
// cada parámetro y de cada opción viene en inglés de origen («FingerJoint_width»,
// «loop»): de ahí se arma la etiqueta. Los tipos de canto y las ayudas de los
// parámetros comunes se traducen aquí; una ayuda sin traducción no se muestra
// (nunca se deja una frase en español en la página en inglés).
//
// Sólo servidor: el navegador recibe el esquema ya en inglés.
import type { ArgCajas, EsquemaCajas, GeneradorCajas } from "./cajas"
import { CAJAS_EN, ETIQUETAS_CAJA } from "./cajas-textos"

/** Nombre y descripción en inglés; `nombreEs` guarda el que lee el taller. */
export const cajaEnIngles = <G extends GeneradorCajas>(g: G): G & { nombreEs?: string } => {
  const t = CAJAS_EN[g.id]
  return t ? { ...g, nombre: t[0], descripcion: t[1], nombreEs: g.nombre } : g
}
export const tieneIngles = (id: string) => Object.hasOwn(CAJAS_EN, id)

// ── Etiquetas ──────────────────────────────────────────────────────────────
const ETIQUETAS: Record<string, string> = {
  x: "Width (x)", y: "Depth (y)", h: "Height (h)", hi: "Inner height", sx: "Widths (x)", sy: "Depths (y)", sh: "Heights",
  thickness: "Material thickness", burn: "Kerf (cut compensation)", outside: "Outside dimensions", tabs: "Holding tabs",
  spacing: "Spacing between parts", inner_corners: "Inner corners", top_edge: "Top edge", bottom_edge: "Bottom edge",
  vertical_edges: "Vertical joints", n: "Quantity", num: "Number of holes", canNum: "Number of cans", date: "Engrave the date", glass_h: "Glass height", glass_w: "Glass width", frame_w: "Frame width", matting_h: "Matting height", matting_w: "Matting width", coin_showcase_h: "Coin window height", LockScrewExtraFeetScewDiameter: "Lock screw extra feet screw diameter", include2by2heddle: "Include 2 by 2 heddle", d_head: "Screw head diameter", d_shaft: "Screw shaft diameter", id: "Identifier", max_random: "Maximum random holes", margin_s: "Margin (sides)", margin_t: "Margin (top)", tri_angle: "Triangle angle", gen_pads: "Generate pads", top2_enable: "Second top plate", led_enable: "LED cutouts", diode_enable: "Diode cutouts", pcb_mount_enable: "PCB mounts", hotswap_enable: "Hot-swap sockets", height_pcb: "PCB height", hole_dist_edge: "Hole distance to edge", x_front: "Front width", x_back: "Back width",
 d: "Diameter", r: "Radius", m: "Modulus", z: "Height (z)",
  surroundingspaces: "Spaces at the ends", play: "Play (clearance)", finger: "Finger width", space: "Space between fingers",
  bottom_lip: "Bottom lip", edge_width: "Edge width", extra_length: "Extra length", stretch: "Stretch", hp: "Width in HP",
  ru_count: "Height in rack units", dpercentage1: "Diameter percentage 1", dpercentage2: "Diameter percentage 2",
  gh: "Glass height", gw: "Glass width", fw: "Frame width", hole_dD: "Mounting hole (shaft:head)", r_hole: "Hole radius",
  l_depth: "Laptop depth", l_thickness: "Laptop thickness", splitlid: "Split lid", insideout: "Inside out",
  casejoinery: "Joined case", hexhead: "Hex head", sbcs: "Number of boards", sunteeth: "Sun gear teeth",
  planetteeth: "Planet gear teeth", deltateeth: "Teeth difference between stages", maxplanets: "Maximum number of planets",
  amount_gores: "Number of segments", tab_angle_rad: "Tab angle (radians)", FontSize: "Font size",
  shelves_n: "Shelves per column", unit_d: "Unit depth", unit_h: "Unit height", unit_w: "Unit widths", countx: "Count in x",
  county: "Count in y", numx: "Number in x", numy: "Number in y", nx: "Number in x", ny: "Number in y", deepz: "Depth (z)",
  guide_fudge: "Guide clearance", minspace: "Minimum space", modulus: "Module", plexiglass_thicknes: "Plexiglass thickness",
  coin_d: "Coin diameter", pad_radius: "Pad radius", lugs: "Lugs", wiggle: "Clearance between layers",
}
// Palabras que el motor escribe pegadas («screwholesize»)
const PEGADAS: Record<string, string> = {
  candiameter: "can diameter", canheight: "can height", cornersize: "corner size", cutlength: "cut length", dhole: "hole diameter",
  bottomheight: "bottom height", braceheight: "brace height", blocksize: "block size", edgetype: "edge type", extraheight: "extra height",
  fingerhole: "finger hole", fingerholes: "finger holes", firsthole: "first hole", flutediameter: "flute diameter", fontsize: "text height",
  frameheight: "frame height", framewidth: "frame width", frontheight: "front height", fronttop: "front top", handleclearance: "handle clearance",
  handlelength: "handle length", hexpattern: "hex pattern", hingestrength: "hinge strength", holediameter: "hole diameter", holedist: "hole distance",
  holedistance: "hole distance", holeincrement: "hole increment", hookheight: "hook height", includeheddle: "include heddle",
  include2by2heddle: "include 2 by 2 heddle", includediamondheddle: "include diamond heddle", includeframe: "include frame", includeneedles: "include needles",
  latchsize: "latch size", lidheight: "lid height", maxheight: "maximum height", minheight: "minimum height", numshuttles: "number of shuttles",
  openingdirection: "opening direction", outerframelength: "outer frame length", outsidemounts: "outside mounts", pinlength: "pin length",
  pinspacing: "pin spacing", pinwidth: "pin width", polediameter: "pole diameter", rampheight: "ramp height", screenholesize: "screen hole size",
  screwhead: "screw head", screwheadheight: "screw head height", screwholes: "screw holes", screwholesize: "screw hole size", serrationangle: "serration angle",
  shaftwidth: "shaft width", sharpcorners: "sharp corners", sideedges: "side edges", slotheight: "slot height", slotlength: "slot length",
  slotwidth: "slot width", tooldiameter: "tool diameter", tophole: "top hole", verticaltextoffset: "vertical text offset", viewingwidth: "viewing width",
  wallpieces: "wall pieces", walltype: "wall system", warpspacing: "warp spacing", warpthreads: "warp threads", lidtopper: "lid topper",
  backwall: "back wall", combpins: "comb pins", backplate: "back plate", ubeam: "U-beam", flipswitch: "flip switch", hotswap: "hot-swap", cherrymx: "Cherry MX",
  num: "number of", dist: "distance", diam: "diameter", mag: "magnet", bot: "bottom", pcb: "PCB", led: "LED", leds: "LEDs", netusb: "network/USB", max: "maximum", min: "minimum", d: "diameter",
}
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** «FingerJoint_extra_length» → ["FingerJoint", "extra_length"]; sin grupo → ["", nombre] */
const separa = (n: string): [string, string] => {
  const m = n.match(/^([A-Z][A-Za-z]+|fillHoles)_(.+)$/)
  return m ? [m[1], m[2]] : ["", n]
}
const palabras = (s: string) =>
  s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").replace(/_/g, " ").trim().split(/\s+/)
    .map((p) => PEGADAS[p.toLowerCase()] ?? (/^[A-Z]{2,}/.test(p) ? p : p.toLowerCase())).join(" ")

export const etiquetaEnIngles = (nombre: string) => {
  const [grupo, corto] = separa(nombre)
  // «FrenchCleat_spacing» es la distancia entre colgadores, no la separación de las piezas
  if (grupo && corto === "spacing") return "Spacing"
  return ETIQUETAS[corto] ?? mayuscula(palabras(corto))
}

// ── Grupos ─────────────────────────────────────────────────────────────────
const GRUPOS: Record<string, string> = {
  FingerJoint: "Finger joints", Stackable: "Stackable edges", Flex: "Living hinge", Wall: "Plain wall edges", SlatWall: "Slatwall edges",
  DinRail: "DIN rail edges", FrenchCleat: "French cleat edges", Skadis: "Skadis edges", Lid: "Lid", Mounting: "Mounting edge", Hinge: "Hinges and pins",
  DoveTail: "Dovetail joints", SlideOnLid: "Sliding lid", HandleEdge: "Handle edge", Click: "Snap-on lid", CabinetHinge: "Cabinet hinges",
  RoundedTriangleEdge: "Rounded triangle edge", ChestHinge: "Chest hinges", Grooved: "Grooved edge", fillHoles: "Hole pattern", Gear: "Rack and pinion edge",
  Grip: "Grip edge", FingerHoleEdge: "Finger hole edge", Slot: "Divider slots", Notch: "Divider notches", Divider: "Dividers",
}
const GRUPOS_ES: [RegExp, string][] = [
  [/^Material y corte$/, "Material and cutting"],
  [/^Cubierta frontal del kamishibai/, "Front cover"],
  [/^Agujeros de bisagra/, "Hinge holes for the three-panel cover"],
  [/^Parámetros de los tornillos/, "Assembly screws"],
  [/^Bloqueo de la placa difusora/, "Diffuser plate lock"],
  [/^Opciones de la parte trasera/, "Back side options"],
  [/^Etiquetas de los compartimentos/, "Compartment labels"],
]

// ── Cantos ─────────────────────────────────────────────────────────────────
const CANTOS: Record<string, string> = {
  F: "Finger joint (opposite side)", h: "Edge with parallel finger holes", s: "Stackable (bottom, finger holes)", e: "Straight edge", S: "Stackable (top)",
  "Š": "Stackable edge with finger holes (top)", f: "Finger joint", c: "Snap-on (bottom side)", E: "Straight edge (moved out by the thickness)",
  i: "Straight edge with hinge eye", k: "Straight edge with hinge eye (both ends)", v: "Edge with cabinet hinges for a 90° lid", L: "Sliding lid edge (box back)",
  t: "Triangle for a handle", G: "Edge with pear-shaped mounting holes", y: "Handle, for example for a drawer", Y: "Handle with parallel finger holes",
  "š": "Stackable feet (bottom)", C: "Snap-on (top)", d: "Dovetail joint", D: "Dovetail joint (opposite side)", g: "Wavy edge, useful as a grip", I: "Edge with hinge pin",
  j: "Straight edge with hinge eye (other end)", J: "Edge with hinge pin (other end)", K: "Edge with hinge pin (both ends)", l: "Sliding lid edge (back)",
  m: "Sliding lid edge (left)", M: "Sliding lid edge (box left)", n: "Sliding lid edge (right)", N: "Sliding lid edge (box right)", o: "Edge with chest hinge",
  O: "Edge with chest hinge (other end)", p: "Edge with chest hinge", P: "Edge with chest hinge (other end)", q: "Edge with pins for a chest hinge", Q: "Edge opposite a chest hinge",
  R: "Rack (and pinion) edge", u: "Edge with cabinet hinges", U: "Edge with cabinet hinges, top", V: "Edge with cabinet hinges, 90° lid",
}
const OPCIONES: Record<string, string> = {
  backarc: "back arc", hbar: "horizontal bars", vbar: "vertical bars", overthetop: "over the top", ontop: "on top", odds: "every other one", everythird: "every third",
  dinrail: "DIN rail", softarc: "soft arc", widebox: "wide box", tuckbox: "tuck box", flatbrim: "flat with brim", flatfang: "flat with fangs", long_doublerounded: "long double rounded",
}
const opcionEnIngles = (a: ArgCajas, o: { valor: string; nombre: string }) => {
  const v = String(o.valor)
  if (a.tipo === "borde") return CANTOS[v] ? `${v} ${CANTOS[v]}` : v
  return OPCIONES[v] ?? v.replace(/_/g, " ")
}

// ── Ayudas ─────────────────────────────────────────────────────────────────
const GROSOR = "(multiples of thickness)"
const AYUDAS: Record<string, string> = {
  thickness: "thickness of the material (in mm)", spacing: "space around the parts (multiples of thickness)", inner_corners: "style of the inner corners",
  burn: "cut compensation in mm (higher values give a tighter fit)", tabs: "width of the tabs that hold the parts in place (in mm)",
  outside: "treat the sizes as outside dimensions", x: "width in mm", y: "depth in mm", h: "height in mm", sx: "sections from left to right in mm",
  sy: "sections from back to front in mm", sh: "sections from bottom to top in mm", top_edge: "edge type for the top edge", bottom_edge: "edge type for the bottom edge",
  hi: "height of the inner walls in mm (zero to match the outer walls)", walltype: "type of wall system to attach to", latchsize: `size of the latch ${GROSOR}`,
  lidheight: "height of the lid in mm", radius: "corner radius in mm",
  FingerJoint_width: `width of the finger holes ${GROSOR}`, FingerJoint_surroundingspaces: "space at the start and end, in multiples of the normal space",
  FingerJoint_style: "style of the fingers", FingerJoint_space: `space between fingers ${GROSOR}`, FingerJoint_play: `extra space so the fingers slide in and out ${GROSOR}`,
  FingerJoint_finger: `width of the fingers ${GROSOR}`, FingerJoint_extra_length: `extra material to sand off burn marks ${GROSOR}`,
  FingerJoint_edge_width: `space below the holes of an edge with finger holes ${GROSOR}`, FingerJoint_bottom_lip: `height of the bottom lip, only for edges with finger holes ${GROSOR}`,
  Stackable_width: `width of the feet ${GROSOR}`, Stackable_height: `height of the feet ${GROSOR}`, Stackable_angle: "inside angle of the feet",
  Stackable_holedistance: `distance from the finger holes to the bottom edge ${GROSOR}`, Stackable_bottom_stabilizers: `height of the strips glued inside the bottom edges ${GROSOR}`,
  Flex_width: `width of the pattern along the cuts ${GROSOR}`, Flex_stretch: "how much shorter the flexible part should be", Flex_distance: `width of the pattern across the cuts ${GROSOR}`,
  Flex_connection: `width of the gaps between cuts ${GROSOR}`,
  Lid_style: "type of lid", Lid_play: `play when sliding the lid ${GROSOR}`, Lid_height: `height of the brim ${GROSOR}`, Lid_handle: "type of handle", Lid_handle_height: `height of the handle ${GROSOR}`,
  DoveTail_angle: "how much the fingers widen (-80 to 80)", DoveTail_depth: `how far the dovetails stick out ${GROSOR}`, DoveTail_radius: `radius on the four corners ${GROSOR}`,
  DoveTail_size: `from the middle of one dovetail to the middle of the next ${GROSOR}`,
  Mounting_num: "number of mounting holes", Mounting_side: "side of the box", Mounting_style: "edge style", Mounting_d_shaft: "shaft diameter of the mounting screw (in mm)", Mounting_d_head: "head diameter of the mounting screw (in mm)",
}

/** El esquema completo en inglés; los valores que se mandan al servicio no cambian. */
export function esquemaEnIngles(e: EsquemaCajas): EsquemaCajas {
  if (!tieneIngles(e.id)) return e
  const caja = cajaEnIngles(e)
  const usados = new Map<string, number>()
  const titulo = (g: EsquemaCajas["grupos"][number]) => {
    const fijo = GRUPOS_ES.find(([re]) => re.test(g.titulo))?.[1]
    const prefijos = new Set(g.args.map((a) => separa(a.nombre)[0]))
    const unico = prefijos.size === 1 ? [...prefijos][0] : ""
    const base = fijo ?? (unico ? (GRUPOS[unico] ?? mayuscula(palabras(unico))) : `${caja.nombre} settings`)
    // el formulario usa el título como llave: no se puede repetir
    const n = (usados.get(base) ?? 0) + 1
    usados.set(base, n)
    return n > 1 ? `${base} (${n})` : base
  }
  return {
    ...caja,
    grupos: e.grupos.map((g) => ({
      titulo: titulo(g),
      args: g.args.map((a) => ({
        ...a,
        etiqueta: ETIQUETAS_CAJA[e.id]?.[a.nombre]?.[1] ?? etiquetaEnIngles(a.nombre),
        // la ayuda general no aplica cuando en esta caja la medida es otra cosa
        ayuda: ETIQUETAS_CAJA[e.id]?.[a.nombre] ? "" : (AYUDAS[a.nombre] ?? ""),
        opciones: a.opciones && a.opciones.map((o) => ({ ...o, nombre: opcionEnIngles(a, o) })),
      })),
    })),
  }
}
