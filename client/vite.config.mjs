// Vite serves the client during development and creates files ready to deploy.
// This setting gives the browser app one server address for its requests.
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");
    // Checks host-provided settings before values loaded from the selected environment file.
    // This order lets a deployment replace local defaults without editing source files.
    const serverUrl = process.env.VITE_SERVER || process.env.REACT_APP_SERVER ||
        env.VITE_SERVER || env.REACT_APP_SERVER || "http://localhost:5000";

    return {
        plugins: [react()],
        define: {
            "process.env.REACT_APP_SERVER": JSON.stringify(serverUrl),
        },
        server: {
            host: "127.0.0.1",
            port: 3000,
            strictPort: true,
        },
    };
});
