import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// The app as a Claude artifact: same screens and logic, no network and no service worker.
// Data lives in the browser through artifact/supabase.ts. Build with `npm run build:artifact`.
export default defineConfig({
  base: './',
  build: { outDir: 'dist-artifact' },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'lootka-artifact',
      enforce: 'pre',
      transformIndexHtml: (html) =>
        html.replace(
          '</title>',
          '</title>\n    <meta name="claude:search" content="Lootka, a family money game. Build a family of doodle heroes, add bank statements as PDF files, and see a monthly money map, balances and missions. A phone-sized app with a light blue start screen and yellow buttons; this copy keeps its data in the browser." />',
        ),
      async resolveId(source, importer) {
        if (source === 'virtual:pwa-register') return at('./artifact/pwa-register.ts')
        const found = await this.resolve(source, importer, { skipSelf: true })
        return found?.id === at('./src/lib/supabase.ts') ? at('./artifact/supabase.ts') : null
      },
    },
  ],
})
