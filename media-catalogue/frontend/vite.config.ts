import { defineConfig } from "vite";

export default defineConfig({
    base: "/catalogue/",
    server: {
        host: "127.0.0.1",
        port: 5173,
        strictPort: true,
        proxy: {
            "/catalogue/api": "http://127.0.0.1:3000",
            "/catalogue/covers": "http://127.0.0.1:3000"
        }
    }
});