import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

// Bygger provsidan för Visa i 3D till node_modules/.prov3d, skilt från appen.
const rot = path.resolve(import.meta.dirname, '../..')
export default {
  // Hela repot som rot, så att Tailwind hittar klasserna i src.
  root: rot,
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.join(rot, 'src') } },
  worker: { format: 'es' },
  build: { outDir: path.join(rot, 'node_modules/.prov3d'), emptyOutDir: true, chunkSizeWarningLimit: 4000, rollupOptions: { input: path.join(import.meta.dirname, 'index.html') } },
}
