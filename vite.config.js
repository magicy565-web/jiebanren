import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    outDir: 'dist/react-space',
    emptyOutDir: true,
    rollupOptions: {
      input: 'react-space/src/main.jsx',
      output: {
        entryFileNames: 'assets/react-space.js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/react-space.[ext]'
      }
    }
  },
  server: { port: 5174 }
})
