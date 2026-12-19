# Viva Trivia

Aplicación web multijugador para trivias en vivo. Incluye panel de administración, experiencia móvil del participante, pantalla de presentación, tres modalidades, ranking, podio y exportaciones.

## Comandos

```bash
npm install
npm run dev
npm test
npm run build
```

Copiá `.env.example` como `.env.local` solamente al conectar el backend. Nunca coloques una clave `service_role` en el frontend.

La documentación está en `docs/`, incluido el análisis actualizado de límites gratuitos. El esquema de base de datos y sus políticas de seguridad están en `supabase/migrations/`.

Para la etapa de publicación se recomienda Cloudflare Pages para no compartir los créditos de la cuenta de Netlify existente. El proyecto también incluye reglas SPA y encabezados de seguridad compatibles con hosting estático.
