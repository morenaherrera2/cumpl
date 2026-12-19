# Arquitectura de Viva Trivia

## Componentes

- **Cliente web:** React, TypeScript y Vite. Una sola aplicación sirve las rutas `/admin`, `/join/:code`, `/play/:code/:participantId` y `/present/:code`.
- **Modo local actual:** `localStorage` conserva los datos y `BroadcastChannel` sincroniza pestañas. Permite desarrollar y probar sin credenciales, pero no conecta celulares distintos.
- **Backend online preparado:** Supabase/PostgreSQL será la fuente de verdad. Realtime distribuirá cambios de partidas, participantes y respuestas.
- **Alojamiento final:** frontend estático independiente. Se configurará en la última etapa, sin afectar otras aplicaciones existentes.

## Seguridad online

Las tablas usan RLS. El administrador ingresa con un nombre y Supabase Auth crea una identidad anónima persistida en su navegador. Los invitados no escriben tablas directamente: `join_game` y `submit_answer` son funciones controladas que verifican código, sesión, estado, pregunta activa y hora del servidor. La respuesta correcta y el puntaje se calculan en PostgreSQL. Existe una restricción única para impedir respuestas duplicadas.

Las partidas guardan `quiz_snapshot`, por lo que editar un cuestionario no cambia sus partidas históricas. El token de sesión del participante se guarda como hash; nunca queda almacenado en texto plano.

## Recuperación

- La sesión local usa un identificador persistente y la URL conserva el participante.
- Supabase Auth renueva la sesión del administrador automáticamente.
- Al reconectar, cada interfaz vuelve a leer la partida completa y después retoma Realtime.
- Los envíos solo se muestran como registrados cuando la función de base de datos confirma la inserción.
- Los relojes visuales se calculan desde `question_ends_at`, definido por el servidor.

## Criterio de ranking

1. Mayor puntaje.
2. Mayor cantidad de aciertos.
3. Menor tiempo acumulado de respuesta.
4. Ingreso más temprano a la partida.
