# Registro de pruebas — 16 de diciembre de 2026

## Automatizadas aprobadas

- Cálculo sin puntos para respuestas incorrectas.
- Bonificación por velocidad.
- Desempate determinista por tiempo.
- Generación CSV con UTF-8, separador regional y escape de comillas.
- Ingreso de 100 participantes únicos en el motor local.
- Registro de 100 respuestas y construcción del ranking.
- Prevención de una segunda respuesta del mismo participante.
- Recuperación de participante mediante identificador de sesión.
- Cierre y avance por marcas de tiempo en modo automático.
- Progreso independiente y finalización conjunta en modo individual.

Comando: `npm test`.

## Funcionales verificadas en navegador

- Render del panel y editor del cuestionario de demostración.
- Creación de una partida y generación de código/QR.
- Ingreso de un participante desde una segunda pestaña.
- Sincronización inmediata del participante en el panel.
- Inicio manual y recepción de la pregunta en el participante.
- Confirmación persistente de una respuesta correcta.
- Cierre automático al responder todos, distribución 1/1 y 993 puntos.
- Devolución al participante con explicación.
- Avance por las cuatro preguntas, cierre y podio.
- Pantalla de presentación con distribución y ranking parcial.
- Render responsive a 390 × 844 CSS px.
- Compilación de producción mediante `npm run build`.

Durante la primera ejecución se detectó una carrera entre temporizadores de pestañas que podía conservar una versión sin la respuesta. Se corrigió transmitiendo el estado confirmado completo, fusionando eventos acumulativos y quitando el temporizador escritor de los clientes participantes. La repetición del flujo fue aprobada.

## Pendientes de entorno online

- La interfaz de exportación y su generador CSV están implementados; el navegador rechazó el permiso de descarga durante QA, por lo que no se declara verificada la descarga física.
- Los modos automático e individual tienen pruebas de transición aprobadas, pero aún requieren una ronda visual con varios dispositivos contra el backend real antes del evento.
- RLS, funciones SQL y validación de respuestas deben probarse contra el proyecto Supabase real.
- La carga real de 100 conexiones concurrentes se hará únicamente en el proyecto de pruebas, después de revisar sus cuotas.

## Carga

La prueba automatizada actual cubre 100 participantes en el motor local. No equivale a 100 conexiones de red. La prueba contra el backend real queda reservada para cuando exista el proyecto Supabase de pruebas y no debe ejecutarse contra producción ni contra un plan compartido sin revisar antes sus límites.
