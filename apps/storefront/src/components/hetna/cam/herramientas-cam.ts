// Las herramientas del programa único del CAM, en el orden en que se usan: diseñar → fabricar → probar.
export const PESTANAS = [
  { href: "/cam/disenar", corto: "Diseñar", nombre: "vectores", icono: "disenar", grupo: "Diseñar" },
  { href: "/cam/muebles", corto: "Muebles", nombre: "cocinas y muebles 3D", icono: "muebles", grupo: "Diseñar" },
  { href: "/cam/relieve", corto: "Relieve", nombre: "tallado 3D", icono: "relieve", grupo: "Diseñar" },
  { href: "/cam/accesorios", corto: "Accesorios", nombre: "listos para fabricar", icono: "accesorios", grupo: "Diseñar" },
  { href: "/cam/subir", corto: "2D", nombre: "Router y láser", icono: "2d", grupo: "Fabricar" },
  { href: "/cam/lab", corto: "3D", nombre: "3, 4 y 5 ejes", icono: "3d", grupo: "Fabricar" },
  { href: "/cam/torno", corto: "Torno", nombre: "eje rotativo", icono: "torno", grupo: "Fabricar" },
  { href: "/cam/simulador", corto: "Simulador", nombre: "prueba tu G-code", icono: "simulador", grupo: "Probar" },
]
