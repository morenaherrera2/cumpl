# Uso local

1. Instalá Node.js 20 o superior.
2. Ejecutá `npm install` y luego `npm run dev`.
3. Abrí `http://localhost:5173/admin`.
4. Usá el cuestionario de demostración o creá uno nuevo.
5. Creá una partida y abrí la pantalla de presentación desde el control en vivo.
6. Abrí el enlace de participación en otras pestañas. Para simular personas distintas, usá ventanas privadas o perfiles de navegador separados.

## Flujo del administrador

- Los cambios del cuestionario se guardan automáticamente.
- En la sala de espera se puede abrir/cerrar el ingreso y eliminar participantes.
- En modo manual, el administrador inicia, pausa, cierra cada pregunta y avanza.
- En modo automático, la aplicación cierra y avanza según los tiempos configurados.
- Por defecto, cada pregunta dura 15 segundos. Si todos los participantes activos responden antes, se cierra en ese momento; el resultado se muestra 2 segundos y comienza la siguiente pregunta. Este ajuste se aplica a las partidas nuevas.
- En modo individual, cada participante progresa a su ritmo.
- Al terminar se habilitan las exportaciones CSV de participantes, respuestas y ranking.

## Exportaciones

Los CSV usan punto y coma y UTF-8 con BOM para abrir correctamente en Excel en configuraciones regionales en español. También pueden importarse directamente en Google Sheets.

## Versión online

La aplicación está publicada en https://viva-trivia-eight.vercel.app. La administradora abre `/admin`, escribe su nombre y entra sin contraseña. Supabase guarda una sesión anónima en ese navegador; para conservar el acceso a las partidas, usá el mismo navegador y no borres sus datos. Desde el control en vivo comparte el código o enlace de participación; cada persona puede entrar desde su propio celular.

El backend de Supabase usa las migraciones de `supabase/migrations/`. Las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` están configuradas en el entorno de Producción de Vercel. Los cambios posteriores se publican con `npx vercel deploy --prod` desde la carpeta del proyecto.
