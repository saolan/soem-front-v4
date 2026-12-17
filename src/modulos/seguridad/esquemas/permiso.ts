import { z } from "zod"

// Valores de Accion (../soem/.../compartido/seguridad/Accion.java), en
// MAYÚSCULAS como viajan en el JSON y en los query params.
export const ACCIONES_PERMISO = [
  "BUSCAR",
  "CREAR",
  "MODIFICAR",
  "ELIMINAR",
  "ANULAR",
  "DESPROCESAR",
  "CONVERTIR",
  "IMPRIMIR",
  "PROCESAR",
  "PAGAR",
  "DESCARGAR",
  "GESTIONAR",
  "BLOQUEAR",
  "MOSTRAR",
  "FILTRAR",
  "ACTUALIZAR",
  "CARGAR",
] as const

export type AccionPermiso = (typeof ACCIONES_PERMISO)[number]

/** Texto legible de una acción (`BUSCAR` → `Buscar`). */
export function etiquetaAccion(accion: string): string {
  return accion.charAt(0) + accion.slice(1).toLowerCase()
}

export const OPCIONES_ACCION = ACCIONES_PERMISO.map((valor) => ({
  valor,
  etiqueta: etiquetaAccion(valor),
}))

// Espejo de PermisoDTO (../soem/.../seguridad/dto/PermisoDTO.java). JSON-B
// omite los null: `valor` puede no venir. `valor` (BigDecimal, string
// decimal) es un campo heredado que ya no se usa: no se muestra ni se edita,
// solo se reenvía sin cambios en el PUT. Sin `estado`: la tabla no lo tiene y
// el recurso no admite DELETE.
export const esquemaPermisoDTO = z.object({
  permisoId: z.number().int(),
  descri: z.string(),
  recurso: z.string(),
  accion: z.enum(ACCIONES_PERMISO),
  valor: z.string().nullish(),
})

export type PermisoDTO = z.infer<typeof esquemaPermisoDTO>

// Longitudes máximas de PermisoDTO (@Size).
export const LONGITUDES_PERMISO = {
  descri: 100,
  recurso: 100,
} as const

// @Pattern de PermisoDTO#recurso.
const PATRON_RECURSO = /^[a-z0-9]+(-[a-z0-9]+)*$/

// Replica las reglas de Bean Validation de PermisoDTO con sus mismos
// mensajes. La unicidad de recurso + acción y su inmutabilidad en el PUT las
// valida el back-end (PermisoServicio).
export const esquemaPermisoFormulario = z.object({
  descri: z
    .string()
    .trim()
    .min(1, "La descripción es obligatoria")
    .max(
      LONGITUDES_PERMISO.descri,
      "La descripción no puede superar los 100 caracteres"
    ),
  // Zod 4 ejecuta todas las validaciones aunque una falle: `abort` corta la
  // cadena para mostrar un único mensaje por campo.
  recurso: z
    .string()
    .trim()
    .min(1, { error: "El recurso es obligatorio", abort: true })
    .max(LONGITUDES_PERMISO.recurso, {
      error: "El recurso no puede superar los 100 caracteres",
      abort: true,
    })
    .regex(
      PATRON_RECURSO,
      "El recurso solo admite minúsculas y números separados por '-'"
    ),
  // Sin elegir en el alta vale "": se admite en la entrada y se rechaza al
  // validar, para que el valor validado sea siempre una acción.
  accion: z
    .enum([...ACCIONES_PERMISO, ""], { error: "La acción es obligatoria" })
    .pipe(z.enum(ACCIONES_PERMISO, { error: "La acción es obligatoria" })),
})

/** Valores del formulario (la acción puede no estar elegida). */
export type PermisoFormulario = z.input<typeof esquemaPermisoFormulario>
/** Valores ya validados que se envían al API. */
export type PermisoValidado = z.output<typeof esquemaPermisoFormulario>

export const CAMPOS_PERMISO = [
  "descri",
  "recurso",
  "accion",
] as const satisfies readonly (keyof PermisoFormulario)[]

export const valoresPermisoNuevo: PermisoFormulario = {
  descri: "",
  recurso: "",
  accion: "",
}

/** Valores del formulario a partir del DTO. */
export function aFormularioPermiso(dto: PermisoDTO): PermisoFormulario {
  return {
    descri: dto.descri,
    recurso: dto.recurso,
    accion: dto.accion,
  }
}

/**
 * Cuerpo de POST/PUT: PermisoDTO completo sin `permisoId` (lo ignora). El PUT
 * reemplaza el registro y reenvía `recurso` y `accion`, que deben coincidir
 * con los guardados (PermisoServicio#validarInmutables).
 *
 * `valor` ya no se edita: el alta lo envía null y la edición reenvía el
 * guardado, porque el PUT vacía los campos que llegan null
 * (PermisoMapeador#actualizarEntidadDesdeDto) y borraría el dato heredado.
 */
export function aCuerpoPermiso(
  valores: PermisoValidado,
  valor: string | null = null
) {
  return {
    descri: valores.descri,
    recurso: valores.recurso,
    accion: valores.accion,
    valor,
  }
}

// Campos que acepta `ordenarPor` (PermisoRepositorio#CAMPOS_ORDEN_PERMITIDOS),
// salvo `valor`, que ya no se muestra.
export const CAMPOS_ORDEN_PERMISO = [
  "permisoId",
  "descri",
  "recurso",
  "accion",
] as const

export type CampoOrdenPermiso = (typeof CAMPOS_ORDEN_PERMISO)[number]

// Query params de GET /permisos (PermisoControlador#buscar). `descri` y
// `recurso` filtran por contenido; `accion`, por valor exacto.
export const FILTROS_PERMISO = ["descri", "recurso", "accion"] as const

export type FiltroPermiso = (typeof FILTROS_PERMISO)[number]
