import { test } from "node:test"
import assert from "node:assert/strict"
import { limpiarNombre, limpiarServicios } from "../limpiar-directorio"

// Textos con la forma que trae la hoja de prospectos (datos inventados para la prueba)

test("Instagram: deja sólo la biografía, sin cuenta ni contadores", () => {
  const s = limpiarServicios(
    '1,123 Followers, 6,248 Following, 786 Posts - Regalos | Grabado láser (@cuentaprueba) on Instagram: "Personalizamos MDF y acrílico" 502 Followers, 2 Following'
  )
  assert.equal(s, "Personalizamos MDF y acrílico")
})

test("Instagram en español", () => {
  const s = limpiarServicios('493 seguidores 1,982 seguidos, 149 publicaciones - CORTE CNC (@cuenta) en Instagram: "Cortamos aluminio y MDF"')
  assert.equal(s, "Cortamos aluminio y MDF")
})

test("Facebook: sin fecha, contadores ni publicaciones de otras páginas", () => {
  const s = limpiarServicios(
    "Sep 20, 2026 · Taller Prueba, Monterrey. 3,681 followers · 4 talking about this. Venta de router CNC y corte. Aug 18, 2025 · Otra Empresa corta MDF"
  )
  assert.equal(s, "Venta de router CNC y corte.")
})

test("Facebook: la ficha «Page ·» con dirección y teléfono se quita completa", () => {
  const s = limpiarServicios("Corte plasma · Page · Event Planner · <strong>Calle Falsa #32, Xalapa, Mexico</strong> · +52 228 000 0000 · correo@ejemplo.com · Closed now")
  assert.equal(s, "Corte plasma")
})

test("nunca deja teléfonos ni correos, aunque vengan cortados", () => {
  const s = limpiarServicios("Corte láser. Contáctanos al 241 000 00 00. WhatsApp: +5281000000000 📧ventas@ejemplo.com DUDAS: info@")
  assert.doesNotMatch(s, /\d{3}.?\d{3}.?\d{2}|@/)
  assert.equal(s, "Corte láser.")
})

test("deja intactas las medidas y tolerancias", () => {
  const s = limpiarServicios("Maquinados CNC (±0.0005&quot;) y corte láser hasta 19mm, mesa de 1500 x 3000 mm")
  assert.equal(s, 'Maquinados CNC (±0.0005") y corte láser hasta 19mm, mesa de 1500 x 3000 mm')
})

test("celdas vacías y etiquetas cortadas", () => {
  assert.equal(limpiarServicios("NA"), "")
  assert.equal(limpiarServicios("Servicio de: CORTE y GRABADO <strong"), "Servicio de: CORTE y GRABADO")
})

test("nombre: entidades y errores de fórmula", () => {
  assert.equal(limpiarNombre("C&amp;W Ingeniería"), "C&W Ingeniería")
  assert.equal(limpiarNombre("#ERROR! (Formula parse error.)"), "")
})

test("Página de Facebook guardada como texto: queda la publicación, sin títulos ni fecha", () => {
  assert.equal(
    limpiarServicios("# Taller Prueba ## Posts ### Taller Prueba · 2026-01-02T05:53:45+00:00 Corte láser CNC y soldadura"),
    "Corte láser CNC y soldadura"
  )
  assert.equal(limpiarServicios("1 was here. Herrería y corte plasma"), "Herrería y corte plasma")
})

test("Letras de adorno de Instagram quedan como letras normales", () => {
  assert.equal(limpiarServicios("𝐋𝐄𝐓𝐑𝐄𝐑𝐎𝐒 𝐏𝐀𝐑𝐀 𝐓𝐔 𝐍𝐄𝐆𝐎𝐂𝐈𝐎"), "LETREROS PARA TU NEGOCIO")
})
