# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

static HTML/CSS + una función serverless (delegated: se eligió HTML/CSS estático escrito a mano por rendimiento; la función Node solo valida el formulario).

## Users
Pacientes adultos de Santo Domingo que buscan una clínica dental de barrio. Llegan desde el móvil, a menudo con ansiedad antes de una cita (miedo al dolor o a un presupuesto); quieren pedir cita sin llamar si no quieren, y saber dónde está la clínica y cuándo abre. (Inferido del brief: no hay usuario que confirme. Negocio FICTICIO de demostración.)

## Product Purpose
Landing de una clínica dental ficticia («Clínica Dental Alba», demostración) cuyo éxito es que el visitante pida una cita. Es una pieza de portafolio del autor: debe mostrar SEO local + GEO (Schema.org, llms.txt), formulario seguro y rendimiento (Lighthouse móvil ≥95).

## Positioning
Cita en la primera pantalla y un tono que baja la ansiedad: explicar qué ocurre en cada visita sin tecnicismos. Sin cifras, premios ni reseñas inventadas.

## Constraints
- Todo dato (nombre, teléfono 555-01xx, dirección «Calle de la Demostración») es ficticio y se rotula «demostración».
- Sin testimonios, ratings, precios ni cifras. Fotos solo con licencia (Wikimedia Commons) con crédito visible.
- Cal.com por enlace (variable `CAL_URL`); si está vacío, botón alternativo de llamada (y WhatsApp si `WHATSAPP` existe).
