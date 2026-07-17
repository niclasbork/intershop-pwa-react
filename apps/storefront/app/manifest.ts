import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Intershop PWA React',
    short_name: 'inTRONICS',
    description: 'React/Next.js Storefront für Intershop Commerce Management',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#232323',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
