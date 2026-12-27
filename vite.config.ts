import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { site, portal } from './src/content'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      // Keep search engines out until site.allowSearchEngines is set to true.
      name: 'robots-meta',
      transformIndexHtml: (html) =>
        site.allowSearchEngines ? html : html.replace('</head>', '  <meta name="robots" content="noindex, nofollow" />\n  </head>'),
    },
    {
      // Open the connection to the database while the page is still loading.
      name: 'preconnect-supabase',
      transformIndexHtml: (html) => {
        const url = process.env.VITE_SUPABASE_URL || portal.supabaseUrl
        return url ? html.replace('</head>', `  <link rel="preconnect" href="${new URL(url).origin}" crossorigin />\n  </head>`) : html
      },
    },
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
})
