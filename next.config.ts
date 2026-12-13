import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Les adresses de l'API Django finissent par « / » : ne pas les rediriger (relais src/app/api)
  skipTrailingSlashRedirect: true,
  // Dossier de compilation séparé possible (NEXT_DIST_DIR) : deux serveurs de dev ne doivent jamais partager .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
