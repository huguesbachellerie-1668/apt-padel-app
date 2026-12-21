import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Atlantic Padel Team',
    short_name: 'APT Padel',
    description: "Application de gestion Padel pour l'Atlantic Padel Team",
    start_url: '/',
    display: 'standalone',
    background_color: '#F3F6FA',
    theme_color: '#0E223D',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png'
      }
    ]
  };
}
