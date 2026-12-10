# Refactor de acepciones — fase 2

## Versiones y transición

- Catálogo nativo **1.0** (campo JSON numérico `version: 1`): envoltorio `{version:1, entries:[...]}`. Cada ficha contiene `meanings: [{id,text,revision}]`, con una o más acepciones. La aplicación acepta también el array histórico, convirtiendo cada definición íntegra en una única acepción en memoria. Los archivos públicos históricos permanecen sin cambios hasta adaptar el publicador de issues y aprobar las divisiones; las issues siguen en esquema 1.
- Progreso y exportaciones **2.0** (campo JSON `version: 2`): se aceptan copias v1 y v2. Se preservan todos los campos históricos; no se inventan direcciones ni aciertos por acepción. Los nuevos campos opcionales de evidencia quedan disponibles para fases posteriores; los grados y el motor de aprendizaje no cambian todavía.
- IndexedDB sigue en versión física 1, base `mnemoflux`, almacén `progress`, clave activa `v1`. No se borra ni se renombra nada. La conversión lógica es diferida: leer o exportar no escribe; la primera modificación efectiva se guarda atómicamente como v2, preservando la copia original v1 en `v1-before-migration`.
- El guardado mantiene además `v2-last-good` en la misma transacción. Si una pestaña antigua sobrescribe el registro activo, la copia v2 sobrevive y se bloquean escrituras hasta que el usuario exporte ambas y decida cómo recuperar. Restaurar la última v2 requiere confirmación y conserva el registro desplazado. No hay fusión automática.

## Identidad y edición futura

- El ID de ficha y el ID de acepción son inmutables. La conversión provisional asigna `<id-ficha>-1` a la definición original. La fase editorial asignará identificadores nuevos a las acepciones añadidas, sin reutilizar identificadores eliminados. La separación no se decide por puntuación.
- `revision` empieza en 1; permitirá distinguir cambios semánticos sin cambiar el identificador. El publicador y motor posteriores deberán definir y verificar la actualización de esta revisión y la reevaluación del dominio.
- `meaningRecall` es opcional: `tested` contiene pares ID/revisión evaluados, `recalledIds` identifica los recordados y `wordRecalled` permite evaluar la palabra en los modos asistidos. Los intentos históricos no tienen estos datos y no se reinterpretan.
- La interfaz actual usa temporalmente `meaning`, una proyección derivada de `meanings`. Los datos nativos y las exportaciones no duplican ese campo. Se rechazan versiones desconocidas, IDs duplicados, acepciones vacías y proyecciones inconsistentes.
- Las variantes siguen asociadas a la ficha completa. No se modifica la imagen, el puente, la asociación, el idioma ni la categoría.

## Seguridad y reversión

Antes de actualizar, exportar el progreso desde Ajustes y cerrar las demás pestañas. Las copias locales no sustituyen una copia externa. El código de fase 1 puede exportar un registro v2 en modo de error pero no interpretarlo; **no** revertir a un lector antiguo para continuar practicando sobre v2. Para revertir con progreso reciente, mantener el lector compatible o recuperar mediante exportación/importación; no restaurar ciegamente la copia de migración, pues excluiría repasos posteriores. Las pruebas utilizan un doble transaccional de IndexedDB; aún queda verificar la migración en navegadores reales.

## Pendiente

La fase 3 adaptará el procesador de issues y documentará su esquema 2, sin romper las propuestas pendientes. La fase 5 revisará las divisiones con RAE y otras fuentes y aprobación del propietario. Las fases posteriores activarán la interfaz, el recuerdo parcial, el dominio y las estadísticas. Esta fase no altera el algoritmo ni introduce nuevos significados.
