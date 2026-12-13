// Adresse du backend Django. Par défaut : backend local.
// En production, définir NEXT_PUBLIC_API_URL et NEXT_PUBLIC_MEDIA_URL.
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
export const MEDIA_URL = process.env.NEXT_PUBLIC_MEDIA_URL || "http://localhost:8000";
