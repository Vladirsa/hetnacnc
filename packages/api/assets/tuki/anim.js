// Animación de Tuki (videos para niños). Dibuja un cuadro a partir de la escena y del
// tiempo: no guarda nada entre cuadros, así cualquier cuadro sale igual siempre.
// Lo abre Chrome en el servidor (src/lib/fabrica/tuki.ts). Escena:
// personaje: { id, color, accesorio } (sin él, Tuki como siempre)
// { dur, voz, lugar, accion, objetos: [{ id, efecto }], letrero, voltea, entra, reto, cierre, boca: [0..1 por cuadro] }
// vertical: true dibuja a 1080×1920 (cortos): titular arriba y remate al final
const W = 1920, H = 1080, PISO = 890, OUT = "#17324a", TAU = Math.PI * 2
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k
const seg = (t, a, b) => cl((t - a) / (b - a)), suave = (k) => k * k * (3 - 2 * k)
const rebote = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + Math.pow(2, -9 * k) * Math.sin(((k * 9 - 0.75) * TAU) / 3))
const rnd = (n) => { const x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x) }
let c

// ---- trazos
const trazo = (lw = 8, col = OUT) => { c.lineWidth = lw; c.strokeStyle = col; c.lineJoin = c.lineCap = "round"; c.stroke() }
const pinta = (col, lw = 8) => { c.fillStyle = col; c.fill(); if (lw) trazo(lw) }
const elip = (x, y, a, b = a, r = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b), r, 0, TAU) }
const rr = (x, y, w, h, r = 10) => { c.beginPath(); c.roundRect(x, y, w, h, r) }
const poli = (...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath() }
const linea = (lw, col, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); trazo(lw, col) }
const svg = (d, col, lw = 8) => { const p = new Path2D(d); if (col) { c.fillStyle = col; c.fill(p) } if (lw) { c.lineWidth = lw; c.strokeStyle = OUT; c.lineJoin = c.lineCap = "round"; c.stroke(p) } }
const en = (x, y, f, s = 1, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); f(); c.restore() }
const cielo = (a, b, y0 = 0, y1 = H) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(-60, -60, W + 120, H + 120) }
const estrella = (r, n = 5, k = 0.48) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * k : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q) } c.closePath() }
const nube = (x, y, s) => en(x, y, () => { for (const [a, b, r] of [[0, 0, 60], [65, 10, 46], [-62, 12, 42], [25, -28, 48]]) { elip(a, b, r, r * 0.8); pinta("rgba(255,255,255,.95)", 0) } }, s)
const engrane = (r, n = 8) => { for (let i = 0; i < n; i++) en(0, 0, () => { rr(-r * 0.2, -r, r * 0.4, r * 0.5, 5); pinta("#90a4ae", 7) }, 1, (i * TAU) / n); elip(0, 0, r * 0.74); pinta("#b0bec5"); elip(0, 0, r * 0.26); pinta("#fff3dc") }
const ojos = (x, y, r, d = 30) => { for (const l of [0, 1]) { elip(x + l * d, y, r); pinta("#fff", 5); elip(x + l * d + r * 0.2, y, r * 0.45); pinta(OUT, 0) } }

// ---- objetos: centrados en 0,0 y de unos 240 de lado
const O = {
  tornillo: () => { rr(-26, -60, 52, 180, 12); pinta("#aeb9c4"); for (let i = 0; i < 6; i++) linea(7, OUT, -26, -22 + i * 24, 26, -36 + i * 24); rr(-68, -118, 136, 62, 14); pinta("#d4dde5") },
  engrane: () => engrane(118),
  iman: () => { svg("M-100-110V10A100 100 0 0 0 100 10V-110H40V8A40 40 0 0 1-40 8V-110Z", "#ef5350"); rr(-100, -118, 60, 52, 4); pinta("#eceff1"); rr(40, -118, 60, 52, 4); pinta("#eceff1") },
  foco: () => { elip(0, -30, 88); pinta("#ffe082"); linea(7, "#f57c00", -28, -10, -12, -44, 0, -14, 12, -44, 28, -10); rr(-40, 54, 80, 62, 12); pinta("#90a4ae"); linea(6, OUT, -40, 76, 40, 76); linea(6, OUT, -40, 96, 40, 96) },
  pila: () => { rr(-28, -122, 56, 30, 8); pinta("#cfd8dc"); rr(-64, -96, 128, 216, 18); pinta("#37474f"); rr(-64, -96, 128, 74, 18); pinta("#ffb300"); linea(12, "#fff", -22, 48, 22, 48); linea(12, "#fff", 0, 26, 0, 70) },
  rayo: () => svg("M20-122-72 20H-8L-32 122 76-28H8L48-122Z", "#ffd23f"),
  globo: (t) => { svg("M0 60Q-14 92 6 122", null); svg("M-14 62H14L0 44Z", "#e53935"); elip(0, -34, 82, 92); pinta("#ff5252"); elip(-30, -72, 16, 26, 0.5); pinta("rgba(255,255,255,.6)", 0) },
  balon: () => { elip(0, 0, 112); pinta("#fff"); poli(0, -40, 38, -12, 24, 34, -24, 34, -38, -12); pinta(OUT, 6); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 - Math.PI / 2; linea(7, OUT, Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a) * 82, Math.sin(a) * 82); elip(Math.cos(a) * 98, Math.sin(a) * 98, 13); pinta(OUT, 0) } },
  moneda: () => { elip(0, 0, 112); pinta("#ffca28"); elip(0, 0, 84); trazo(7, "#f57f17"); estrella(52); pinta("#fff3c4", 6) },
  helado: () => { poli(-66, -6, 66, -6, 0, 122); pinta("#e0a458"); linea(5, "#a8692a", -40, 6, 14, 92); linea(5, "#a8692a", 40, 6, -14, 92); elip(-34, -36, 46); pinta("#ff8fb1"); elip(34, -36, 46); pinta("#8bdbc5"); elip(0, -82, 46); pinta("#fff3dc"); elip(8, -124, 13); pinta("#e53935", 6) },
  dulce: () => { poli(-60, 0, -122, -46, -112, 46); pinta("#ffd54f"); poli(60, 0, 122, -46, 112, 46); pinta("#ffd54f"); elip(0, 0, 70); pinta("#ff6f91"); c.save(); elip(0, 0, 66); c.clip(); for (const x of [-60, 0, 60]) linea(18, "rgba(255,255,255,.75)", x - 34, 76, x + 34, -76); c.restore() },
  pizza: () => { svg("M-108-70Q0-122 108-70L0 122Z", "#ffd54f"); svg("M-112-66Q0-126 112-66L98-40Q0-92-98-40Z", "#d88b3c"); for (const [x, y] of [[-34, -26], [32, -18], [0, 34]]) { elip(x, y, 21); pinta("#e53935", 6) } },
  celular: () => { rr(-66, -122, 132, 244, 24); pinta("#37474f"); rr(-52, -98, 104, 186, 8); pinta("#6fd3fa", 5); elip(0, 104, 9); pinta("#fff", 0); en(0, -6, () => { estrella(34); pinta("#ffd23f", 6) }) },
  control: () => { svg("M-70-62H70C118-62 132 20 118 70 106 104 74 84 48 42H-48C-74 84-106 104-118 70-132 20-118-62-70-62Z", "#7e57c2"); linea(17, "#fff", -92, -8, -44, -8); linea(17, "#fff", -68, -32, -68, 16); for (const [x, y, k] of [[68, -32, "#ffd23f"], [92, -8, "#ef5350"], [44, -8, "#4fc3f7"], [68, 16, "#66bb6a"]]) { elip(x, y, 12); pinta(k, 5) } },
  dinosaurio: (t) => { svg("M-120 60Q-90 0-44-10-36-70 6-78 6-122 56-122 118-122 118-84 118-50 58-50 60 20 30 62L36 116H2L-6 74H-34L-38 116H-70L-72 58Q-96 80-120 60Z", "#66bb6a"); elip(64, -92, 11); pinta("#fff", 5); elip(67, -92, 5); pinta(OUT, 0); linea(6, OUT, 74, -66, 112, -70); linea(12, "#388e3c", 44, -14, 66, -2 + Math.sin(t * 9) * 8); for (const [x, y] of [[-20, 6], [6, -30], [-52, 34]]) { elip(x, y, 10); pinta("#388e3c", 0) } },
  hueso: () => en(0, 0, () => { linea(56, OUT, -70, 0, 70, 0); for (const x of [-1, 1]) for (const y of [-1, 1]) { elip(x * 88, y * 25, 31); pinta("#fff8e1") } linea(40, "#fff8e1", -82, 0, 82, 0) }, 1, -0.5),
  volcan: (t) => { for (let i = 0; i < 9; i++) { const b = (t * 0.7 + i / 9) % 1; elip((rnd(i) - 0.5) * 170 * b, -60 - Math.sin(b * Math.PI) * 90, 15 * (1 - b) + 5); pinta(i % 2 ? "#ff7043" : "#ffca28", 4) } svg("M-122 120-42-56H42L122 120Z", "#8d6e63"); svg("M-44-56H44L56-24Q38 22 26-14 14 44-4-10-22 34-34-12-48 6-56-24Z", "#ff5722") },
  tiburon: (t) => { svg(`M-122 ${-44 + Math.sin(t * 7) * 12}L-84 0-122 ${48 + Math.sin(t * 7) * 12}-68 16Q20 74 112 8 60-58-20-44L6-104-52-40-70-14Z`, "#78909c"); svg("M-30 40Q40 58 98 14 60 26-30 40Z", "#eceff1", 0); elip(66, -10, 8); pinta(OUT, 0); for (let i = 0; i < 4; i++) { poli(54 + i * 10, 24 - i * 2, 62 + i * 10, 22 - i * 2, 58 + i * 10, 35 - i * 2); pinta("#fff", 3) } },
  pez: (t) => { poli(-60, 0, -118, -46 + Math.sin(t * 9) * 10, -118, 46 + Math.sin(t * 9) * 10); pinta("#ff8a3d"); elip(8, 0, 92, 62); pinta("#ffb74d"); linea(16, "#fff", 6, -52, 6, 52); elip(58, -12, 12); pinta("#fff", 5); elip(61, -12, 5); pinta(OUT, 0) },
  planeta: () => { elip(0, 0, 82); pinta("#ffa726"); c.save(); elip(0, 0, 78); c.clip(); for (const y of [-40, 0, 40]) linea(15, "#ef7d1a", -90, y + 8, 90, y - 8); c.restore(); c.save(); c.rotate(-0.3); c.beginPath(); c.ellipse(0, 0, 128, 34, 0, -0.35, Math.PI + 0.35); trazo(24, OUT); c.beginPath(); c.ellipse(0, 0, 128, 34, 0, -0.35, Math.PI + 0.35); trazo(12, "#ffe0b2"); c.restore() },
  tierra: () => { elip(0, 0, 112); pinta("#42a5f5"); c.save(); elip(0, 0, 108); c.clip(); svg("M-70-90Q-10-110-20-60 10-40-20-20-10 20-40 60-70 40-60 0-110-20-70-90Z", "#66bb6a", 6); svg("M30-50Q90-70 110-10 100 50 50 60 20 30 40 0 10-20 30-50Z", "#66bb6a", 6); c.restore(); elip(-42, -58, 18, 10, -0.6); pinta("rgba(255,255,255,.6)", 0) },
  luna: () => { elip(0, 0, 108); pinta("#eceff1"); for (const [x, y, r] of [[-36, -34, 24], [38, 10, 30], [-22, 48, 17], [36, -58, 13]]) { elip(x, y, r); pinta("#cfd8dc", 5) } },
  sol: (t) => { for (let i = 0; i < 12; i++) en(0, 0, () => { rr(-9, -122, 18, 34, 8); pinta("#ffb300", 5) }, 1, t * 0.4 + (i * TAU) / 12); elip(0, 0, 76); pinta("#ffd23f"); ojos(-16, -10, 11, 32); c.beginPath(); c.arc(0, 12, 26, 0.3, Math.PI - 0.3); trazo(7) },
  cohete: (t) => { poli(-24, 70, 24, 70, 0, 122 + Math.sin(t * 30) * 18); pinta("#ff9800"); svg("M-40 20-84 82-38 74ZM40 20 84 82 38 74Z", "#ef5350"); svg("M0-124Q58-60 42 74H-42Q-58-60 0-124Z", "#eceff1"); svg("M0-124Q34-88 42-52H-42Q-34-88 0-124Z", "#ef5350"); elip(0, -14, 25); pinta("#6fd3fa") },
  avion: () => { poli(-108, -8, -122, -72, -86, -72, -54, -8); pinta("#ef5350"); svg("M-112-12H66Q122-8 122 20 118 44 66 44H-70Q-108 34-112-12Z", "#eceff1"); poli(-20, 20, 34, 20, -26, 98, -58, 98); pinta("#4fc3f7"); for (let i = 0; i < 4; i++) { elip(-46 + i * 34, 4, 9); pinta("#6fd3fa", 5) } svg("M74-8Q104-6 108 10H74Z", "#6fd3fa", 6) },
  barco: () => { rr(-14, -122, 40, 52, 5); pinta("#ff7043"); rr(-54, -76, 118, 72, 8); pinta("#fff"); for (const x of [-28, 5, 38]) { elip(x, -42, 11); pinta("#6fd3fa", 5) } svg("M-122-6H122L90 78H-80Z", "#35557f"); svg("M-94 40H104L90 78H-80Z", "#d84343") },
  tren: (t) => { rr(-116, -86, 92, 146, 10); pinta("#ef5350"); rr(-98, -66, 56, 50, 6); pinta("#6fd3fa", 6); rr(-26, -30, 128, 90, 16); pinta("#42a5f5"); rr(54, -84, 34, 56, 6); pinta("#37474f"); for (let i = 0; i < 4; i++) { const b = (t * 0.8 + i / 4) % 1; elip(71 - b * 50, -94 - b * 60, 9 + b * 18); pinta(`rgba(255,255,255,${0.9 * (1 - b)})`, 0) } poli(100, 60, 124, 88, 80, 88); pinta("#ffca28"); for (const x of [-78, -8, 58]) en(x, 82, () => { elip(0, 0, 32); pinta("#546e7a"); linea(6, "#eceff1", -20, 0, 20, 0); linea(6, "#eceff1", 0, -20, 0, 20) }, 1, t * 5) },
  carro: (t) => { svg("M-66-22-36-78H40L78-22Z", "#6fd3fa"); linea(8, OUT, 2, -78, 2, -22); svg("M-118-24H96Q122-20 122 40H-122V0Q-122-24-118-24Z", "#ffca28"); elip(108, 4, 10); pinta("#fff", 5); for (const x of [-64, 66]) en(x, 46, () => { elip(0, 0, 35); pinta("#37474f"); elip(0, 0, 14); pinta("#eceff1", 5); linea(5, OUT, 0, 0, 13, 0) }, 1, t * 6) },
  bicicleta: (t) => { for (const x of [-72, 72]) en(x, 48, () => { elip(0, 0, 58); trazo(12); for (let i = 0; i < 4; i++) linea(4, "#78909c", -52 * Math.cos((i * TAU) / 8), -52 * Math.sin((i * TAU) / 8), 52 * Math.cos((i * TAU) / 8), 52 * Math.sin((i * TAU) / 8)) }, 1, t * 4); linea(14, "#ef5350", -72, 48, -26, -42, 48, -42, 4, 48, -72, 48); linea(14, "#ef5350", -30, -52, 4, 48); linea(14, "#ef5350", 72, 48, 42, -76); linea(12, OUT, 42, -78, 74, -84); linea(18, OUT, -52, -58, -10, -58) },
  montana_rusa: (t) => { for (let i = 0; i < 6; i++) linea(7, "#90a4ae", -110 + i * 44, 118, -110 + i * 44, [24, -30, -88, -52, 20, 52][i]); const f = (k) => [-122 + k * 244, 40 * Math.cos(k * 6.4 + 0.1) - 34 + (k > 0.5 ? (k - 0.5) * 90 : 0)]; c.beginPath(); for (let k = 0; k <= 1.001; k += 0.04) c.lineTo(...f(k)); trazo(18); c.beginPath(); for (let k = 0; k <= 1.001; k += 0.04) c.lineTo(...f(k)); trazo(8, "#ef5350"); const k = (t * 0.35) % 0.9, a = f(k), b = f(k + 0.04); en(a[0], a[1], () => { rr(-30, -42, 60, 34, 10); pinta("#42a5f5"); elip(-10, -50, 12); pinta("#ffd23f", 5); elip(16, -50, 12); pinta("#ff8a65", 5) }, 1, Math.atan2(b[1] - a[1], b[0] - a[0])) },
  puente: () => { linea(6, "#78909c", -122, 30, -60, -88, 0, 14, 60, -88, 122, 30); for (const x of [-60, 60]) { rr(x - 14, -100, 28, 218, 6); pinta("#ef7d1a") } for (const x of [-34, -16, 16, 34]) linea(5, "#78909c", x, 34, x, 10 - Math.abs(Math.abs(x) - 8) * 1.3); rr(-124, 32, 248, 26, 6); pinta("#90a4ae") },
  triangulo: () => { poli(0, -92, 104, 88, -104, 88); trazo(38); poli(0, -92, 104, 88, -104, 88); trazo(22, "#ff9636"); for (const [x, y] of [[0, -92], [104, 88], [-104, 88]]) { elip(x, y, 18); pinta("#ffd23f", 6) } },
  cuadrado: (t) => { const d = Math.sin(t * 2) * 26, p = [-92 + d, -92, 92 + d, -92, 92, 92, -92, 92]; poli(...p); trazo(38); poli(...p); trazo(22, "#4fc3f7"); for (let i = 0; i < 8; i += 2) { elip(p[i], p[i + 1], 18); pinta("#ffd23f", 6) } },
  elevador: (t) => { rr(-86, -122, 172, 244, 8); pinta("#cfd8dc"); const y = Math.sin(t * 1.1) * 48; linea(7, OUT, 0, -118, 0, y - 56); rr(-54, y - 56, 108, 112, 8); pinta("#ffca28"); linea(6, OUT, 0, y - 56, 0, y + 56); elip(0, -118, 15); pinta("#90a4ae", 6) },
  hielo: () => { svg("M-88-50-30-92H92L36-50Z", "#e1f5fe"); svg("M36-50 92-92V34L36 86Z", "#81d4fa"); rr(-88, -50, 124, 136, 8); pinta("#b3e5fc"); linea(9, "#fff", -62, -22, -62, 24) },
  gota: () => { svg("M0-120Q88-10 78 44A78 78 0 0 1-78 44Q-88-10 0-120Z", "#4fc3f7"); elip(-32, 42, 13, 26, 0.3); pinta("rgba(255,255,255,.65)", 0) },
  fuego: (t) => { const k = Math.sin(t * 13) * 10; svg(`M${k}-120Q92-30 78 46A78 74 0 0 1-78 46Q-82 4-44-34-34-4-18-8-32-70 ${k}-120Z`, "#ff7043"); svg(`M${-k / 2}-34Q46 20 40 62A40 40 0 0 1-40 62Q-42 24 ${-k / 2}-34Z`, "#ffd23f", 6) },
  lupa: () => { linea(40, OUT, 40, 40, 100, 100); linea(24, "#8d5524", 44, 44, 100, 100); elip(-22, -22, 82); pinta("rgba(190,232,255,.75)", 18); elip(-52, -54, 14, 26, 0.7); pinta("rgba(255,255,255,.9)", 0) },
  corazon: (t) => en(0, 0, () => svg("M0 108C-150 4-108-104-46-100-14-98 0-68 0-68S14-98 46-100C108-104 150 4 0 108Z", "#ff5252"), 1 + Math.max(0, Math.sin(t * 7)) * 0.08),
  cerebro: () => { svg("M-8 84C-50 104-88 84-86 48-124 34-122-14-92-30-94-74-52-94-26-80-14-98 14-98 26-80 52-94 94-74 92-30 122-14 124 34 86 48 88 84 50 104 8 84Z", "#ff9eb5"); linea(7, OUT, 0, -84, 0, 82); svg("M-60-40Q-30-50-34-14M-70 24Q-40 10-30 40M60-40Q30-50 34-14M70 24Q40 10 30 40", null, 7) },
  germen: (t) => { for (let i = 0; i < 9; i++) { const a = (i * TAU) / 9 + Math.sin(t * 3) * 0.1; linea(13, OUT, Math.cos(a) * 70, Math.sin(a) * 70, Math.cos(a) * 104, Math.sin(a) * 104); elip(Math.cos(a) * 108, Math.sin(a) * 108, 11); pinta("#aed581", 5) } elip(0, 0, 80); pinta("#8bc34a"); ojos(-24, -14, 19, 48); c.beginPath(); c.arc(0, 48, 24, Math.PI + 0.4, -0.4); trazo(7) },
  inodoro: () => { rr(-84, -118, 70, 110, 10); pinta("#fff"); elip(-50, -90, 8); pinta("#4fc3f7", 5); svg("M-60-10H96Q92 52 34 66L44 118H-44L-34 60Q-60 40-60-10Z", "#fff"); rr(-66, -26, 168, 24, 12); pinta("#e3f2fd") },
  satelite: (t) => en(0, 0, () => { for (const x of [-1, 1]) { linea(10, OUT, x * 34, 0, x * 56, 0); rr(x > 0 ? 54 : -122, -36, 68, 72, 5); pinta("#42a5f5"); linea(5, OUT, x * 88, -36, x * 88, 36) } rr(-36, -46, 72, 92, 10); pinta("#cfd8dc"); linea(8, OUT, 0, -46, 0, -76); svg("M-34-104Q0-52 34-104Z", "#ffca28"); for (let i = 0; i < 2; i++) { const b = (t * 0.9 + i / 2) % 1; c.beginPath(); c.arc(0, 50, 14 + b * 52, 0.8, Math.PI - 0.8); trazo(7, `rgba(255,152,0,${1 - b})`) } }, 1, Math.sin(t * 1.5) * 0.08),
  extraterrestre: (t) => { for (const x of [-1, 1]) { linea(9, OUT, x * 26, -84, x * 46, -112); elip(x * 48, -114, 10); pinta("#ffca28", 5) } svg("M-34 30H34L46 118H-46Z", "#66bb6a"); linea(16, "#66bb6a", 40, 56, 78, 22 + Math.sin(t * 8) * 16); linea(16, "#66bb6a", -40, 56, -74, 84); svg("M0 56C-50 50-86-10-76-44-66-92 66-92 76-44 86-10 50 50 0 56Z", "#9ccc65"); for (const x of [-1, 1]) { elip(x * 32, -22, 17, 26, x * 0.45); pinta(OUT, 0); elip(x * 32 - 5, -32, 6); pinta("#fff", 0) } c.beginPath(); c.arc(0, 14, 16, 0.3, Math.PI - 0.3); trazo(6) },
  casa: () => { rr(50, -112, 28, 60, 4); pinta("#a1887f"); rr(-86, -22, 172, 142, 6); pinta("#ffe0b2"); poli(-118, -18, 0, -118, 118, -18); pinta("#ef5350"); rr(-24, 40, 48, 80, 6); pinta("#8d5524"); for (const x of [-68, 36]) { rr(x, 6, 32, 32, 5); pinta("#6fd3fa", 6) } },
  caja: () => { rr(-100, -56, 200, 170, 8); pinta("#d7a566"); rr(-112, -92, 224, 46, 8); pinta("#e8bd82"); rr(-20, -92, 40, 70, 4); pinta("#c48a45", 6) },
  bola_plastilina: () => { elip(0, 0, 92); pinta("#ab47bc"); elip(-32, -38, 24, 13, -0.6); pinta("rgba(255,255,255,.45)", 0) },
  barco_plastilina: () => svg("M-120-34Q-104 74-50 74H50Q104 74 120-34 98-46 88-26 78 32 44 34H-44Q-78 32-88-26-98-46-120-34Z", "#ab47bc"),
  flecha_arriba: (t) => en(0, Math.sin(t * 6) * 10, () => svg("M0-116 92-18H40V112H-40V-18H-92Z", "#66bb6a")),
  flecha_abajo: (t) => en(0, Math.sin(t * 6) * 10, () => svg("M0 116 92 18H40V-112H-40V18H-92Z", "#ef5350")),
  signo_pregunta: () => { c.font = "900 260px Archivo, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 34; c.lineJoin = "round"; c.strokeStyle = OUT; c.strokeText("?", 0, 6); c.fillStyle = "#ffd23f"; c.fillText("?", 0, 6) },
  perro: (t) => { linea(20, OUT, 78, 30, 112, -10 + Math.sin(t * 12) * 16); linea(10, "#c98b4f", 78, 30, 112, -10 + Math.sin(t * 12) * 16); for (const x of [-58, -22, 30, 62]) { rr(x - 13, 60, 26, 60, 10); pinta("#c98b4f") } rr(-76, 4, 162, 82, 38); pinta("#d9a066"); elip(-56, -40, 62, 56); pinta("#d9a066"); elip(-78, -20, 34, 25); pinta("#fff3dc", 6); elip(-98, -30, 11, 9); pinta(OUT, 0); elip(-52, -56, 8); pinta(OUT, 0); svg("M-34-88Q12-92 6-26-12-6-26-34Z", "#8d5524") },
  gato: (t) => { c.beginPath(); c.moveTo(66, 86); c.quadraticCurveTo(136, 70, 100 + Math.sin(t * 3) * 14, -8); trazo(30); c.beginPath(); c.moveTo(66, 86); c.quadraticCurveTo(136, 70, 100 + Math.sin(t * 3) * 14, -8); trazo(16, "#90a4ae"); svg("M-60 118Q-74 10 0 0 74 10 60 118Z", "#90a4ae"); poli(-62, -52, -66, -116, -16, -88); pinta("#90a4ae"); poli(62, -52, 66, -116, 16, -88); pinta("#90a4ae"); elip(0, -44, 68, 56); pinta("#b0bec5"); for (const x of [-1, 1]) { elip(x * 27, -50, 10, 14); pinta(OUT, 0); linea(4, OUT, x * 30, -26, x * 82, -32); linea(4, OUT, x * 30, -18, x * 80, -12) } poli(-9, -32, 9, -32, 0, -22); pinta("#ff8fb1", 4) },
  leon: (t) => { rr(-40, 40, 80, 78, 26); pinta("#f6b73c"); for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12 + Math.sin(t * 2) * 0.03; elip(Math.cos(a) * 78, -26 + Math.sin(a) * 74, 28); pinta("#b5651d", 7) } elip(0, -26, 76, 72); pinta("#ffca5c"); for (const x of [-1, 1]) { elip(x * 28, -44, 9, 12); pinta(OUT, 0) } elip(0, 2, 38, 26); pinta("#fff3dc", 5); poli(-13, -16, 13, -16, 0, 0); pinta("#8d3b2f", 4); c.beginPath(); c.arc(0, 2, 15, 0.3, Math.PI - 0.3); trazo(5) },
  elefante: (t) => { for (const x of [-52, 40]) { rr(x - 20, 40, 44, 78, 12); pinta("#8fa4b5") } elip(10, 14, 96, 72); pinta("#a9bccb"); const m = Math.sin(t * 2.4) * 14; c.beginPath(); c.moveTo(-86, -20); c.quadraticCurveTo(-128, 40, -98 + m, 92); trazo(42); c.beginPath(); c.moveTo(-86, -20); c.quadraticCurveTo(-128, 40, -98 + m, 92); trazo(27, "#a9bccb"); elip(-56, -36, 58, 54); pinta("#a9bccb"); elip(-20, -34, 38 + Math.sin(t * 3) * 5, 52); pinta("#ffb3c1"); elip(-82, -46, 8); pinta(OUT, 0) },
  pajaro: (t) => { const a = Math.sin(t * 14) * 46; poli(66, 6, 122, -22, 116, 34); pinta("#1e88e5"); elip(0, 6, 80, 58); pinta("#42a5f5"); elip(-14, 28, 46, 30); pinta("#e3f2fd", 0); elip(-62, -34, 42); pinta("#42a5f5"); poli(-100, -40, -140, -24, -98, -16); pinta("#ffb300"); elip(-72, -42, 8); pinta(OUT, 0); svg(`M-22-6Q24 ${-56 - a} 66 ${-30 - a}Q58 14 14 18Z`, "#1e88e5") },
  mariposa: (t) => { const k = 0.55 + Math.abs(Math.sin(t * 7)) * 0.45; for (const x of [-1, 1]) { elip(x * 62 * k, -40, 58 * k, 58, x * 0.3); pinta("#ab47bc"); elip(x * 50 * k, 46, 42 * k, 44); pinta("#ff8fb1"); elip(x * 64 * k, -42, 22 * k, 24); pinta("#ffd23f", 5); c.beginPath(); c.moveTo(0, -70); c.quadraticCurveTo(x * 14, -108, x * 34, -114); trazo(6) } rr(-13, -78, 26, 158, 13); pinta("#4e342e") },
  abeja: (t) => { const a = Math.sin(t * 40) * 9; for (const x of [-22, 26]) { elip(x, -72 + a, 32, 48, x * 0.01); pinta("rgba(225,245,254,.9)", 6) } elip(0, 10, 100, 66); pinta("#ffca28"); c.save(); elip(0, 10, 97, 63); c.clip(); for (const x of [-16, 28, 70]) { c.fillStyle = OUT; c.fillRect(x, -70, 22, 160) } c.restore(); poli(98, 0, 128, 10, 98, 22); pinta(OUT, 4); elip(-62, -4, 10); pinta(OUT, 0); c.beginPath(); c.arc(-62, 18, 14, 0.4, 2.4); trazo(5) },
  tortuga: (t) => { const m = Math.sin(t * 3) * 6; for (const x of [-60, 56]) { rr(x - 20 + m * 0.4, 60, 42, 56, 16); pinta("#9ccc65") } elip(-114 - m * 0.4, 28, 38, 32); pinta("#9ccc65"); elip(-126, 20, 7); pinta(OUT, 0); svg("M-96 72Q-90-74 6-76 102-74 104 72Z", "#8d6e3f"); for (const [x, y] of [[-38, 14], [6, -30], [48, 14], [6, 40]]) en(x, y, () => { hexa(25, 6); pinta("#c9a35c", 6) }) },
  rana: (t) => { const g = Math.max(0, Math.sin(t * 3)) * 9; for (const x of [-1, 1]) { elip(x * 84, 76, 42, 34, x * 0.5); pinta("#4caf50"); elip(x * 48, -66, 32); pinta("#66bb6a"); elip(x * 48, -70, 18); pinta("#fff", 5); elip(x * 48, -70, 8); pinta(OUT, 0) } elip(0, 24, 100, 86); pinta("#66bb6a"); elip(0, 56 + g * 0.3, 60 + g, 40 + g); pinta("#dcedc8", 0); c.beginPath(); c.arc(0, -14, 52, 0.25, Math.PI - 0.25); trazo(8) },
  ballena: (t) => { for (let i = 0; i < 3; i++) { const b = (t * 0.9 + i / 3) % 1; elip(-22 + (i - 1) * 40 * b, -78 - b * 46, 9 * (1 - b) + 3); pinta(`rgba(79,195,247,${1 - b})`, 0) } en(108, -18, () => svg("M0 14Q-34-34-14-64 14-52 16-22 26-54 56-56 58-10 0 14Z", "#3f7fb5"), 0.9, Math.sin(t * 3) * 0.14); svg("M-120 20C-120-66 26-74 74-14Q92 6 112-14 118 66 52 88-108 104-120 20Z", "#5c9fd6"); svg("M-112 48Q-50 72 40 66 6 92-50 90-96 84-112 48Z", "#e3f2fd", 6); elip(-74, 10, 9); pinta(OUT, 0) },
  arana: (t) => { for (const x of [-1, 1]) for (let i = 0; i < 4; i++) { const y = -34 + i * 30, m = Math.sin(t * 6 + i * 1.6) * 7; linea(9, OUT, x * 40, y * 0.6 + 14, x * 90, y - 28 + m, x * 116, y + 34 + m) } elip(0, 22, 66, 62); pinta("#7e57c2"); elip(0, -46, 44, 38); pinta("#9575cd"); ojos(-17, -52, 15, 34); c.beginPath(); c.arc(0, -36, 14, 0.4, Math.PI - 0.4); trazo(5) },
  huevo: (t) => en(0, 100, () => { svg("M0-216C58-216 88-116 88-72A88 80 0 0 1-88-72C-88-116-58-216 0-216Z", "#fff3dc"); for (const [x, y, r] of [[-34, -110, 14], [30, -146, 11], [42, -66, 16], [-22, -46, 10]]) { elip(x, y, r); pinta("#d7b98c", 0) } }, 1, Math.sin(t * 9) * 0.06 * Math.max(0, Math.sin(t * 1.6))),
  manzana: () => { svg("M0-54C-60-92-112-44-100 22-88 92-40 122 0 100 40 122 88 92 100 22 112-44 60-92 0-54Z", "#ef5350"); linea(12, "#6d4c41", 0, -54, 10, -100); svg("M14-86Q48-124 84-98 58-62 14-86Z", "#66bb6a", 6); elip(-58, -10, 13, 26, 0.4); pinta("rgba(255,255,255,.6)", 0) },
  libro: () => { svg("M0-66Q-60-102-122-78V80Q-60 58 0 94Z", "#fff"); svg("M0-66Q60-102 122-78V80Q60 58 0 94Z", "#fff"); linea(9, "#ef5350", -124, 96, 0, 110, 124, 96); for (let i = 0; i < 4; i++) { linea(6, "#90a4ae", -98, -44 + i * 28, -26, -36 + i * 30); linea(6, "#90a4ae", 98, -44 + i * 28, 26, -36 + i * 30) } linea(8, OUT, 0, -66, 0, 94) },
  reloj: (t) => { for (const x of [-1, 1]) { en(x * 62, -92, () => { elip(0, 0, 34, 24); pinta("#ffca28") }, 1, x * 0.6); linea(16, OUT, x * 56, 84, x * 76, 116) } elip(0, 4, 100); pinta("#ef5350"); elip(0, 4, 78); pinta("#fff", 6); for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; elip(Math.cos(a) * 62, 4 + Math.sin(a) * 62, 4); pinta(OUT, 0) } linea(10, OUT, 0, 4, Math.cos(t * 0.5) * 34, 4 + Math.sin(t * 0.5) * 34); linea(7, "#ef5350", 0, 4, Math.cos(t * 3) * 54, 4 + Math.sin(t * 3) * 54) },
  corona: () => { svg("M-110 76-122-62-58 2 0-98 58 2 122-62 110 76Z", "#ffd23f"); rr(-112, 60, 224, 40, 8); pinta("#ffb300"); for (const [x, y, k] of [[-122, -66, "#ef5350"], [0, -102, "#42a5f5"], [122, -66, "#ef5350"], [-50, 80, "#66bb6a"], [0, 80, "#ef5350"], [50, 80, "#66bb6a"]]) { elip(x, y, 12); pinta(k, 5) } },
  diente: () => { svg("M-76-84C-40-116-20-88 0-88S40-116 76-84C110-48 84 12 72 62 62 118 34 112 26 60 20 26-20 26-26 60-34 112-62 118-72 62-84 12-110-48-76-84Z", "#fff"); ojos(-26, -34, 15, 48); c.beginPath(); c.arc(0, -12, 18, 0.3, Math.PI - 0.3); trazo(6) },
  ojo: (t) => { const q = t % 3 < 0.14 ? 0.1 : 1, m = Math.sin(t * 1.4) * 24; elip(0, 0, 118, 80 * q); pinta("#fff"); if (q === 1) { elip(m, 0, 50); pinta("#42a5f5", 7); elip(m, 0, 24); pinta(OUT, 0); elip(m - 14, -16, 10); pinta("#fff", 0) } for (const x of [-70, -36, 0, 36, 70]) linea(8, OUT, x, -72 * Math.sqrt(1 - (x / 118) ** 2) * q - 8, x * 1.15, -100 * Math.sqrt(1 - (x / 124) ** 2) * q - 14) },
  arbol: (t) => arbol(0, 118, 1, t),
  flor: (t) => en(0, 118, () => { linea(20, OUT, 0, 0, 0, -120); linea(10, "#66bb6a", 0, 0, 0, -120); svg("M0-30Q50-76 78-40 44-8 0-30Z", "#66bb6a", 6); for (let i = 0; i < 7; i++) { const a = (i * TAU) / 7; elip(Math.cos(a) * 50, -150 + Math.sin(a) * 50, 29); pinta("#ff8fb1", 6) } elip(0, -150, 32); pinta("#ffd23f", 6) }, 1, Math.sin(t * 2) * 0.05),
}
// Se dibujan en el aire, no en el piso
const AIRE = new Set(["foco", "rayo", "globo", "planeta", "tierra", "luna", "sol", "avion", "gota", "corazon", "cerebro", "germen", "flecha_arriba", "flecha_abajo", "signo_pregunta", "triangulo", "cuadrado", "tiburon", "pez", "lupa", "satelite", "pajaro", "mariposa", "abeja", "ballena", "ojo", "corona"])

// ---- lugares: el piso queda cerca de y = 850
const piso = (a, b, y = 850) => { c.fillStyle = a; c.fillRect(-60, y, W + 120, H - y + 60); for (let i = 0; i < 6; i++) { c.fillStyle = b; c.fillRect(-60, y + i * 46, W + 120, 5) } }
const olas = (y, am, v, t, col, esp) => { c.beginPath(); c.moveTo(-60, H + 60); for (let x = -60; x <= W + 60; x += 14) c.lineTo(x, y + Math.sin(x * 0.009 + t * v) * am + Math.sin(x * 0.021 - t * v * 1.4) * am * 0.4); c.lineTo(W + 60, H + 60); c.closePath(); c.fillStyle = col; c.fill(); if (esp) trazo(7, "rgba(255,255,255,.65)") }
const aves = (t, y0 = 300) => { for (let i = 0; i < 3; i++) { const x = ((500 + i * 170 + t * 70) % 2100) - 80, y = y0 + i * 50 + Math.sin(t * 2 + i) * 20, a = Math.sin(t * 9 + i * 2) * 26; c.beginPath(); c.moveTo(x - 44, y - a); c.quadraticCurveTo(x - 16, y - 14, x, y); c.quadraticCurveTo(x + 16, y - 14, x + 44, y - a); trazo(8, "#fff") } }
const arbol = (x, y, s, t) => en(x, y, () => { rr(-16, -90, 32, 92, 6); pinta("#8d5524"); c.rotate(Math.sin(t * 1.3 + x) * 0.02); for (const [a, b, r] of [[-44, -120, 56], [44, -120, 56], [0, -170, 66]]) { elip(a, b, r); pinta("#66bb6a") } elip(0, -128, 58); pinta("#66bb6a", 0) }, s)
const L = {
  laboratorio(t) {
    cielo("#ffe9b8", "#ffd18a"); rr(150, 90, 430, 330, 26); c.save(); c.clip(); c.fillStyle = "#9be0ff"; c.fillRect(150, 90, 430, 330); nube(((t * 26 + 200) % 700) + 40, 210, 0.8); nube(((t * 17 + 480) % 700) + 40, 320, 0.55); c.restore(); rr(150, 90, 430, 330, 26); trazo(18, "#b86b2e"); linea(12, "#b86b2e", 365, 92, 365, 418)
    rr(1240, 330, 540, 22, 8); pinta("#b86b2e", 6); for (const [i, k] of ["#ff7043", "#4fc3f7", "#9ccc65"].entries()) { rr(1280 + i * 78, 214 + i * 14, 56, 116 - i * 14, 8); pinta(k, 6) } en(1640, 258, () => engrane(72), 1, t * 0.9); en(980, 210, () => { rr(-130, -90, 260, 170, 14); pinta("#35557f"); linea(6, "#fff", -90, 40, -50, -30, -10, 20, 40, -50, 90, 10) }); piso("#e39a56", "#d1853f")
  },
  puerto(t) { cielo("#4fbdf5", "#dff7ff", 0, 700); en(1620, 170, () => O.sol(t)); nube(((t * 22 + 300) % 2300) - 150, 190, 1.3); nube(((t * 14 + 1000) % 2300) - 150, 120, 0.9); aves(t); olas(610, 8, 1.2, t, "#2f9fe0"); en(((2300 - t * 40) % 2400) - 200, 590 + Math.sin(t * 1.5) * 6, () => O.barco(), 0.6); olas(700, 12, 1.7, t, "#1f86cf", 1); for (let i = 0; i < 8; i++) { rr(60 + i * 260, 900, 48, 260, 8); pinta("#7a4a20") } rr(-80, 846, W + 160, 84, 12); pinta("#b9742f", 9); for (let i = 0; i < 16; i++) linea(5, OUT, 40 + i * 124, 850, 40 + i * 124, 926) },
  ciudad(t) { cielo("#7fd3ff", "#e9f9ff", 0, 800); nube(((t * 18 + 250) % 2300) - 150, 150, 1.1); nube(((t * 12 + 1300) % 2300) - 150, 230, 0.8); aves(t, 220); for (let i = 0; i < 9; i++) { const h = 300 + rnd(i + 3) * 330, x = -40 + i * 225; rr(x, 800 - h, 195, h + 60, 10); pinta(["#90caf9", "#ffcc80", "#b39ddb", "#a5d6a7"][i % 4]); for (let a = 0; a < Math.floor(h / 82); a++) for (let b = 0; b < 3; b++) { rr(x + 24 + b * 54, 826 - h + a * 78, 36, 44, 5); pinta(rnd(i * 31 + a * 7 + b) > 0.45 ? "#fff59d" : "#eaf6ff", 5) } } c.fillStyle = "#b0bec5"; c.fillRect(-60, 830, W + 120, 120); linea(8, OUT, -60, 830, W + 60, 830); c.fillStyle = "#607d8b"; c.fillRect(-60, 940, W + 120, 200); for (let i = 0; i < 9; i++) { c.fillStyle = "#fff"; c.fillRect(i * 240, 1015, 130, 14) } },
  campo(t) { cielo("#6fccff", "#e6f8ff", 0, 760); en(260, 180, () => O.sol(t)); nube(((t * 20 + 700) % 2300) - 150, 170, 1.2); nube(((t * 13 + 1500) % 2300) - 150, 260, 0.8); aves(t, 330); for (const [y, k, f, a] of [[640, "#a5d6a7", 0.004, 60], [740, "#81c784", 0.006, 40]]) { c.beginPath(); c.moveTo(-60, H + 60); for (let x = -60; x <= W + 60; x += 20) c.lineTo(x, y + Math.sin(x * f + y) * a); c.lineTo(W + 60, H + 60); c.closePath(); pinta(k, 0) } arbol(1700, 830, 1.15, t); arbol(120, 820, 0.9, t); arbol(1180, 790, 0.6, t); piso("#66bb6a", "#5cae60", 845); for (let i = 0; i < 12; i++) en(80 + i * 165, 960 + rnd(i) * 80, () => { for (let j = 0; j < 5; j++) { elip(Math.cos((j * TAU) / 5) * 11, Math.sin((j * TAU) / 5) * 11, 8); pinta(["#fff", "#ff8fb1", "#ffd23f"][i % 3], 0) } elip(0, 0, 6); pinta("#ff9800", 0) }) },
  fabrica(t) { cielo("#cfe6f5", "#a9c9de"); for (let i = 0; i < 4; i++) { rr(90 + i * 470, 80, 320, 190, 12); pinta("#e8f7ff"); linea(7, OUT, 250 + i * 470, 80, 250 + i * 470, 270) } linea(52, OUT, -60, 350, W + 60, 350); linea(36, "#ff9636", -60, 350, W + 60, 350); en(1440, 520, () => engrane(130, 10), 1, t * 0.8); en(1650, 610, () => engrane(92), 1, -t * 1.05 + 0.2); en(330, 560, () => engrane(110, 9), 1, -t * 0.7); rr(-80, 730, W + 160, 60, 20); pinta("#546e7a"); for (let i = 0; i < 12; i++) en(i * 175 + 40, 760, () => { elip(0, 0, 20); pinta("#cfd8dc", 6); linea(5, OUT, 0, 0, 16, 0) }, 1, t * 4); for (let i = 0; i < 5; i++) en(((i * 430 + t * 90) % 2150) - 110, 680, () => O.caja(), 0.42); piso("#8fa9b8", "#7f9aaa") },
  cocina(t) { cielo("#e3f6ef", "#c8ecdf"); for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) { rr(-40 + x * 160, 400 + y * 92, 152, 84, 6); pinta("#f4fffb", 0) } for (const x of [120, 460, 1180, 1520]) { rr(x, 60, 310, 250, 14); pinta("#ffb870"); elip(x + 270, 190, 11); pinta("#fff", 5) } rr(830, 90, 290, 260, 14); c.save(); c.clip(); c.fillStyle = "#9be0ff"; c.fillRect(830, 90, 290, 260); nube(((t * 20) % 500) + 740, 200, 0.7); c.restore(); rr(830, 90, 290, 260, 14); trazo(14, "#fff"); rr(-80, 690, W + 160, 190, 8); pinta("#ffcf99"); rr(-80, 660, W + 160, 44, 8); pinta("#8d6e63"); en(1700, 560, () => { rr(-86, -30, 172, 120, 18); pinta("#ef5350"); rr(-98, -50, 196, 28, 12); pinta("#ff8a80"); for (let i = 0; i < 3; i++) { const b = (t * 0.6 + i / 3) % 1; elip(-40 + i * 40 + Math.sin(b * 6) * 12, -70 - b * 110, 12 + b * 16); pinta(`rgba(255,255,255,${0.8 * (1 - b)})`, 0) } }); piso("#d9a877", "#cc9a68", 870) },
  espacio(t) { cielo("#141b4d", "#3a2a78"); for (let i = 0; i < 90; i++) { elip(rnd(i) * W, rnd(i + 200) * 800, 2 + rnd(i + 90) * 4); pinta(`rgba(255,255,255,${0.45 + 0.5 * Math.abs(Math.sin(t * 1.6 + i))})`, 0) } en(1650, 210, () => O.planeta(), 1.15, 0.1); en(260, 190, () => O.tierra(), 0.85); const k = (t * 0.25) % 1; linea(8, `rgba(255,255,255,${Math.sin(k * Math.PI)})`, 1300 - k * 900, 60 + k * 330, 1390 - k * 900, 27 + k * 330); c.beginPath(); c.moveTo(-60, H + 60); for (let x = -60; x <= W + 60; x += 20) c.lineTo(x, 846 + Math.sin(x * 0.005) * 14); c.lineTo(W + 60, H + 60); c.closePath(); pinta("#b0b8d6"); for (const [x, y, r] of [[240, 970, 70], [860, 1010, 90], [1420, 950, 60], [1760, 1020, 80]]) { elip(x, y, r, r * 0.32); pinta("#8f99bf", 6) } },
  bajo_agua(t) { cielo("#38b6ea", "#0c5f9e"); for (let i = 0; i < 5; i++) { poli(200 + i * 380 + Math.sin(t + i) * 30, -60, 330 + i * 380 + Math.sin(t + i) * 30, -60, 250 + i * 380, 880, 20 + i * 380, 880); pinta("rgba(255,255,255,.07)", 0) } for (let i = 0; i < 26; i++) { const b = (t * 0.13 + rnd(i)) % 1; elip(rnd(i + 50) * W + Math.sin(t * 2 + i) * 14, 900 - b * 950, 6 + rnd(i + 8) * 12); c.fillStyle = "rgba(255,255,255,.18)"; c.fill(); trazo(4, "rgba(255,255,255,.6)") } for (let i = 0; i < 4; i++) en(((rnd(i + 3) * 2100 + t * (50 + i * 16)) % 2200) - 140, 180 + i * 120, () => O.pez(t + i), 0.34); for (let i = 0; i < 9; i++) { const x = 60 + i * 235; c.beginPath(); c.moveTo(x, 900); for (let k = 1; k <= 6; k++) c.lineTo(x + Math.sin(t * 1.8 + k * 0.8 + i) * 7 * k, 900 - k * (24 + rnd(i) * 18)); trazo(30, OUT); trazo(16, "#4caf7a") } piso("#e8cf94", "#dcc083", 860) },
  parque(t) { cielo("#83d6ff", "#eefaff", 0, 760); nube(((t * 19 + 500) % 2300) - 150, 160, 1.2); nube(((t * 11 + 1500) % 2300) - 150, 250, 0.8); en(1480, 480, () => { linea(22, OUT, -130, 380, 0, 0, 130, 380); linea(10, "#ff9636", -130, 380, 0, 0, 130, 380); c.save(); c.rotate(t * 0.35); elip(0, 0, 250); trazo(18); elip(0, 0, 250); trazo(8, "#ab47bc"); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; linea(7, "#7e57c2", 0, 0, Math.cos(a) * 250, Math.sin(a) * 250); en(Math.cos(a) * 250, Math.sin(a) * 250, () => { rr(-34, 0, 68, 48, 12); pinta(["#ef5350", "#ffca28", "#66bb6a", "#42a5f5"][i % 4]) }, 1, -t * 0.35) } c.restore(); elip(0, 0, 24); pinta("#ffd23f") }); arbol(160, 840, 1.1, t); arbol(960, 820, 0.7, t); for (let i = 0; i < 16; i++) { poli(i * 130 - 40, 40 + Math.sin(i * 0.9) * 14, i * 130 + 50, 40 + Math.sin(i * 0.9 + 0.9) * 14, i * 130 + 5, 120); pinta(["#ef5350", "#ffca28", "#42a5f5"][i % 3], 6) } piso("#8bc97a", "#7dbb6c") },
  selva(t) { cielo("#a8e6b0", "#e9fbd8", 0, 820); for (let i = 0; i < 7; i++) { const x = 40 + i * 310; rr(x - 34, -60, 68 + rnd(i) * 24, 940, 10); pinta(i % 2 ? "#7a5233" : "#8f6340"); } for (let i = 0; i < 13; i++) { elip(-40 + i * 168, 30 + rnd(i) * 70, 150, 92); pinta(["#4caf50", "#3d9a47", "#66bb6a"][i % 3], 0) } for (let i = 0; i < 6; i++) { const x = 190 + i * 320, m = Math.sin(t * 1.2 + i) * 26; c.beginPath(); c.moveTo(x, 40); c.quadraticCurveTo(x + m, 260, x + m * 1.4, 330 + rnd(i) * 130); trazo(20); c.beginPath(); c.moveTo(x, 40); c.quadraticCurveTo(x + m, 260, x + m * 1.4, 330 + rnd(i) * 130); trazo(9, "#8bc34a") } en(((t * 60 + 300) % 2300) - 180, 420 + Math.sin(t * 2) * 40, () => O.mariposa(t), 0.3); piso("#5a9e4b", "#4f8f42", 850); for (let i = 0; i < 11; i++) en(60 + i * 185, 872 + rnd(i + 5) * 14, () => { for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) en(0, 0, () => svg("M0 0Q-24-60 0-130 24-60 0 0Z", "#43a047", 6), 1, a + Math.sin(t * 1.5 + i) * 0.04) }, 0.55 + rnd(i) * 0.35) },
  escuela(t) { cielo("#fff4d6", "#ffe3a8"); rr(420, 110, 1080, 480, 16); pinta("#2e7d5b"); rr(420, 110, 1080, 480, 16); trazo(20, "#b0713a"); c.font = "900 90px Archivo, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "rgba(255,255,255,.85)"; c.fillText("2 + 2 = 4", 760, 240); c.save(); c.translate(1230, 330); c.rotate(t * 0.2); for (let i = 0; i < 8; i++) linea(8, "rgba(255,255,255,.8)", Math.cos((i * TAU) / 8) * 84, Math.sin((i * TAU) / 8) * 84, Math.cos((i * TAU) / 8) * 116, Math.sin((i * TAU) / 8) * 116); elip(0, 0, 62); trazo(8, "rgba(255,255,255,.8)"); c.restore(); linea(8, "rgba(255,255,255,.6)", 520, 470, 640, 390, 760, 470, 880, 390, 1000, 470); rr(110, 150, 220, 300, 12); c.save(); c.clip(); c.fillStyle = "#9be0ff"; c.fillRect(110, 150, 220, 300); nube(((t * 20) % 480) - 20, 260, 0.6); c.restore(); rr(110, 150, 220, 300, 12); trazo(14, "#fff"); rr(1590, 170, 230, 420, 10); pinta("#b0713a"); for (let y = 0; y < 3; y++) for (let i = 0; i < 6; i++) { rr(1606 + i * 33, 190 + y * 135, 26, 104, 4); pinta(["#ef5350", "#42a5f5", "#ffca28", "#66bb6a"][(i + y) % 4], 5) } piso("#d8a06a", "#cb935d", 850); for (const x of [150, 1540]) { rr(x, 690, 260, 34, 8); pinta("#ffb870"); linea(16, OUT, x + 26, 724, x + 26, 870); linea(16, OUT, x + 234, 724, x + 234, 870) } },
  castillo(t) { cielo("#8fd0ff", "#f0e6ff", 0, 780); nube(((t * 18 + 200) % 2300) - 150, 170, 1.1); nube(((t * 12 + 1300) % 2300) - 150, 110, 0.8); aves(t, 260); rr(420, 420, 1080, 460, 6); pinta("#c5cbd8"); for (let i = 0; i < 12; i++) { rr(424 + i * 92, 372, 56, 60, 4); pinta("#c5cbd8", 7) } for (const [x, h] of [[330, 560], [1410, 560], [840, 690]]) { rr(x, 880 - h, 190, h, 6); pinta("#d9deea"); poli(x - 26, 884 - h, x + 95, 720 - h, x + 216, 884 - h); pinta("#7e57c2"); linea(8, OUT, x + 95, 720 - h, x + 95, 640 - h); const m = Math.sin(t * 5 + x) * 9; svg(`M${x + 95} ${640 - h}Q${x + 130} ${628 - h + m} ${x + 172} ${652 - h}Q${x + 130} ${668 - h + m} ${x + 95} ${682 - h}Z`, "#ef5350", 6); rr(x + 68, 950 - h, 54, 88, 27); pinta("#5c6b8a", 7) } c.beginPath(); c.moveTo(850, 880); c.lineTo(850, 720); c.arc(935, 720, 85, Math.PI, 0); c.lineTo(1020, 880); c.closePath(); pinta("#8d5524"); linea(6, OUT, 935, 636, 935, 880); piso("#7fc77a", "#72b86d", 850); arbol(150, 860, 1.1, t); arbol(1760, 860, 1.2, t) },
  playa(t) { cielo("#5cc8ff", "#fff1d0", 0, 640); en(1560, 190, () => O.sol(t)); nube(((t * 20 + 200) % 2300) - 150, 180, 1.1); aves(t, 280); olas(560, 8, 1.1, t, "#2fb0e6"); olas(650, 14, 1.6, t, "#1f9ad6", 1); piso("#f5d795", "#ebca82", 790); en(260, 850, () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(20, -240, 96, -440); trazo(52); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(20, -240, 96, -440); trazo(36, "#a9744a"); for (const a of [-2.5, -1.9, -1.2, -0.6, 0.1, 0.6]) en(96, -440, () => svg("M0 0Q110-70 230 20 110 0 0 0Z", "#4caf50"), 1, a + Math.sin(t * 1.4 + a) * 0.05) }); en(1690, 850, () => { linea(16, OUT, 0, 0, 0, -330); c.beginPath(); c.arc(0, -300, 190, Math.PI, 0); c.closePath(); pinta("#ef5350"); c.beginPath(); c.moveTo(-64, -300); c.quadraticCurveTo(-58, -440, 0, -490); c.quadraticCurveTo(58, -440, 64, -300); c.closePath(); pinta("#fff") }, 1, 0.08); for (let i = 0; i < 7; i++) en(120 + i * 270, 1000 + rnd(i) * 40, () => { estrella(18); pinta(i % 2 ? "#ff8a65" : "#fff", 5) }, 1, rnd(i) * 3) },
  recamara(t) { cielo("#33407e", "#5a63a8"); rr(700, 90, 420, 360, 18); c.save(); c.clip(); c.fillStyle = "#141b4d"; c.fillRect(700, 90, 420, 360); for (let i = 0; i < 26; i++) { elip(700 + rnd(i) * 420, 90 + rnd(i + 60) * 360, 2 + rnd(i + 9) * 3); pinta(`rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 1.6 + i))})`, 0) } en(1010, 180, () => O.luna(t), 0.5); c.restore(); rr(700, 90, 420, 360, 18); trazo(16, "#ffcf99"); linea(10, "#ffcf99", 910, 96, 910, 446); for (let i = 0; i < 7; i++) en(120 + i * 82, 110 + Math.sin(i * 0.9) * 26, () => { estrella(20); pinta("#ffd23f", 5) }, 1, Math.sin(t * 2 + i) * 0.2); rr(1290, 500, 560, 36, 8); pinta("#b0713a"); en(1390, 440, () => O.cohete(t), 0.5); en(1560, 446, () => O.balon(t), 0.42); en(1730, 446, () => O.dinosaurio(t), 0.46); rr(60, 610, 60, 270, 12); pinta("#b0713a"); rr(90, 730, 470, 130, 24); pinta("#ff8a80"); rr(110, 680, 150, 80, 30); pinta("#fff"); piso("#a87bc9", "#9b6dbd", 850) },
}

// ---- Tuki
const hexa = (r, red) => { c.beginPath(); for (let i = 0; i < 6; i++) { const P = (k) => [Math.cos((k * TAU) / 6) * r, Math.sin((k * TAU) / 6) * r], p = P(i), q = P(i + 1), s = P(i + 2); if (!i) c.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); c.arcTo(q[0], q[1], (q[0] + s[0]) / 2, (q[1] + s[1]) / 2, red) } c.closePath() }
// Colores del cuerpo: claro, medio, oscuro y brazos
const PIELES = { azul: ["#a9d8ff", "#4a9df0", "#2368b8", "#3583d6"], morado: ["#dfc2ff", "#a06be0", "#6a3cab", "#8450c6"], rosa: ["#ffd0e2", "#ff86b0", "#d6547f", "#ec6d97"], verde: ["#c9f29b", "#8bcf52", "#5a9e35", "#73b843"], rojo: ["#ffb8a8", "#f0604d", "#b83a2c", "#d84c3a"], naranja: ["#ffd0a1", "#ffa04d", "#e0762a", "#f08a38"] }
const PERSONAJES = { tuki: ["#7ff0e4", "#35cbc3", "#1b9c9c", "#23a9a5"], mila: PIELES.naranja, rocco: PIELES.verde }
let quien = "tuki", piel = PERSONAJES.tuki, puesto = null
/** Lo que va detrás del cuerpo: capa, cola, orejas, picos o antena. */
function detras(t, a1) {
  if (puesto === "capa") { const m = Math.sin(t * 3) * 14; svg(`M-96-70Q-${200 + m} 90-${170 + m} 178Q0 206 ${170 - m} 178Q${200 - m} 90 96-70Z`, "#ef5350", 9) }
  if (quien === "mila") {
    for (const [w, k] of [[40, OUT], [24, piel[3]]]) { c.beginPath(); c.moveTo(100, 100); c.quadraticCurveTo(250, 110, 212 + Math.sin(t * 2.4) * 22, -30); trazo(w, k) }
    for (const x of [-1, 1]) { poli(x * 136, -50, x * 128, -206, x * 26, -132); pinta(piel[1], 9); poli(x * 114, -92, x * 110, -168, x * 56, -128); pinta("#ffb3c1", 0) }
  } else if (quien === "rocco") {
    en(96, 96, () => svg("M-20-50Q90-40 176 36 96 62-30 44Z", piel[3], 9), 1, Math.sin(t * 2.4) * 0.12)
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) en(Math.sin(a) * 140, -Math.cos(a) * 136, () => { poli(-32, 12, 0, -56, 32, 12); pinta("#ffb300") }, 1, a)
  } else { c.beginPath(); c.moveTo(0, -140); c.quadraticCurveTo(0, -185, a1, -212); trazo(11); elip(a1, -220, 17); pinta("#ff7043", 7) }
}
/** La cara, antes de los ojos. */
function cara() {
  if (quien === "tuki") { hexa(124, 16); pinta("#ff9636"); elip(0, 0, 92, 88); return pinta("#fff3dc", 7) }
  elip(0, 8, 104, 90); pinta(quien === "mila" ? "#fff3dc" : "#f3fbd5", 7)
  if (quien === "mila") { for (const x of [-1, 1]) { linea(5, OUT, x * 70, 34, x * 132, 24); linea(5, OUT, x * 70, 46, x * 130, 54) } poli(-10, 12, 10, 12, 0, 24); pinta("#ff8fb1", 4) } else for (const x of [-9, 9]) { elip(x, 16, 4, 6); pinta(OUT, 0) }
}
function accesorio() {
  if (puesto === "gorra") { svg("M-112-88Q-104-176 0-178 104-176 112-88Q0-118-112-88Z", "#ef5350", 9); svg("M20-108Q130-116 196-74 120-70 30-88Z", "#c62828", 9); elip(0, -178, 12); pinta("#ffd23f", 6) }
  if (puesto === "mono") en(78, -128, () => { svg("M0 0-58-38V38Z", "#ff5c93"); svg("M0 0 58-38V38Z", "#ff5c93"); elip(0, 0, 17); pinta("#ffd23f", 7) }, 1, 0.35)
  if (puesto === "audifonos") { c.beginPath(); c.arc(0, -8, 164, Math.PI, 0); trazo(26); c.beginPath(); c.arc(0, -8, 164, Math.PI, 0); trazo(12, "#ab47bc"); for (const x of [-1, 1]) { rr(x * 156 - 25, -50, 50, 92, 22); pinta("#ab47bc") } }
}
function brazo(sx, sy, hx, hy, codo) { for (const [w, k] of [[40, OUT], [25, piel[3]]]) { c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo((sx + hx) / 2 + codo[0], (sy + hy) / 2 + codo[1], hx, hy); trazo(w, k) } elip(hx, hy, 27); pinta("#ffd23f", 7) }
function tuki(x, y, s, t, p) {
  const an = p.fase != null, f = p.fase || 0, bob = an ? -Math.abs(Math.sin(f)) * 16 : Math.sin(t * 2.6) * 4, salto = p.salto || 0, sq = p.squash || 0
  c.save(); c.translate(x, y); c.scale(s * (p.voltea ? -1 : 1), s)
  elip(0, 6, 120 * (1 - salto / 500), 20 * (1 - salto / 500)); pinta("rgba(10,40,60,.22)", 0); c.translate(0, -salto)
  for (const l of [1, -1]) {
    const fa = f + (l > 0 ? 0 : Math.PI), fx = l * 44 + (an ? Math.sin(fa) * 46 : 0), fy = an ? -Math.max(0, Math.cos(fa)) * 34 : 0
    for (const [w, k] of [[38, OUT], [23, piel[3]]]) { c.beginPath(); c.moveTo(l * 42, -95 + bob); c.quadraticCurveTo(l * 46 + (an ? Math.sin(fa) * 30 : 0), -55, fx, -24 + fy); trazo(w, k) }
    en(fx, fy, () => svg("M-34-40H20Q24-26 50-24 68-18 64 0H-36Z", "#ffd23f"), 1, an ? -Math.max(0, Math.cos(fa)) * 0.35 : 0)
  }
  c.translate(0, -210 + bob); c.rotate(p.inclina || 0); c.scale(1 + sq, 1 - sq)
  const a1 = Math.sin(t * 7) * (an ? 16 : 6) + (p.antena || 0); detras(t, a1)
  const mI = p.manoI || [-165, 40 + Math.sin(t * 2.6) * 6], mD = p.manoD || [165, 40 + Math.sin(t * 2.6 + 1) * 6]
  brazo(-125, 5, mI[0], mI[1], p.codoI || [-30, 25])
  elip(0, 0, 150, 146); const g = c.createRadialGradient(-50, -70, 20, 0, 0, 175); g.addColorStop(0, piel[0]); g.addColorStop(0.55, piel[1]); g.addColorStop(1, piel[2]); pinta(g, 9); elip(-78, -92, 30, 14, -0.7); pinta("rgba(255,255,255,.5)", 0)
  const mx = p.ojos ? p.ojos[0] : 0, my = p.ojos ? p.ojos[1] : 0; c.save(); c.translate(mx * 9, my * 7 - 4); cara()
  const q = (t + 0.4) % 2.7, par = q < 0.16 ? Math.abs(q - 0.08) / 0.08 : 1, so = p.sorpresa || 0, pr = p.preocupa || 0
  for (const l of [-1, 1]) {
    const ex = l * 36 + mx * 5, ey = -16 + my * 4
    if (p.rie) { c.beginPath(); c.arc(ex, ey + 8, 24, Math.PI + 0.25, -0.25); trazo(10); elip(l * 64, 22, 13, 8); pinta("rgba(255,110,90,.45)", 0); continue }
    elip(ex, ey, 27 + so * 6, (31 + so * 9) * Math.max(0.07, par)); pinta("#fff", 6)
    if (par > 0.35) { elip(ex + mx * 11, ey + my * 13, 14 - so * 3, 16 - so * 3); pinta(OUT, 0); elip(ex + mx * 11 - 5, ey + my * 13 - 6, 5); pinta("#fff", 0) }
    c.beginPath(); c.moveTo(ex - 22, ey - 46 - so * 16 + (l < 0 ? pr * 14 : -3 - pr * 8)); c.quadraticCurveTo(ex, ey - 58 - so * 22, ex + 22, ey - 46 - so * 16 + (l < 0 ? -3 - pr * 8 : pr * 14)); trazo(8)
    elip(l * 64, 22, 13, 8); pinta("rgba(255,110,90,.45)", 0)
  }
  const bo = p.boca || 0, cur = pr ? -8 : 12; c.beginPath()
  if (p.oh && bo < 0.25) elip(mx * 5, 42, 13, 17)
  else { c.moveTo(-26 + mx * 5, 32); c.quadraticCurveTo(mx * 5, 30 + cur + bo * 4, 26 + mx * 5, 32); c.quadraticCurveTo(mx * 5, 36 + cur + bo * 54, -26 + mx * 5, 32); c.closePath() }
  pinta("#8c2f39", 6)
  if (puesto === "lentes") { for (const l of [-1, 1]) { elip(l * 38, -14, 43, 42); trazo(10, "#3949ab") } linea(10, "#3949ab", -6, -20, 6, -20) }
  c.restore(); accesorio()
  brazo(125, 5, mD[0], mD[1], p.codoD || [30, 25])
  if (p.lupa) en(mD[0] + 10, mD[1] - 72, () => { c.scale(-1, 1); O.lupa() }, 0.75)
  c.restore()
}
/** Pose según la acción. */
function pose(e, t, hay) {
  const a = suave(seg(t, 0.15, 0.55)), b = e.boca ? e.boca[Math.min(e.boca.length - 1, Math.round(t * 30))] || 0 : 0
  const p = { boca: b, ojos: [hay && Math.sin(t * 0.9 + 0.6) > -0.2 ? 0.7 : 0, 0.05], voltea: e.voltea }, g = Math.sin(t * 3.1), g2 = Math.sin(t * 2.3 + 1)
  const brinco = (t0, h, d = 0.55) => { const k = seg(t, t0, t0 + d); return Math.sin(k * Math.PI) * h }
  switch (e.accion) {
    case "saluda": p.manoI = [-200 + Math.sin(t * 13) * 34 * a, lerp(40, -175, a)]; p.codoI = [-55, 30]; p.ojos = [0, 0]; break
    case "senala": p.manoD = [lerp(165, 262, a), lerp(40, -80 + g * 12, a)]; p.codoD = [16, 40]; p.ojos = [0.9, -0.05]; break
    case "salta": p.salto = Math.abs(Math.sin(t * 4.4)) * 85; p.manoI = [-185, -40 - p.salto]; p.manoD = [185, -40 - p.salto]; p.squash = p.salto < 12 ? 0.07 : -0.03; break
    case "piensa": p.manoD = [lerp(165, 70, a), lerp(40, 112 + g * 3, a)]; p.codoD = [80, 60]; p.ojos = [0.4 + g2 * 0.4, -0.9]; p.inclina = 0.07 * a; p.antena = g * 12; break
    case "sorpresa": { const k = rebote(seg(t, 0.35, 0.9)); p.sorpresa = k; p.oh = true; p.salto = brinco(0.35, 95); p.manoI = [-175, 50 - k * 145]; p.manoD = [175, 50 - k * 145]; p.antena = Math.sin(t * 20) * 22 * Math.exp(-Math.max(0, t - 0.4) * 2); break }
    case "celebra": p.salto = Math.abs(Math.sin(t * 5)) * 70; p.manoI = [-170 + g * 20, -165]; p.manoD = [170 - g * 20, -165]; p.codoI = [-50, 20]; p.codoD = [50, 20]; p.ojos = [0, -0.2]; break
    case "baila": p.inclina = Math.sin(t * 5.5) * 0.16; p.salto = Math.abs(Math.sin(t * 5.5)) * 22; p.manoI = [-175, 10 - Math.sin(t * 5.5) * 120]; p.manoD = [175, 10 + Math.sin(t * 5.5) * 120]; p.ojos = [0, 0]; break
    case "lupa": p.manoD = [lerp(165, 215, a) + g * 14, lerp(40, 20, a) + g2 * 10]; p.lupa = true; p.ojos = [0.9, 0.15]; p.inclina = 0.05; break
    case "asustado": p.preocupa = a; p.sorpresa = 0.6 * a; p.inclina = Math.sin(t * 38) * 0.018; p.manoI = [-95, 78]; p.manoD = [95, 78]; p.codoI = [-70, 40]; p.codoD = [70, 40]; break
    case "flota": p.salto = 95 * a + Math.sin(t * 2) * 26 * a; p.inclina = Math.sin(t * 1.3) * 0.12; p.manoI = [-190, 10 + g * 22]; p.manoD = [190, 10 - g * 22]; break
    case "rie": p.rie = true; p.salto = Math.abs(Math.sin(t * 11)) * 12; p.inclina = Math.sin(t * 5.5) * 0.05; p.manoI = [-92, 92 + g * 5]; p.manoD = [92, 92 - g * 5]; p.codoI = [-75, 30]; p.codoD = [75, 30]; p.boca = Math.max(b, 0.45); break
    case "aplaude": { const k = Math.abs(Math.sin(t * 9)); p.manoI = [-34 - k * 96, 104 - k * 20]; p.manoD = [34 + k * 96, 104 - k * 20]; p.codoI = [-85, 45]; p.codoD = [85, 45]; p.salto = (1 - k) * 8; p.ojos = [0, 0]; break }
    case "mareado": p.inclina = Math.sin(t * 2.6) * 0.17; p.ojos = [Math.cos(t * 7), Math.sin(t * 7)]; p.preocupa = 0.6 * a; p.manoI = [-180, 20 + g2 * 40]; p.manoD = [180, 20 - g2 * 40]; p.antena = Math.sin(t * 7) * 24; break
    default: { const k = 0.35 + 0.65 * suave(cl(Math.sin(t * 1.7) + 0.4)); p.manoD = [165 + 40 * k * a, 40 - (95 + g * 22) * k * a]; p.manoI = [-165 - 20 * (1 - k) * a, 40 - (55 + g2 * 18) * (1 - k) * a] }
  }
  return p
}

// ---- objetos en escena
const CAE_AGUA = 1.45
const apar = (i) => 0.3 + i * 0.45
function pecera(id, x, s, t, i, flota) {
  const t0 = CAE_AGUA + i * 0.45, dt = t - t0, w = 430, h = 300, top = -300, agua = top + 78, am = dt > 0 ? Math.exp(-dt * 1.7) * 24 : 0
  const ola = (q) => agua + Math.sin(q * 0.03 + t * 3) * 4 + Math.sin(q * 0.045 - dt * 13) * am
  en(x, PISO, () => {
    const cae = t - (t0 - 0.45), fondo = flota ? agua - 6 : -66
    const y = dt < 0 ? lerp(-560, agua, Math.pow(cl(cae / 0.45), 2)) : flota ? agua - 6 + Math.sin(dt * 7) * 34 * Math.exp(-dt * 1.6) + Math.sin(t * 2.4) * 5 : lerp(agua, fondo, suave(seg(dt, 0, 1.1)))
    const obj = () => en(Math.sin(dt * 5) * (flota ? 0 : 22) * Math.exp(-Math.max(0, dt) * 2), y, () => O[id](t), 0.52, flota ? Math.sin(t * 2.1) * 0.06 : Math.sin(Math.max(0, dt) * 4) * 0.3 * Math.exp(-Math.max(0, dt)))
    elip(0, 6, w * 0.56, 18); pinta("rgba(10,40,60,.2)", 0)
    if (cae > 0 && (dt < 0 || flota)) obj()
    c.save(); rr(-w / 2, top, w, h, 18); c.clip(); c.beginPath(); c.moveTo(-w / 2, 10); for (let q = -w / 2; q <= w / 2; q += 8) c.lineTo(q, ola(q)); c.lineTo(w / 2, 10); c.closePath(); const g = c.createLinearGradient(0, top, 0, 0); g.addColorStop(0, "rgba(80,200,245,.8)"); g.addColorStop(1, "rgba(25,125,200,.88)"); pinta(g, 0)
    if (dt >= 0 && !flota) { obj(); for (let k = 0; k < 14; k++) { const b = dt - 0.1 - k * 0.1; if (b > 0 && b < 1) { elip(Math.sin(b * 8 + k) * 14 + (rnd(k) - 0.5) * 70, lerp(-90, agua, b), 4 + rnd(k + 9) * 8); pinta("rgba(255,255,255,.55)", 0) } } }
    c.beginPath(); for (let q = -w / 2; q <= w / 2; q += 8) c.lineTo(q, ola(q)); trazo(6, "rgba(255,255,255,.85)"); c.restore(); rr(-w / 2, top, w, h, 18); trazo(9, "rgba(23,50,74,.75)"); linea(12, "rgba(255,255,255,.5)", -w / 2 + 32, top + 40, -w / 2 + 32, -60)
    if (dt > 0 && dt < 1.1) for (let k = 0; k < 18; k++) { const px = (rnd(k) - 0.5) * 620 * dt, py = agua + (-420 - rnd(k + 40) * 430) * dt + 1100 * dt * dt; if (py < agua + 10) { elip(px, py, 6 + rnd(k + 7) * 9, 8 + rnd(k + 7) * 11); pinta("#6fd3fa", 4) } }
  }, s)
}
function objeto(o, i, n, x, t, dur, chico) {
  if (o.efecto === "hunde" || o.efecto === "flota") return pecera(o.id, x, chico ? [0, 0.92, 0.58, 0.42][n] : n > 2 ? 0.72 : n > 1 ? 0.95 : 1.15, t, i, o.efecto === "flota")
  const base = (chico || [0, 1.75, 1.45, 1.12])[n], aire = AIRE.has(o.id), t0 = apar(i), u = t - t0
  let s = base * rebote(seg(u, 0, 0.55)), y = aire ? 560 + Math.sin(t * 1.8 + i * 2) * 14 : PISO - 120 * base, r = 0, sq = 0, som = !aire
  if (u <= 0 && o.efecto !== "cruza") return
  if (o.efecto === "gira") r = suave(seg(u, 0.4, 1.2)) * u * 1.6
  if (o.efecto === "rebota") { const k = Math.abs(Math.sin(Math.max(0, u - 0.4) * 4)); y -= k * 170; sq = k < 0.12 ? 0.12 : 0 }
  if (o.efecto === "vuela") { y -= suave(seg(u, 0.7, Math.max(1.8, dur * 0.7))) * 330 * (aire ? 0.6 : 1); r = Math.sin(t * 2.2) * 0.06 }
  if (o.efecto === "cae") { s = base; const k = seg(u, 0, 0.55); y = lerp(-250, y, k * k) - (k >= 1 ? Math.abs(Math.sin((u - 0.55) * 7)) * 90 * Math.exp(-(u - 0.55) * 3) : 0); sq = u > 0.53 && u < 0.68 ? 0.16 : 0 }
  if (o.efecto === "cruza") { s = base; const k = ((t / Math.max(3, Math.min(dur, 6))) + i * 0.33) % 1; x = chico ? lerp(380, 1540, k) : lerp(-300, W + 300, k); som = !aire; y += Math.sin(t * 9) * 4 }
  if (o.efecto === "tiembla") { x += Math.sin(t * 46) * 7; r = Math.sin(t * 39) * 0.035 }
  if (o.efecto === "crece") s = base * lerp(0.45, 1.25, suave(seg(u, 0.2, Math.max(1.6, dur * 0.55)))) * rebote(seg(u, 0, 0.5))
  if (o.efecto === "late") s *= 1 + Math.pow(Math.max(0, Math.sin(t * 5)), 3) * 0.16
  if (o.efecto === "columpia") r = Math.sin(t * 2.6) * 0.3 * suave(seg(u, 0.3, 0.9))
  if (o.efecto === "zigzag") { const k = suave(seg(u, 0.4, 1)); x += Math.sin(t * 1.9) * (chico ? 45 : 120) * k; y -= Math.abs(Math.sin(t * 3.8)) * 80 * k; r = Math.cos(t * 1.9) * 0.1 * k }
  if (["late", "columpia"].includes(o.efecto) && !aire) y = PISO - 120 * s
  if (o.efecto === "crece" && !aire) y = PISO - 120 * s
  if (som) { elip(x, PISO + 6, 110 * s, 15 * s); pinta("rgba(10,40,60,.2)", 0) }
  c.save(); c.translate(x, y + sq * 120 * s); c.rotate(r); c.scale(s * (1 + sq), s * (1 - sq)); O[o.id](t); c.restore()
}
const confeti = (t) => { for (let i = 0; i < 70; i++) { const b = (t * (0.22 + rnd(i) * 0.2) + rnd(i + 70)) % 1; en(rnd(i + 140) * W + Math.sin(t * 2 + i) * 30, -40 + b * 1000, () => { rr(-11, -6, 22, 12, 3); pinta(["#ef5350", "#ffca28", "#66bb6a", "#42a5f5", "#ab47bc"][i % 5], 0) }, 1, t * 4 + i) } }
function letrero(s, t, dur) {
  const k = Math.min(seg(t, 0.7, 1.15), seg(dur - t, 0, 0.18)); if (k <= 0) return
  en(W / 2, 130, () => { c.font = "900 84px Archivo, sans-serif"; const w = c.measureText(s).width + 110; rr(-w / 2, -66, w, 132, 34); pinta("#ffd23f", 10); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = OUT; c.fillText(s, 0, 6) }, rebote(k), Math.sin(t * 2) * 0.012)
}

// ---- cámara: corta a otra toma cada 3 o 4 segundos
function toma(e, t, tx, ox) {
  if (e.fija || e.reto || e.cierre) return [960, 540, 1 + 0.03 * seg(t, 0, e.dur)]
  const n = Math.max(1, Math.round(e.dur / 3.6)), d = e.dur / n, k = Math.min(n - 1, Math.floor(t / d)), u = suave(seg(t - k * d, 0, d))
  const mueve = e.objetos.some((o) => ["cruza", "vuela", "hunde", "flota"].includes(o.efecto))
  const orden = ["general", ...(ox != null && !mueve ? ["objeto"] : []), ...(tx != null ? ["tuki"] : []), "general"], q = orden[k % orden.length]
  if (q === "general" || n === 1) return [960, 560, 1 + 0.06 * u]
  // Tan cerca que Tuki queda fuera de cuadro completo, no cortado a la mitad
  const zo = tx == null ? 1.32 : e.objetos.length > 2 ? 1.6 : 1.75
  return q === "objeto" ? [ox, 680, zo + 0.06 * u] : [tx, 650, lerp(1.6, 1.7, u)]
}

// ---- cortos: el escenario va entre el titular y una franja donde YouTube pone sus botones
const ZV = 1.25, ARRIBA = 360, ABAJO = 1630
function franjas(e, t) {
  const fin = e.remate && t > e.dur - 2.6, k = fin ? rebote(seg(t, e.dur - 2.6, e.dur - 2.1)) : 1
  c.fillStyle = OUT; c.fillRect(0, ABAJO, 1080, 1920 - ABAJO); c.fillStyle = fin ? "#ff7043" : "#ffd23f"; c.fillRect(0, 0, 1080, ARRIBA); c.fillStyle = OUT; c.fillRect(0, ARRIBA - 5, 1080, 10); c.fillRect(0, ABAJO - 5, 1080, 10)
  const s = fin ? e.remate : e.titular || ""; let tam = 92, l
  do { c.font = `900 ${tam}px Archivo, sans-serif`; l = [""]; for (const p of s.split(" ")) { const q = (l[l.length - 1] + " " + p).trim(); if (c.measureText(q).width > 960 && l[l.length - 1]) l.push(p); else l[l.length - 1] = q } tam -= 6 } while (tam > 40 && (l.length > 2 || l.some((x) => c.measureText(x).width > 980)))
  en(540, 215, () => { c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = fin ? "#fff" : OUT; l.forEach((x, i) => c.fillText(x, 0, (i - (l.length - 1) / 2) * (tam + 6) * 1.08)) }, 0.8 + 0.2 * k)
}

// ---- ganchos: los primeros segundos de un video o de un corto
const ETIQUETAS = { imposible: "¿ES IMPOSIBLE?", reto: "¡RETO!", adivina: "ADIVINA", verdad: "¿VERDAD O MENTIRA?", pasaria: "¿QUÉ PASARÍA SI…?", error: "¿SEGURO?" }
const DURA_GANCHO = 3.6
/** La frase grande con su etiqueta, centrada en (x, y). En vertical la frase ya va en el titular. */
function cartelGancho(g, t, y, frase, x = W / 2) {
  const k = Math.min(seg(t, 0, 0.3), seg(DURA_GANCHO - t, 0, 0.2)); if (k <= 0) return
  en(x, y, () => {
    c.textAlign = "center"; c.textBaseline = "middle"
    const et = ETIQUETAS[g.tipo] || ""
    c.font = "900 52px Archivo, sans-serif"; const we = c.measureText(et).width + 70; rr(-we / 2, -44, we, 88, 26); pinta("#ff7043", 8); c.fillStyle = "#fff"; c.fillText(et, 0, 4)
    if (!frase) return
    c.font = "900 76px Archivo, sans-serif"; const l = [""]
    for (const p of g.texto.split(" ")) { const q = (l[l.length - 1] + " " + p).trim(); if (c.measureText(q).width > 1500 && l[l.length - 1]) l.push(p); else l[l.length - 1] = q }
    const w = Math.max(...l.map((x) => c.measureText(x).width)) + 90, h = l.length * 92 + 40
    rr(-w / 2, 56, w, h, 34); pinta("#ffd23f", 10); c.fillStyle = OUT; l.forEach((x, i) => c.fillText(x, 0, 124 + i * 92))
  }, rebote(k), Math.sin(t * 3) * 0.01)
}
/** Cada tipo mueve las cosas a su manera. */
function objetoGancho(g, o, i, n, x, t, dur, base) {
  const dibuja = (escala = 1) => en(x, 700, () => { c.translate(-x, -700); objeto(o, i, n, x, t + i * 0.45 + 0.5, dur + 2, base) }, escala)
  if (g.tipo === "adivina") { c.save(); c.filter = `brightness(${seg(t, 2.3, 3.2)})`; dibuja(); c.restore(); return }
  if (g.tipo === "pasaria") return dibuja(Math.max(0.001, 1 - seg(t, 1.1, 1.5) + seg(t, 2.6, 3.0)))
  dibuja(g.tipo === "imposible" ? 1 + 0.3 * Math.sin(seg(t, 0, 2.4) * Math.PI) : 1)
}
/** Las señales de cada tipo, encima de los objetos o del personaje. */
function senalGancho(g, t, xs, tx) {
  if (t > DURA_GANCHO) return
  const bola = (x, y, s, color, k) => en(x, y, () => { c.beginPath(); c.arc(0, 0, 58, 0, TAU); pinta(color, 9); c.font = "900 62px Archivo, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.fillText(s, 0, 4) }, k)
  const cx = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : 960
  if (g.tipo === "reto") xs.forEach((x, i) => bola(x, 440, String(i + 1), "#42a5f5", rebote(seg(t, 0.3 + i * 0.3, 0.7 + i * 0.3))))
  if (g.tipo === "verdad") { const si = Math.floor(t * 2) % 2 === 0; bola(cx - 80, 430, "SÍ", "#43a047", si ? 1.25 : 0.9); bola(cx + 80, 430, "NO", "#e53935", si ? 0.9 : 1.25) }
  if (g.tipo === "error" || g.tipo === "adivina") { if (g.tipo === "error" || t < 2.8) bola(g.tipo === "adivina" || tx == null ? cx : tx, 420 + Math.sin(t * 6) * 18, "?", "#ab47bc", rebote(seg(t, 0.2, 0.7))) }
  if (g.tipo === "pasaria" && t > 1.1 && t < 1.8) for (const x of xs) { const k = seg(t, 1.1, 1.8); c.globalAlpha = 1 - k; c.beginPath(); c.arc(x, 700, 60 + k * 200, 0, TAU); c.strokeStyle = "#fff"; c.lineWidth = 24; c.stroke(); c.globalAlpha = 1 }
}

window.dibuja = (e, t) => {
  const V = !!e.vertical, lienzo = document.getElementById("c"), an = V ? 1080 : W, al = V ? 1920 : H
  if (lienzo.width !== an || lienzo.height !== al) { lienzo.width = an; lienzo.height = al }
  c = document.getElementById("c").getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1
  const pj = e.personaje || {}
  quien = PERSONAJES[pj.id] ? pj.id : "tuki"; piel = PIELES[pj.color] || PERSONAJES[quien]; puesto = pj.accesorio || null
  // Miniatura: todo a la derecha, porque el texto va a la izquierda
  const n = e.objetos.length, ver = e.accion !== "fuera", esp = (x) => (e.voltea ? W - x : x)
  const base = V ? (ver ? [0, 1.4, 0.92, 0.72] : [0, 2, 1.45, 1.05]) : null
  const xs = (V ? (ver ? [[], [1155], [1010, 1265], [925, 1100, 1285]] : [[], [960], [765, 1155], [690, 960, 1230]]) : ver ? [[], [1320], [1070, 1600], [880, 1270, 1660]] : [[], [960], [620, 1300], [430, 960, 1490]])[n].map((x) => (e.miniatura ? 1640 : esp(x)))
  const tx = e.miniatura ? 1170 : V ? (ver ? esp(n > 1 ? 715 : n ? 745 : 960) : null) : ver ? esp(n > 2 ? 390 : n ? 470 : 960) : null
  if (V) {
    // El piso queda siempre en el mismo lugar: arriba de los subtítulos
    const z = ZV * (1 + 0.045 * suave(Math.abs(((t / 3.6) % 2) - 1)))
    c.save(); c.beginPath(); c.rect(0, ARRIBA, 1080, ABAJO - ARRIBA); c.clip(); c.translate(540, ABAJO); c.scale(z, z); c.translate(-960, -H)
  } else {
    let [fx, fy, z] = toma(e, t, tx, n ? xs.reduce((a, b) => a + b, 0) / n : null)
    // Con gancho: toma abierta que entra de golpe
    if (e.gancho && t < DURA_GANCHO) [fx, fy, z] = [960, 560, 1 + 0.12 * (1 - suave(seg(t, 0, 0.5))) + 0.04 * seg(t, 0.5, DURA_GANCHO)]
    fx = cl(fx, W / 2 / z, W - W / 2 / z); fy = cl(fy, H / 2 / z, H - H / 2 / z)
    c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-fx, -fy)
  }
  ;(L[e.lugar] || L.laboratorio)(t + (e.reloj || 0))
  e.objetos.forEach((o, i) => { if (O[o.id]) e.gancho && t < DURA_GANCHO ? objetoGancho(e.gancho, o, i, n, xs[i], t, e.dur, base) : objeto(o, i, n, xs[i], t, e.dur, base) })
  if (ver) {
    const p = pose(e, t, n > 0); let x = tx
    if (e.accion === "camina" || e.accion === "corre") { const v = e.accion === "corre" ? 900 : 520, ini = V ? 380 : e.voltea ? W + 200 : -200, d = Math.abs(tx - ini), k = Math.min(1, (t * v) / d); x = lerp(ini, tx, k); if (k < 1) { p.fase = (t * v) / 62; p.inclina = e.accion === "corre" ? 0.16 : 0.06; p.manoI = [-120 - Math.sin(p.fase) * 60, 40]; p.manoD = [120 + Math.sin(p.fase) * 60, 40]; p.ojos = [0.4, 0] } }
    tuki(x, PISO, e.escala || (V ? (n > 1 ? 0.82 : 1) : 1.15), t, p)
  }
  if (e.gancho) senalGancho(e.gancho, t, xs.slice(0, e.objetos.length), tx)
  c.restore()
  if (e.accion === "celebra" || e.cierre) confeti(t)
  if (V) {
    if (e.gancho) cartelGancho(e.gancho, t, 450, false, 540)
    if (e.letrero) en(540, 480, () => { c.translate(-W / 2, -130); letrero(e.letrero, t, e.dur) }, Math.min(0.85, 13 / e.letrero.length))
    return franjas(e, t)
  }
  if (e.letrero) letrero(e.letrero, t, e.dur)
  if (e.gancho) cartelGancho(e.gancho, t, 90, true)
  if (e.entra && t < 0.35) { c.beginPath(); c.rect(0, 0, W, H); c.arc(W / 2, H / 2, (t / 0.35) * 1250, 0, TAU, true); c.fillStyle = "#ff9636"; c.fill("evenodd") }
}
window.CATALOGO = { objetos: Object.keys(O), lugares: Object.keys(L), personajes: Object.keys(PERSONAJES), colores: Object.keys(PIELES) }
