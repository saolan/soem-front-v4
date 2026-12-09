import { z } from "zod"

// Espejo de ParametroDTO (../soem/.../configuracion/dto/ParametroDTO.java).
export const esquemaParametroDTO = z.object({
  parametroId: z.number().int(),
  codigo: z.string(),
  descri: z.string(),
  estado: z.boolean(),
})

export type ParametroDTO = z.infer<typeof esquemaParametroDTO>

// Longitudes máximas de ParametroDTO (@Size).
export const LONGITUDES_PARAMETRO = {
  codigo: 32,
  descri: 100,
} as const

const obligatorio = (mensaje: string, max: number, mensajeMax: string) =>
  z.string().trim().min(1, mensaje).max(max, mensajeMax)

// Replica las reglas de Bean Validation de ParametroDTO. La validación
// definitiva la hace el back-end (par código/descripción único).
export const esquemaParametroFormulario = z.object({
  codigo: obligatorio(
    "El código es obligatorio",
    LONGITUDES_PARAMETRO.codigo,
    "El código no puede superar los 32 caracteres"
  ),
  descri: obligatorio(
    "La descripción es obligatoria",
    LONGITUDES_PARAMETRO.descri,
    "La descripción no puede superar los 100 caracteres"
  ),
  estado: z.boolean(),
})

export type ParametroFormulario = z.infer<typeof esquemaParametroFormulario>

export const CAMPOS_PARAMETRO = Object.keys(
  esquemaParametroFormulario.shape
) as (keyof ParametroFormulario)[]

export const valoresParametroNuevo: ParametroFormulario = {
  codigo: "",
  descri: "",
  estado: true,
}

/** Valores del formulario a partir del DTO. */
export function aFormularioParametro(dto: ParametroDTO): ParametroFormulario {
  return {
    codigo: dto.codigo,
    descri: dto.descri,
    estado: dto.estado,
  }
}

/**
 * Cuerpo de POST/PUT (ParametroDTO sin `parametroId` ni `estado`). `estado`
 * es de solo lectura en la API: el alta crea el parámetro activo y solo
 * cambia con DELETE y PUT /parametros/{id}/activar
 * (../soem/.../configuracion/dto/ParametroDTO.java).
 */
export function aCuerpoParametro(formulario: ParametroFormulario) {
  return {
    codigo: formulario.codigo,
    descri: formulario.descri,
  }
}

// Campos que acepta `ordenarPor` (ParametroRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_PARAMETRO = [
  "parametroId",
  "codigo",
  "descri",
  "estado",
] as const

export type CampoOrdenParametro = (typeof CAMPOS_ORDEN_PARAMETRO)[number]

// Query params de GET /parametros (ParametroControlador#buscar).
export const FILTROS_PARAMETRO = ["codigo", "descri", "estado"] as const

export type FiltroParametro = (typeof FILTROS_PARAMETRO)[number]
