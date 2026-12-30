// Fotos de un STL en acabado madera, hechas en el navegador (WebGL2, sin librerías
// ni servicios de paga). Las usa la pantalla "Subir diseños".
//   leerStl()   -> abre el archivo (binario o de texto) y lo acomoda para la foto
//   fotosStl()  -> 3 JPG de 1200 px: portada, frente con medidas y detalle
// Cómo logra el realismo: la pieza se dibuja muchas veces, cada una con una luz y
// un corrimiento distintos, y se promedian. De ahí salen las sombras suaves, los
// huecos oscuros del tallado y los bordes sin dientes. La veta es una fórmula, no
// una imagen, así que no hay texturas de terceros.

export type Tono = "nogal" | "cedro" | "roble"
export const TONOS: { v: Tono; t: string }[] = [
  { v: "nogal", t: "Nogal" },
  { v: "cedro", t: "Cedro" },
  { v: "roble", t: "Roble" },
]
// Color oscuro, medio y claro de cada madera (en luz lineal)
const PALETA: Record<Tono, number[]> = {
  nogal: [0.022, 0.0085, 0.004, 0.075, 0.031, 0.0135, 0.155, 0.071, 0.032],
  cedro: [0.1, 0.024, 0.008, 0.24, 0.066, 0.022, 0.37, 0.125, 0.045],
  roble: [0.155, 0.076, 0.029, 0.33, 0.185, 0.078, 0.5, 0.315, 0.15],
}

type M3 = [number, number, number, number, number, number, number, number, number]
export type PiezaStl = {
  /** 3 vértices de 3 números por triángulo, tal como vienen en el archivo (mm) */
  puntos: Float32Array
  triangulos: number
  /** Cómo se acomoda para la foto: filas = derecha, fondo, arriba */
  giro: M3
}
export type FotosStl = { portada: File; medidas: File; detalle: File; tamano: [number, number, number]; aviso: string }

const TAM_FOTO = 1200
/** Vista 360: CUADROS_360 fotos de una vuelta completa, acomodadas en una hoja de 6 × 6. */
export const CUADROS_360 = 36
export const COLUMNAS_360 = 6
const LADO_360 = 480
// Deja respirar a la pantalla. No usa setTimeout: Chrome lo frena a una vez por segundo
// cuando la pestaña no está a la vista, y las fotos tardaban minutos.
const pausa = () =>
  new Promise<void>((ok) => {
    const c = new MessageChannel()
    c.port1.onmessage = () => {
      c.port1.close()
      ok()
    }
    c.port2.postMessage(0)
  })

// ---------------------------------------------------------------- lectura del STL
export function leerStl(buffer: ArrayBuffer): PiezaStl {
  const n = buffer.byteLength >= 84 ? new DataView(buffer).getUint32(80, true) : 0
  const puntos = n > 0 && buffer.byteLength >= 84 + n * 50 ? leerBinario(buffer, n) : leerTexto(buffer)
  const triangulos = puntos.length / 9
  if (!triangulos) throw new Error("El STL no trae ningún triángulo.")
  for (let i = 0; i < puntos.length; i++) if (!Number.isFinite(puntos[i])) throw new Error("El STL está dañado: trae medidas que no son números.")
  return { puntos, triangulos, giro: acomodar(puntos) }
}

function leerBinario(buffer: ArrayBuffer, n: number) {
  const v = new DataView(buffer)
  const p = new Float32Array(n * 9)
  for (let t = 0, o = 96, k = 0; t < n; t++, o += 50) for (let j = 0; j < 9; j++) p[k++] = v.getFloat32(o + j * 4, true)
  return p
}

function leerTexto(buffer: ArrayBuffer) {
  const texto = new TextDecoder().decode(buffer)
  if (!/^\s*solid/i.test(texto)) throw new Error("El STL está incompleto o no es un STL.")
  const p: number[] = []
  const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/gi
  for (let m = re.exec(texto); m; m = re.exec(texto)) p.push(Number(m[1]), Number(m[2]), Number(m[3]))
  return new Float32Array(p.slice(0, Math.floor(p.length / 9) * 9))
}

function limites(p: Float32Array) {
  const a = [Infinity, Infinity, Infinity]
  const b = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      if (p[i + k] < a[k]) a[k] = p[i + k]
      if (p[i + k] > b[k]) b[k] = p[i + k]
    }
  return { a, b }
}

/** Relieve: la cara plana va abajo. Figura larga: se pone de pie. */
export function acomodar(p: Float32Array): M3 {
  const { a, b } = limites(p)
  const s = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const orden = [0, 1, 2].sort((i, j) => s[i] - s[j])
  const t = orden[0]
  if (s[t] < 0.5 * s[orden[1]]) {
    // Área de triángulos pegados a cada tapa: la más plana es la espalda
    const eps = s[t] * 0.002 + 1e-6
    let abajo = 0
    let arriba = 0
    for (let i = 0; i < p.length; i += 9) {
      const enA = p[i + t] - a[t] < eps && p[i + 3 + t] - a[t] < eps && p[i + 6 + t] - a[t] < eps
      const enB = b[t] - p[i + t] < eps && b[t] - p[i + 3 + t] < eps && b[t] - p[i + 6 + t] < eps
      if (!enA && !enB) continue
      const u = (t + 1) % 3
      const w = (t + 2) % 3
      const ar = Math.abs((p[i + 3 + u] - p[i + u]) * (p[i + 6 + w] - p[i + w]) - (p[i + 6 + u] - p[i + u]) * (p[i + 3 + w] - p[i + w]))
      if (enA) abajo += ar
      else arriba += ar
    }
    const alReves = arriba > abajo * 1.05
    if (t === 2) return alReves ? [-1, 0, 0, 0, 1, 0, 0, 0, -1] : [1, 0, 0, 0, 1, 0, 0, 0, 1]
    if (t === 1) return alReves ? [1, 0, 0, 0, 0, 1, 0, -1, 0] : [-1, 0, 0, 0, 0, 1, 0, 1, 0]
    return alReves ? [0, -1, 0, 0, 0, 1, -1, 0, 0] : [0, 1, 0, 0, 0, 1, 1, 0, 0]
  }
  const l = orden[2]
  if (l !== 2 && s[l] > 1.6 * s[orden[1]]) return l === 0 ? [0, -1, 0, 0, 0, -1, 1, 0, 0] : [1, 0, 0, 0, 0, -1, 0, 1, 0]
  return [1, 0, 0, 0, 1, 0, 0, 0, 1]
}

/** Cuarto de vuelta a mano: "girar" sobre la mesa o "voltear" hacia el frente. */
export function girarPieza(g: M3, como: "girar" | "voltear"): M3 {
  const [x, y, z] = [g.slice(0, 3), g.slice(3, 6), g.slice(6, 9)]
  const menos = (f: number[]) => f.map((v) => (v ? -v : 0))
  return (como === "girar" ? [...menos(y), ...x, ...z] : [...x, ...menos(z), ...y]) as M3
}

// ------------------------------------------------------- normales suaves por vértice
/** Une vértices repetidos y promedia sus caras; respeta las aristas de más de 55°. */
function normales(p: Float32Array) {
  const nv = p.length / 3
  const bits = Math.max(4, Math.ceil(Math.log2(nv * 1.5)))
  const mascara = (1 << bits) - 1
  const tabla = new Int32Array(1 << bits).fill(-1)
  const id = new Int32Array(nv)
  const comoEntero = new Int32Array(p.buffer, p.byteOffset, p.length)
  for (let i = 0; i < nv; i++) {
    // -0 y 0 son el mismo punto
    for (let k = 0; k < 3; k++) if (p[i * 3 + k] === 0) p[i * 3 + k] = 0
    const x = comoEntero[i * 3]
    const y = comoEntero[i * 3 + 1]
    const z = comoEntero[i * 3 + 2]
    let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)
    h = (h ^ (h >>> 15)) & mascara
    for (;;) {
      const o = tabla[h]
      if (o < 0) {
        tabla[h] = i
        id[i] = i
        break
      }
      if (comoEntero[o * 3] === x && comoEntero[o * 3 + 1] === y && comoEntero[o * 3 + 2] === z) {
        id[i] = o
        break
      }
      h = (h + 1) & mascara
    }
  }
  const suma = new Float32Array(p.length)
  const cara = new Float32Array(p.length / 3)
  for (let t = 0; t < p.length / 9; t++) {
    const i = t * 9
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2]
    const vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2]
    const c = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (let k = 0; k < 3; k++) {
      cara[t * 3 + k] = c[k]
      for (let j = 0; j < 3; j++) suma[id[t * 3 + j] * 3 + k] += c[k]
    }
  }
  // Cada punto se manda una sola vez a la tarjeta de video y los triángulos lo
  // señalan por número. Un STL repite cada punto unas 6 veces: así se dibuja
  // varias veces más rápido y ocupa mucha menos memoria.
  const pos = new Float32Array(p.length)
  const nor = new Int16Array(nv * 4)
  const idx = new Uint32Array(nv)
  const numero = new Int32Array(nv).fill(-1)
  let n = 0
  for (let i = 0; i < nv; i++) {
    const o = id[i] * 3
    const f = Math.floor(i / 3) * 3
    let l = Math.hypot(suma[o], suma[o + 1], suma[o + 2])
    const lf = Math.hypot(cara[f], cara[f + 1], cara[f + 2])
    const cos = l && lf ? (suma[o] * cara[f] + suma[o + 1] * cara[f + 1] + suma[o + 2] * cara[f + 2]) / (l * lf) : 0
    const deCara = cos < 0.57
    if (!deCara && numero[id[i]] >= 0) {
      idx[i] = numero[id[i]]
      continue
    }
    if (deCara) l = lf
    else numero[id[i]] = n
    for (let k = 0; k < 3; k++) {
      pos[n * 3 + k] = p[i * 3 + k]
      nor[n * 4 + k] = l ? Math.round(((deCara ? cara[f + k] : suma[o + k]) / l) * 32767) : 0
    }
    idx[i] = n++
  }
  return { pos: pos.slice(0, n * 3), nor: nor.slice(0, n * 4), idx }
}

type Malla = ReturnType<typeof normales>
// Las fotos y la vista 360 usan la misma pieza: se prepara una vez
const mallas = new WeakMap<Float32Array, Malla>()
function mallaDe(p: Float32Array) {
  let m = mallas.get(p)
  if (!m) mallas.set(p, (m = normales(p)))
  return m
}

const CELDAS_360 = 340
/** Versión ligera para la vista 360: ahí la pieza mide 480 px y no se notan detalles más chicos que un pixel. No deja hoyos. */
export function aligerar(p: Float32Array): Float32Array {
  const { a, b } = limites(p)
  const G = CELDAS_360
  const escala = (G - 1) / (Math.max(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1)
  const nv = p.length / 3
  const bits = Math.max(8, Math.ceil(Math.log2(nv)))
  const mascara = (1 << bits) - 1
  const llaves = new Int32Array(1 << bits).fill(-1)
  const cual = new Int32Array(1 << bits)
  const de = new Int32Array(nv)
  const suma = new Float64Array(nv * 3)
  const cuenta = new Int32Array(nv)
  let n = 0
  for (let v = 0; v < nv; v++) {
    const j = v * 3
    const c = (Math.floor((p[j] - a[0]) * escala) * G + Math.floor((p[j + 1] - a[1]) * escala)) * G + Math.floor((p[j + 2] - a[2]) * escala)
    let h = Math.imul(c, 0x9e3779b1)
    h = (h ^ (h >>> 15)) & mascara
    while (llaves[h] !== -1 && llaves[h] !== c) h = (h + 1) & mascara
    if (llaves[h] === -1) {
      llaves[h] = c
      cual[h] = n++
    }
    const q = (de[v] = cual[h])
    for (let k = 0; k < 3; k++) suma[q * 3 + k] += p[j + k]
    cuenta[q]++
  }
  const sale = new Float32Array(p.length)
  let o = 0
  for (let v = 0; v < nv; v += 3) {
    const t = [de[v], de[v + 1], de[v + 2]]
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue
    for (const q of t) for (let k = 0; k < 3; k++) sale[o++] = suma[q * 3 + k] / cuenta[q]
  }
  return sale.slice(0, o)
}

// ---------------------------------------------------------------- programas de dibujo
const V_SOMBRA = `#version 300 es
layout(location=0) in vec3 p; uniform mat3 uG; uniform vec3 uC; uniform float uE; uniform mat4 uL;
void main(){ gl_Position = uL*vec4(uG*(p-uC)*uE,1.); }`
const F_SOMBRA = `#version 300 es
precision highp float; void main(){}`
const V_PIEZA = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
uniform mat3 uG,uV; uniform vec3 uC,uEnc; uniform vec2 uJ,uZ; uniform float uE,uD; uniform bool uMesa;
out vec3 vP,vN;
void main(){
  vP = uMesa ? p : uG*(p-uC)*uE; vN = uMesa ? vec3(0,0,1) : uG*n;
  vec3 v = uV*vP; float w = uD-v.z;
  gl_Position = vec4((v.xy-uEnc.xy*w)*uEnc.z+uJ*w, uZ.x*w+uZ.y, w);
}`
const F_PIEZA = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vP,vN; layout(location=0) out vec4 sale; layout(location=1) out vec4 cob; // color / cuánto cubre: pieza, sombra en la mesa, mesa
uniform mat3 uVeta; uniform mat4 uLs,uLl; uniform sampler2DShadow uSs,uSl;
uniform vec3 uSol,uCielo,uOjo,uLuz,uOsc,uMed,uCla; uniform bool uMesa; uniform float uPiso;
float h3(ivec3 q){ uvec3 u=uvec3(q); uint x=u.x*1597334673u^u.y*3812015801u^u.z*2798796415u; x=(x^(x>>16))*2654435769u; return float((x^(x>>15))>>8)/16777215.; }
float ruido(vec3 x){ ivec3 i=ivec3(floor(x)); vec3 f=fract(x); f=f*f*(3.-2.*f);
  #define H(a,b,c) h3(i+ivec3(a,b,c))
  return mix(mix(mix(H(0,0,0),H(1,0,0),f.x),mix(H(0,1,0),H(1,1,0),f.x),f.y),mix(mix(H(0,0,1),H(1,0,1),f.x),mix(H(0,1,1),H(1,1,1),f.x),f.y),f.z); }
float capas(vec3 x,int n){ float s=0.,a=.5,t=0.; for(int k=0;k<n;k++){ s+=a*ruido(x); t+=a; a*=.62; x=x*2.03+17.3; } return s/t; }
float sombra(sampler2DShadow m,mat4 L,vec3 p,vec3 n,float corr){ vec3 s=(L*vec4(p+n*corr,1.)).xyz*.5+.5; if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1)))) return 1.; return texture(m,vec3(s.xy,s.z-.0006)); }
float brillo(vec3 n,vec3 l,vec3 v,float r){ vec3 h=normalize(l+v); float a=r*r,a2=a*a,nl=max(dot(n,l),0.),nv=max(dot(n,v),.05),nh=max(dot(n,h),0.);
  float d=nh*nh*(a2-1.)+1.,k=a*.5; float F=.04+.96*pow(1.-max(dot(h,v),0.),5.); return nl*F*a2/(3.1416*d*d)/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)); }
void main(){
  if(uMesa){ float s=sombra(uSs,uLs,vP,vec3(0,0,1),.004)*max(uCielo.z,0.)*2., k=sombra(uSl,uLl,vP,vec3(0,0,1),.004);
    float lejos=smoothstep(3.6,1.6,length(vP.xy)*.72); sale=vec4(0); cob=vec4(0,lejos*(.50*(1.-s)+.34*(1.-k)),1,0); return; }
  vec3 q=uVeta*vP; // la veta corre a lo largo de q.y
  float on=capas(vec3(.55,.13,.55)*q,3), fib=capas(vec3(42.,1.45,42.)*q,5), fin=capas(vec3(112.,3.3,112.)*q,3);
  float lin=capas(vec3(13.5,.33,13.5)*q+vec3(1,2,0),4), man=capas(vec3(1.05,.33,1.05)*q+vec3(3,1,0),3);
  float x=q.x+.35+(on-.5)*1.5, z=q.z+1.1, an=fract(sqrt(x*x+z*z*2.2)*6.5), anillo=pow(an,2.2)*smoothstep(1.,.90,an);
  float m=anillo*.42+.30+(fib-.5)*1.05+(lin-.5)*1.15+(man-.5)*.8;
  vec3 c = m<.52 ? mix(uCla,uMed,smoothstep(.10,.52,m)) : mix(uMed,uOsc,smoothstep(.52,.95,m));
  c *= mix(vec3(1),vec3(.42,.35,.29),smoothstep(.60,.76,fin)*.65);
  vec3 n=normalize(vN), v=normalize(uOjo-vP);
  // relieve finísimo de la fibra
  vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1);
  float al=(fib-smoothstep(.6,.76,fin)*.5)*.0022; vec3 g=sign(det)*(dFdx(al)*r1+dFdy(al)*r2);
  if(abs(det)>1e-12) n=normalize(abs(det)*n-clamp(g,-abs(det)*.35,abs(det)*.35));
  if(dot(n,v)<0.) n=normalize(n-2.*dot(n,v)*v);
  float vs=sombra(uSs,uLs,vP,n,.010), vl=sombra(uSl,uLl,vP,n,.010), r=mix(.44,.60,fib);
  vec3 cielo=mix(vec3(1.02,.98,.92),vec3(.90,.96,1.05),uCielo.x*.5+.5)*(.75+.5*max(uCielo.z,0.));
  float cs=max(dot(n,uCielo),0.)*2., cl=max(dot(n,uSol),0.);
  vec3 L=c*(cielo*cs*vs*.62+uLuz*cl*vl+vec3(1.,.93,.84)*.07*(1.-.5*n.z));
  L+=uLuz*brillo(n,uSol,v,r)*vl*1.5+cielo*min(brillo(n,uCielo,v,.62),.6)*vs*.9;
  sale=vec4(L,vs*cs/max((1.+n.z)*.5,.2)); cob=vec4(1,0,0,0);
}`
const V_FIN = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0,1); }`
const F_FIN = `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform float uN; out vec4 sale;
vec3 tono(vec3 x){ x*=1.02; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy), t=textureSize(uB,0); float T=float(t.x); vec4 a=texelFetch(uA,q,0)/uN; vec3 b=texelFetch(uB,q,0).rgb/uN;
  float ao=b.r>0.?a.a/b.r:1.; vec3 m=b.r>0.?a.rgb/b.r:vec3(0);
  m*=mix(vec3(.34,.24,.17),vec3(1),smoothstep(.10,.85,ao)); // pátina en los huecos
  // Sombra de la mesa: se difumina para que no se noten las luces una por una
  float g=0., z=0.;
  if(b.r<.999) for(int k=0;k<40;k++){ float R=sqrt((float(k)+.5)/40.)*T*.014, w=float(k)*2.39996; ivec2 p=clamp(q+ivec2(cos(w)*R,sin(w)*R),ivec2(0),t-1); vec2 e=texelFetch(uB,p,0).gb; g+=e.x; z+=e.y; }
  float s=z>0.?max(0.,g/z-.008):0.;
  vec2 o=min(vec2(q),vec2(t-1-q))/T; s*=smoothstep(0.,.07,min(o.x,o.y)); // nunca se corta en la orilla
  sale=vec4(pow(tono(m),vec3(1./2.2))*b.r+vec3((1.-b.r)*(1.-s)),1); }`

function programa(gl: WebGL2RenderingContext, v: string, f: string) {
  const p = gl.createProgram()!
  for (const [tipo, codigo] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
    const s = gl.createShader(tipo)!
    gl.shaderSource(s, codigo)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Sombreador: ${gl.getShaderInfoLog(s)}`)
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Sombreador: ${gl.getProgramInfoLog(p)}`)
  const u: Record<string, WebGLUniformLocation | null> = {}
  return { p, u: (n: string) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }
}

type V3 = [number, number, number]
const unitario = (a: number[]): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const cruz = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const porCol = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]] // filas -> columnas de WebGL
const aplica = (m: number[], x: number, y: number, z: number): V3 => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]
/** Vista desde un punto de la esfera: filas = derecha, arriba, hacia la cámara. */
function mirar(vuelta: number, altura: number) {
  const a = (vuelta * Math.PI) / 180
  const e = (altura * Math.PI) / 180
  const c: V3 = [Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)]
  const d: V3 = [Math.cos(a), Math.sin(a), 0]
  return [...d, ...cruz(c, d), ...c]
}
/** Matriz (por columnas) de la cámara de sombra que mira desde la dirección l. */
function camaraSombra(l: V3, radio: number) {
  const d = unitario(cruz(Math.abs(l[2]) > 0.95 ? [0, 1, 0] : [0, 0, 1], l))
  const u = cruz(l, d)
  const k = 1 / radio
  return [d[0] * k, u[0] * k, -l[0] * k, 0, d[1] * k, u[1] * k, -l[1] * k, 0, d[2] * k, u[2] * k, -l[2] * k, 0, 0, 0, 0, 1]
}

const LADO = 3 // la pieza se dibuja con su lado mayor de 3 unidades: así la veta siempre luce
type Vista = { m: number[]; dist: number; zoom: number; foco: [number, number]; margen: number }

/**
 * Hace las 3 fotos. `muestras` = cuántas luces se promedian (más = más fino y lento).
 * `plano`: viene de un dibujo 2D, el grosor es de muestra y no se escribe.
 * `soloPortada`: para los paquetes; medidas y detalle regresan la misma portada.
 * `vuelta`: en lugar de las 3 fotos hace la vista 360 (ver vuelta360).
 */
export async function fotosStl(pieza: Pick<PiezaStl, "puntos" | "giro">, nombre: string, tono: Tono, op: { muestras?: number; plano?: boolean; soloPortada?: boolean; vuelta?: boolean; avance?: (p: number) => void } = {}): Promise<FotosStl> {
  const giro = pieza.giro
  const puntos = op.vuelta && pieza.puntos.length > 9 * 250_000 ? aligerar(pieza.puntos) : pieza.puntos
  const TAM = op.vuelta ? LADO_360 : TAM_FOTO
  const pesada = puntos.length > 9 * 600_000
  const N = op.muestras ?? (op.vuelta ? 16 : pesada ? 40 : 56) // piezas muy pesadas: menos pasadas
  const lienzo = document.createElement("canvas")
  lienzo.width = lienzo.height = TAM
  const gl = lienzo.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" })
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) {
    throw new Error("Este navegador no puede hacer las fotos 3D. Usa Chrome o Edge actualizado, o sube tu propia foto.")
  }
  try {
    const { a, b } = limites(puntos)
    const centro = [0, 1, 2].map((k) => (a[k] + b[k]) / 2)
    const s = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const mayor = Math.max(...s)
    if (!(mayor > 0)) throw new Error("El STL no tiene volumen.")
    const escala = LADO / mayor
    const tamano = aplica(giro.map(Math.abs), s[0], s[1], s[2])
    const t3 = tamano.map((v) => v * escala)
    const relieve = tamano[2] < 0.5 * Math.min(tamano[0], tamano[1]) * 1.2
    const piso = -t3[2] / 2 - 0.002
    const malla = mallaDe(puntos)
    await pausa()

    const buf = (loc: number, d: ArrayBufferView, n: number, tipo: number, norma: boolean, paso: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, n, tipo, norma, paso, 0)
    }
    const vaoPieza = gl.createVertexArray()
    gl.bindVertexArray(vaoPieza)
    buf(0, malla.pos, 3, gl.FLOAT, false, 0)
    buf(1, malla.nor, 3, gl.SHORT, true, 8)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, malla.idx, gl.STATIC_DRAW)
    const vaoMesa = gl.createVertexArray()
    gl.bindVertexArray(vaoMesa)
    buf(0, new Float32Array([-9, -9, piso, 9, -9, piso, -9, 9, piso, 9, 9, piso]), 3, gl.FLOAT, false, 0)
    gl.disableVertexAttribArray(1)
    const nv = puntos.length / 3
    if (gl.getError() === gl.OUT_OF_MEMORY) throw new Error("La pieza es demasiado pesada para la memoria de video de esta computadora.")

    // Dos mapas de sombra (cielo y lámpara) y el lienzo donde se van sumando las luces
    const SOM = Math.min(op.vuelta ? 1024 : 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)
    const mapas = [0, 1].map(() => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SOM, SOM)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const f = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, f)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0)
      gl.drawBuffers([gl.NONE])
      return { t, f }
    })
    const textura = () => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, TAM, TAM)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      return t
    }
    const suma = textura()
    const cubre = textura()
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, suma, 0)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, cubre, 0)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
    const prof = gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER, prof)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, TAM, TAM)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, prof)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("La tarjeta de video no aceptó el tamaño de la foto.")

    const pS = programa(gl, V_SOMBRA, F_SOMBRA)
    const pP = programa(gl, V_PIEZA, F_PIEZA)
    const pF = programa(gl, V_FIN, F_FIN)
    const giroGl = porCol(giro)
    // La veta corre a lo alto; en piezas anchas, a lo ancho
    const veta = relieve ? (t3[0] > 1.3 * t3[1] ? [0, 1, 0, 1, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 1, 0, 0, 0, 1]) : [1, 0, 0, 0, 0, 1, 0, 1, 0]
    const radio = Math.hypot(t3[0], t3[1], t3[2]) / 2 + 0.05
    const col = PALETA[tono]

    const dibujar = async (v: Vista, desde: number, fijo?: number[]) => {
      // Encuadre: se proyecta una muestra de puntos y se centra
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      const salto = Math.max(1, Math.floor(nv / 120000))
      for (let i = 0; !fijo && i < nv; i += salto) {
        const g = aplica(giro, (puntos[i * 3] - centro[0]) * escala, (puntos[i * 3 + 1] - centro[1]) * escala, (puntos[i * 3 + 2] - centro[2]) * escala)
        const q = aplica(v.m, g[0], g[1], g[2])
        const w = v.dist - q[2]
        x0 = Math.min(x0, q[0] / w); x1 = Math.max(x1, q[0] / w); y0 = Math.min(y0, q[1] / w); y1 = Math.max(y1, q[1] / w)
      }
      const enc = fijo || [(x0 + x1) / 2 + v.foco[0] * (x1 - x0), (y0 + y1) / 2 + v.foco[1] * (y1 - y0), ((2 * (1 - 2 * v.margen)) / Math.max(x1 - x0, y1 - y0)) * v.zoom]
      const cerca = Math.max(0.05, v.dist - radio - 1)
      const lejos = v.dist + 14
      const zz = [(lejos + cerca) / (lejos - cerca), (-2 * lejos * cerca) / (lejos - cerca)]
      const ojo = [0, 1, 2].map((k) => v.m[6 + k] * v.dist)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const lado = (d: number, ar: number, ha: number) => [0, 1, 2].map((k) => v.m[k] * d + v.m[3 + k] * ar + v.m[6 + k] * ha)
      for (let i = 0; i < N; i++) {
        // Direcciones bien repartidas (sucesión R2): cielo en media esfera, lámpara con tamaño
        const u1 = (0.5 + i * 0.7548776662) % 1
        const u2 = (0.5 + i * 0.5698402911) % 1
        const cz = 1 - u1 * 0.97
        const sz = Math.sqrt(1 - cz * cz)
        const cielo: V3 = [Math.cos(u2 * 6.28318) * sz, Math.sin(u2 * 6.28318) * sz, cz]
        const contra = i % 4 === 3 // 1 de cada 4 es contraluz
        const j1 = (u2 - 0.5) * 0.34, j2 = (((i * 0.6180339) % 1) - 0.5) * 0.34
        // Relieve: luz rasante para que el tallado resalte. Figura: lámpara al frente e izquierda.
        const L = relieve ? (contra ? lado(0.75 + j1, 0.5 + j2, 0.75) : lado(-0.86 + j1, 0.70 + j2, 0.52)) : contra ? lado(0.9 + j1, 0.55 + j2, -0.35) : lado(-0.75 + j1, 0.62 + j2, 0.72)
        if (relieve) L[2] = Math.max(L[2], 0.42)
        const sol = unitario(L)
        const luz = contra ? [1.5, 1.5, 1.6] : [3.5, 3.0, 2.4]
        const mats = [camaraSombra(cielo, radio), camaraSombra(sol, radio)]
        gl.enable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.useProgram(pS.p)
        gl.uniformMatrix3fv(pS.u("uG"), false, giroGl)
        gl.uniform3fv(pS.u("uC"), centro)
        gl.uniform1f(pS.u("uE"), escala)
        gl.bindVertexArray(vaoPieza)
        gl.viewport(0, 0, SOM, SOM)
        gl.enable(gl.POLYGON_OFFSET_FILL)
        gl.polygonOffset(1.5, 2)
        mapas.forEach((m, k) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, m.f)
          gl.clear(gl.DEPTH_BUFFER_BIT)
          gl.uniformMatrix4fv(pS.u("uL"), false, mats[k])
          gl.drawElements(gl.TRIANGLES, nv, gl.UNSIGNED_INT, 0)
        })
        gl.disable(gl.POLYGON_OFFSET_FILL)
        // La pasada que se ve: primero sólo profundidad por luz, luego se suma
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
        gl.viewport(0, 0, TAM, TAM)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.useProgram(pP.p)
        mapas.forEach((m, k) => {
          gl.activeTexture(gl.TEXTURE0 + k)
          gl.bindTexture(gl.TEXTURE_2D, m.t)
        })
        gl.uniform1i(pP.u("uSs"), 0)
        gl.uniform1i(pP.u("uSl"), 1)
        gl.uniformMatrix4fv(pP.u("uLs"), false, mats[0])
        gl.uniformMatrix4fv(pP.u("uLl"), false, mats[1])
        gl.uniformMatrix3fv(pP.u("uG"), false, giroGl)
        gl.uniformMatrix3fv(pP.u("uV"), false, porCol(v.m))
        gl.uniformMatrix3fv(pP.u("uVeta"), false, porCol(veta))
        gl.uniform3fv(pP.u("uC"), centro)
        gl.uniform1f(pP.u("uE"), escala)
        gl.uniform1f(pP.u("uD"), v.dist)
        gl.uniform3fv(pP.u("uEnc"), enc)
        gl.uniform2fv(pP.u("uZ"), zz)
        const f1 = (i * 0.7548776662 + 0.25) % 1, f2 = (i * 0.5698402911 + 0.65) % 1
        const carpa = (f: number) => (f < 0.5 ? Math.sqrt(2 * f) - 1 : 1 - Math.sqrt(2 - 2 * f)) // bordes suaves
        gl.uniform2f(pP.u("uJ"), (carpa(f1) * 2) / TAM, (carpa(f2) * 2) / TAM)
        gl.uniform3fv(pP.u("uSol"), sol)
        gl.uniform3fv(pP.u("uCielo"), cielo)
        gl.uniform3fv(pP.u("uOjo"), ojo)
        gl.uniform3fv(pP.u("uLuz"), luz)
        gl.uniform3fv(pP.u("uOsc"), col.slice(0, 3))
        gl.uniform3fv(pP.u("uMed"), col.slice(3, 6))
        gl.uniform3fv(pP.u("uCla"), col.slice(6, 9))
        gl.depthFunc(gl.LEQUAL)
        for (const color of [false, true]) {
          gl.colorMask(color, color, color, color)
          if (color) {
            gl.enable(gl.BLEND)
            gl.blendFunc(gl.ONE, gl.ONE)
          }
          gl.uniform1i(pP.u("uMesa"), 0)
          gl.bindVertexArray(vaoPieza)
          gl.drawElements(gl.TRIANGLES, nv, gl.UNSIGNED_INT, 0)
          gl.uniform1i(pP.u("uMesa"), 1)
          gl.bindVertexArray(vaoMesa)
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        }
        gl.disable(gl.BLEND)
        if (i % 3 === 2) {
          gl.flush()
          op.avance?.((desde + (i + 1) / N) / (op.vuelta ? CUADROS_360 : op.soloPortada ? 1 : 3))
          await pausa()
          if (gl.isContextLost()) throw new Error("La tarjeta de video se quedó sin memoria. Cierra otras pestañas e intenta de nuevo.")
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.disable(gl.DEPTH_TEST)
      gl.useProgram(pF.p)
      ;[suma, cubre].forEach((t, k) => {
        gl.activeTexture(gl.TEXTURE0 + k)
        gl.bindTexture(gl.TEXTURE_2D, t)
      })
      gl.uniform1i(pF.u("uA"), 0)
      gl.uniform1i(pF.u("uB"), 1)
      gl.uniform1f(pF.u("uN"), N)
      gl.bindVertexArray(vaoMesa)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // Se copia a un lienzo normal con fondo blanco
      const c = document.createElement("canvas")
      c.width = c.height = TAM
      const x = c.getContext("2d")!
      x.fillStyle = "#fff"
      x.fillRect(0, 0, TAM, TAM)
      x.drawImage(lienzo, 0, 0)
      const px = (nx: number) => (nx * enc[2] * TAM) / 2 + TAM / 2
      return { c, x, caja: { x0: px(x0 - enc[0]), x1: px(x1 - enc[0]), y0: TAM - px(y1 - enc[1]), y1: TAM - px(y0 - enc[1]) } }
    }

    const vistas: Vista[] = relieve
      ? [
          { m: mirar(-14, 62), dist: 9, zoom: 1, foco: [0, 0], margen: 0.035 },
          { m: mirar(0, 90), dist: 400, zoom: 1, foco: [0, 0], margen: 0.14 },
          { m: mirar(-22, 46), dist: 7, zoom: 2.1, foco: [0.1, 0.02], margen: 0.05 },
        ]
      : [
          { m: mirar(-28, 16), dist: 10, zoom: 1, foco: [0, 0], margen: 0.03 },
          { m: mirar(0, 0), dist: 400, zoom: 1, foco: [0, 0], margen: 0.14 },
          { m: mirar(-18, 12), dist: 8, zoom: 2.2, foco: [0, 0.2], margen: 0.05 },
        ]
    const base = nombre.replace(/\.[^.]+$/, "")
    const aArchivo = (c: HTMLCanvasElement, cual: string) =>
      new Promise<File>((ok, mal) =>
        c.toBlob((bl) => (bl ? ok(new File([bl], `${base}-${cual}.jpg`, { type: "image/jpeg" })) : mal(new Error("No se pudo guardar la foto."))), "image/jpeg", 0.92)
      )
    if (op.vuelta) {
      // El encuadre es el mismo en toda la vuelta: si no, la pieza se agranda y se encoge al girar
      const altura = relieve ? 48 : 18
      const dist = 9
      const [ca, sa] = [Math.cos((altura * Math.PI) / 180), Math.sin((altura * Math.PI) / 180)]
      let ancho = 0, arriba = -Infinity, abajo = Infinity
      const salto = Math.max(1, Math.floor(nv / 120000))
      for (let i = 0; i < nv; i += salto) {
        const [x, y, z] = aplica(giro, (puntos[i * 3] - centro[0]) * escala, (puntos[i * 3 + 1] - centro[1]) * escala, (puntos[i * 3 + 2] - centro[2]) * escala)
        const r = Math.hypot(x, y) // lo más lejos que llega este punto al dar la vuelta
        ancho = Math.max(ancho, r / (dist - z * sa - r * ca * 0.5))
        for (const q of [r, -r]) {
          const alto = (z * ca + q * sa) / (dist - z * sa + q * ca)
          arriba = Math.max(arriba, alto)
          abajo = Math.min(abajo, alto)
        }
      }
      const enc360 = [0, (arriba + abajo) / 2, 0.95 / Math.max(ancho, (arriba - abajo) / 2)]
      const hoja = document.createElement("canvas")
      hoja.width = hoja.height = TAM * COLUMNAS_360
      const x = hoja.getContext("2d")!
      for (let k = 0; k < CUADROS_360; k++) {
        const v = { m: mirar(-14 + (k * 360) / CUADROS_360, altura), dist, zoom: 1, foco: [0, 0] as [number, number], margen: 0 }
        x.drawImage((await dibujar(v, k, enc360)).c, (k % COLUMNAS_360) * TAM, Math.floor(k / COLUMNAS_360) * TAM)
      }
      const f = await new Promise<File>((ok, mal) => hoja.toBlob((bl) => (bl ? ok(new File([bl], `${base}-360.jpg`, { type: "image/jpeg" })) : mal(new Error("No se pudo guardar la vista 360."))), "image/jpeg", 0.85))
      return { portada: f, medidas: f, detalle: f, tamano: [tamano[0], tamano[1], tamano[2]], aviso: "" }
    }
    const f1 = await dibujar(vistas[0], 0)
    if (op.soloPortada) {
      const f = await aArchivo(f1.c, "portada")
      return { portada: f, medidas: f, detalle: f, tamano: [tamano[0], tamano[1], tamano[2]], aviso: "" }
    }
    const f2 = await dibujar(vistas[1], 1)
    const f3 = await dibujar(vistas[2], 2)
    const dudoso = mayor < 15 || mayor > 3000
    // Si la medida es rara (quizá viene en pulgadas o metros) no se escribe en la foto
    if (!dudoso) ponerMedidas(f2.x, f2.caja, tamano[0], relieve ? tamano[1] : tamano[2], op.plano ? 0 : relieve ? tamano[2] : tamano[1])
    return {
      portada: await aArchivo(f1.c, "portada"),
      medidas: await aArchivo(f2.c, "medidas"),
      detalle: await aArchivo(f3.c, "detalle"),
      tamano: tamano.map((v) => Math.round(v * 10) / 10) as [number, number, number],
      aviso: dudoso ? `El archivo mide ${mm(mayor)} en su lado mayor. Revisa si está en milímetros; no puse medidas en la foto.` : "",
    }
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}

export const mm = (v: number) => `${(Math.round(v * 10) / 10).toLocaleString("es-MX")} mm`

export function ponerMedidas(x: CanvasRenderingContext2D, c: { x0: number; x1: number; y0: number; y1: number }, ancho: number, alto: number, fondo: number) {
  x.strokeStyle = x.fillStyle = "#3C2A1E"
  x.lineWidth = 3
  x.font = "bold 30px system-ui, 'Segoe UI', Arial, sans-serif"
  x.textAlign = "center"
  x.textBaseline = "middle"
  const raya = (...p: number[]) => {
    x.beginPath()
    x.moveTo(p[0], p[1])
    x.lineTo(p[2], p[3])
    x.stroke()
  }
  const letrero = (t: string) => {
    const w = x.measureText(t).width + 24
    x.fillStyle = "#fff"
    x.fillRect(-w / 2, -22, w, 44)
    x.fillStyle = "#3C2A1E"
    x.fillText(t, 0, 1)
  }
  const y = Math.min(c.y1 + 56, TAM_FOTO - 84)
  raya(c.x0, y, c.x1, y)
  for (const v of [c.x0, c.x1]) raya(v, y - 13, v, y + 13)
  x.save()
  x.translate((c.x0 + c.x1) / 2, y)
  letrero(mm(ancho))
  x.restore()
  const q = Math.max(c.x0 - 56, 44)
  raya(q, c.y0, q, c.y1)
  for (const v of [c.y0, c.y1]) raya(q - 13, v, q + 13, v)
  x.save()
  x.translate(q, (c.y0 + c.y1) / 2)
  x.rotate(-Math.PI / 2)
  letrero(mm(alto))
  x.restore()
  if (!fondo) return
  x.font = "600 25px system-ui, 'Segoe UI', Arial, sans-serif"
  x.fillText(`Fondo: ${mm(fondo)}`, TAM_FOTO / 2, TAM_FOTO - 34)
}

/** La pieza dando una vuelta completa, con el mismo acabado de las fotos. No lleva el modelo: sólo imágenes. */
export async function vuelta360(pieza: Pick<PiezaStl, "puntos" | "giro">, nombre: string, tono: Tono, op: { muestras?: number; avance?: (p: number) => void } = {}): Promise<File> {
  return (await fotosStl(pieza, nombre, tono, { ...op, vuelta: true })).portada
}
