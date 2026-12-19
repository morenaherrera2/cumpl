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

La versión pública está en https://viva-trivia-eight.vercel.app. La administradora ingresa en `/admin` con su cuenta de Supabase Auth; los participantes entran con el código de la partida. Vercel usa `vercel.json` para servir las rutas directas de la aplicación y necesita `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en el entorno de Producción.

El proyecto de Vercel aún no tiene conexión automática con GitHub. Para publicar cambios desde esta carpeta, ejecutá `npx vercel deploy --prod` con la cuenta de Vercel conectada.
