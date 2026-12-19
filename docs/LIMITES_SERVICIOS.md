# Servicios y límites revisados

Revisión: 16 de diciembre de 2026. Las cuotas cambian; deben volver a verificarse antes de publicar.

## Supabase Free

- 200 conexiones Realtime concurrentes.
- 100 mensajes Realtime por segundo y 100 ingresos a canales por segundo.
- 2 millones de mensajes Realtime por mes.
- Base PostgreSQL de 500 MB, 5 GB de egreso y 1 GB de archivos.
- 500.000 ejecuciones de Edge Functions.
- Dos proyectos gratuitos activos. Un proyecto puede pausarse tras una semana de inactividad.
- Cuando se supera una cuota gratuita pueden aplicarse restricciones; el plan Free no genera sobreconsumo pago automático.

Fuentes oficiales:

- https://supabase.com/docs/guides/realtime/limits
- https://supabase.com/pricing
- https://supabase.com/docs/guides/platform/billing-faq

### Evaluación para esta trivia

100 participantes + administrador + presentación son aproximadamente 102 conexiones, por debajo de 200. Sin embargo, una actualización enviada simultáneamente a más de 100 clientes queda muy cerca —o puede superar según el patrón de fan-out— el límite de 100 mensajes por segundo. Por eso el objetivo de 100 personas no debe considerarse garantizado en Free hasta realizar la prueba de carga real.

Recomendación: probar con 100 dispositivos virtuales en un proyecto aislado. Si hay rechazos o retrasos, limitar el evento gratuito a 80–90 participantes o solicitar autorización para un plan con mayor capacidad. No se activará un plan pago sin aprobación.

## Hosting estático

### Cloudflare Pages / Workers Free

- Solicitudes a archivos estáticos gratis e ilimitadas.
- Hasta 500 compilaciones mensuales en Pages Free, una compilación simultánea.
- Las Functions consumen la cuota de Workers; este proyecto no las necesita si Supabase contiene el backend.

Fuentes oficiales:

- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/workers/platform/pricing/

Es la opción recomendada para la etapa final porque aísla este proyecto de la aplicación existente en Netlify y el frontend es completamente estático.

### Netlify Free

- 300 créditos mensuales con límite rígido y sin recarga automática.
- Un despliegue de producción consume 15 créditos; 1 GB de ancho de banda consume 20; 10.000 solicitudes web consumen 2.
- Al agotar los créditos, los proyectos gratuitos se pausan hasta el próximo ciclo.

Fuentes oficiales:

- https://www.netlify.com/pricing/
- https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/

Como los créditos se comparten a nivel de cuenta, publicar allí podría competir con la aplicación de sorteos existente. Se mantiene la compatibilidad con Netlify, pero no es la primera recomendación.

## Estimación del evento

El paquete inicial comprimido es de aproximadamente 112 KB de JavaScript y 7 KB de CSS, más HTML y fuentes. Para 100 participantes el tráfico estático es pequeño; la restricción relevante es el pico de Realtime, no el alojamiento del frontend. Las imágenes personalizadas deben optimizarse antes de cargarlas para no consumir egreso innecesario.
