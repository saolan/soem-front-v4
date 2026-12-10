import { z } from "zod"

// Espejo de FormPagoDTO (../soem/.../configuracion/dto/FormPagoDTO.java).
// `refere` es opcional: JSON-B omite la propiedad cuando es null.
export const esquemaFormPagoDTO = z.object({
  formPagoId: z.number().int(),
  dimmId: z.number().int(),
  descri: z.string(),
  refere: z.string().nullish(),
  tipo: z.string(),
  tipo2: z.string(),
  modulo: z.string(),
  estado: z.boolean(),
})

export type FormPagoDTO = z.infer<typeof esquemaFormPagoDTO>

// Longitudes máximas de FormPagoDTO (@Size).
export const LONGITUDES_FORMA_PAGO = {
  descri: 100,
  refere: 32,
  tipo: 2,
  tipo2: 6,
  modulo: 15,
} as const

const obligatorio = (mensaje: string, max: number, mensajeMax: string) =>
  z.string().trim().min(1, mensaje).max(max, mensajeMax)

// Replica las reglas de Bean Validation de FormPagoDTO. La validación
// definitiva la hace el back-end (descripción única por módulo y forma de
// pago del SRI existente, activa y de la Tabla13).
export const esquemaFormPagoFormulario = z.object({
  // Sin elegir es null: el combo empieza vacío en el alta.
  dimmId: z
    .number({ error: "La forma de pago del SRI es obligatoria" })
    .int()
    .nullable()
    .refine(
      (valor) => valor !== null,
      "La forma de pago del SRI es obligatoria"
    ),
  descri: obligatorio(
    "La descripción es obligatoria",
    LONGITUDES_FORMA_PAGO.descri,
    "La descripción no puede superar los 100 caracteres"
  ),
  refere: z
    .string()
    .trim()
    .max(
      LONGITUDES_FORMA_PAGO.refere,
      "La referencia no puede superar los 32 caracteres"
    ),
  tipo: obligatorio(
    "El tipo es obligatorio",
    LONGITUDES_FORMA_PAGO.tipo,
    "El tipo no puede superar los 2 caracteres"
  ),
  tipo2: obligatorio(
    "El tipo 2 es obligatorio",
    LONGITUDES_FORMA_PAGO.tipo2,
    "El tipo 2 no puede superar los 6 caracteres"
  ),
  modulo: obligatorio(
    "El módulo es obligatorio",
    LONGITUDES_FORMA_PAGO.modulo,
    "El módulo no puede superar los 15 caracteres"
  ),
  estado: z.boolean(),
})

/** Valores del formulario (la forma de pago del SRI puede no estar elegida). */
export type FormPagoFormulario = z.input<typeof esquemaFormPagoFormulario>
/** Valores ya validados que se envían al API. */
export type FormPagoValidado = z.output<typeof esquemaFormPagoFormulario>

export const CAMPOS_FORMA_PAGO = Object.keys(
  esquemaFormPagoFormulario.shape
) as (keyof FormPagoFormulario)[]

export const valoresFormaPagoNueva: FormPagoFormulario = {
  dimmId: null,
  descri: "",
  refere: "",
  tipo: "",
  tipo2: "",
  modulo: "",
  estado: true,
}

/** Valores del formulario a partir del DTO. */
export function aFormularioFormaPago(dto: FormPagoDTO): FormPagoFormulario {
  return {
    dimmId: dto.dimmId,
    descri: dto.descri,
    refere: dto.refere ?? "",
    tipo: dto.tipo,
    tipo2: dto.tipo2,
    modulo: dto.modulo,
    estado: dto.estado,
  }
}

/**
 * Cuerpo de POST/PUT (FormPagoDTO sin `formPagoId` ni `estado`): una
 * referencia vacía viaja como null, que es como la guarda el back-end.
 * `estado` es de solo lectura en la API: el alta crea la forma de pago activa
 * y solo cambia con DELETE y PUT /formas-pago/{id}/activar.
 */
export function aCuerpoFormaPago(valores: FormPagoValidado) {
  return {
    dimmId: valores.dimmId,
    descri: valores.descri,
    refere: valores.refere === "" ? null : valores.refere,
    tipo: valores.tipo,
    tipo2: valores.tipo2,
    modulo: valores.modulo,
  }
}

// Campos que acepta `ordenarPor` (FormPagoRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_FORMA_PAGO = [
  "formPagoId",
  "descri",
  "refere",
  "tipo",
  "tipo2",
  "modulo",
  "estado",
] as const

export type CampoOrdenFormaPago = (typeof CAMPOS_ORDEN_FORMA_PAGO)[number]

// Query params de GET /formas-pago (FormPagoControlador#buscar). `descri`
// busca por contenido; `modulo` y `tipo`, por valor exacto sin distinguir
// mayúsculas (FormPagoRepositorio#construirPredicados).
export const FILTROS_FORMA_PAGO = [
  "descri",
  "modulo",
  "tipo",
  "estado",
] as const

export type FiltroFormaPago = (typeof FILTROS_FORMA_PAGO)[number]
