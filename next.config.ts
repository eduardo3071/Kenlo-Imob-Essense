import type { NextConfig } from "next";

// O CRM é 100% autenticado e dinâmico: cada página lê a sessão do usuário,
// então usamos a renderização dinâmica padrão (sem Cache Components).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // A entrada de leads (site, n8n) continua no mesmo endereço: o Next só repassa para a API NestJS.
  async rewrites() {
    const api = (process.env.API_URL?.trim() || (process.env.VERCEL ? "https://essense-crm-api.vercel.app" : "http://localhost:4000")).replace(/\/+$/, "");
    return [{ source: "/api/leads", destination: `${api}/leads` }];
  },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
