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
- En modo individual, cada participante progresa a su ritmo.
- Al terminar se habilitan las exportaciones CSV de participantes, respuestas y ranking.

## Exportaciones

Los CSV usan punto y coma y UTF-8 con BOM para abrir correctamente en Excel en configuraciones regionales en español. También pueden importarse directamente en Google Sheets.

## Etapa final pendiente

La publicación y conexión real requieren crear o seleccionar un proyecto Supabase, aplicar la migración, configurar el administrador y cargar las variables de `.env.example`. Después se compila y publica el directorio `dist` en el proveedor elegido.
