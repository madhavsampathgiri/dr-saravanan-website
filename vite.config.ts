import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { site } from './src/content'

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
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
})
