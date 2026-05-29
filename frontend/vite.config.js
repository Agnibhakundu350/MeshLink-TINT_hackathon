import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Listen on all network addresses (0.0.0.0)
    port: 5175,
    strictPort: true,
    hmr: {
      host: true, // Automatically detect and use the client's request host IP for HMR WebSocket
    },
  },
});
