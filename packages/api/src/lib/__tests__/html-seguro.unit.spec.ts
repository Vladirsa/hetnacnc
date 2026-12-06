import { htmlArticulo, htmlSeguro } from "../html-seguro"

describe("HTML del blog", () => {
  it("quita scripts y eventos y deja imágenes https", () => {
    const sucio = `<h2>Hola</h2><img src=x onerror=alert(1)><img src="https://f.hetnacnc.com/a.jpg" alt="pieza" onload="x()"><script>alert(1)</script><p onclick="x">t</p>`
    expect(htmlArticulo(sucio)).toBe(`<h2>Hola</h2><img src="https://f.hetnacnc.com/a.jpg" alt="pieza" loading="lazy"><p>t</p>`)
  })
  it("htmlSeguro sigue sin imágenes", () => {
    expect(htmlSeguro(`<img src="https://a/b.jpg">x`)).toBe("x")
  })
  it("no deja ligas javascript:", () => {
    expect(htmlArticulo(`<a href="jav&#x61;script:alert(1)">x</a>`)).toBe("<a>x</a>")
  })
})
