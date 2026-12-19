import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'HetNa CNC',
    short_name: 'HetNa',
    description: 'Marketplace CNC: herramientas, materiales, diseños y servicios',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#142033',
    shortcuts: [
      { name: 'Diseñar (CAM)', short_name: 'Diseñar', url: '/mx/cam/disenar', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'CAM 2D: router, láser, plasma', short_name: 'CAM 2D', url: '/mx/cam/subir', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Simulador CNC', short_name: 'Simulador', url: '/mx/cam/simulador', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
