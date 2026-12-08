// Ronda 10: /cotizar/router-cnc (servidor) y /cotizar (navegador) deben dar el
// MISMO precio para la misma pieza, y el rango debe contener el número puntual.
import assert from "node:assert/strict"
import { test } from "node:test"

import { estimar, MATERIALES, piezaAMano } from "./estimador"
import { precioParaMostrar, cuConIva } from "./precio-mostrar"
import { precioDesglosado } from "../../../../../packages/api/src/lib/precio-instantaneo"

const casos = [
  { material: "Triplay 12 mm", largo: 600, ancho: 400, cantidad: 10, complejidad: "normal" as const },
  { material: "MDF 6 mm", largo: 300, ancho: 200, cantidad: 25, complejidad: "sencillo" as const },
  { material: "Melamina 16 mm", largo: 900, ancho: 450, cantidad: 4, complejidad: "calado" as const },
  { material: "Triplay 15 mm", largo: 100, ancho: 100, cantidad: 1, complejidad: "normal" as const },
]

for (const c of casos) {
  test(`router ${c.material} ${c.largo}×${c.ancho} ×${c.cantidad}: servidor = /cotizar`, () => {
    const m = MATERIALES.find((x) => x.nombre === c.material)!
    const cli = estimar({ servicio: "router", pieza: piezaAMano(c.largo, c.ancho, 0, c.complejidad, false), material: m, cantidad: c.cantidad })
    const srv = precioDesglosado({ servicio: "router", material: c.material, largo: c.largo / 10, ancho: c.ancho / 10, cantidad: c.cantidad, complejidad: c.complejidad })
    assert.ok(cli.ok && srv.ok)
    if (!cli.ok || !srv.ok) return
    assert.equal(srv.precio.recomendado, cli.total)
    assert.equal(srv.precio.minimo, cli.min)
    assert.equal(srv.precio.maximo, cli.max)
    // El rango contiene el puntual, y lo que se muestra también
    assert.ok(cli.min <= cli.total && cli.total <= cli.max)
    const v = precioParaMostrar(cli, c.cantidad)
    assert.ok(v.minConIva <= v.totalConIva && v.totalConIva <= v.maxConIva)
    assert.equal(v.cuConIva, cuConIva(cli.total, c.cantidad))
    assert.ok(Math.abs(srv.precio.total - v.totalConIva) < 0.02, `${srv.precio.total} vs ${v.totalConIva}`)
  })
}

test("c/u con IVA: total con IVA entre piezas", () => {
  assert.equal(cuConIva(1000, 10), 116)
  assert.equal(cuConIva(1000, 0), 1160)
})
