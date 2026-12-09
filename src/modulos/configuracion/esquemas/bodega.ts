import { z } from "zod"

// Espejo de BodegaDTO (../soem/.../configuracion/dto/BodegaDTO.java).
export const esquemaBodegaDTO = z.object({
  bodegaId: z.number().int(),
  descri: z.string(),
  estado: z.boolean(),
})

export type BodegaDTO = z.infer<typeof esquemaBodegaDTO>

// Longitudes máximas de BodegaDTO (@Size).
export const LONGITUDES_BODEGA = {
  descri: 100,
} as const

// Replica las reglas de Bean Validation de BodegaDTO. La validación
// definitiva la hace el back-end (unicidad de la descripción).
export const esquemaBodegaFormulario = z.object({
  descri: z
    .string()
    .trim()
    .min(1, "La descripción es obligatoria")
    .max(
      LONGITUDES_BODEGA.descri,
      "La descripción no puede superar los 100 caracteres"
    ),
  estado: z.boolean(),
})

export type BodegaFormulario = z.infer<typeof esquemaBodegaFormulario>

export const CAMPOS_BODEGA = Object.keys(
  esquemaBodegaFormulario.shape
) as (keyof BodegaFormulario)[]

export const valoresBodegaNueva: BodegaFormulario = {
  descri: "",
  estado: true,
}

/** Valores del formulario a partir del DTO. */
export function aFormularioBodega(dto: BodegaDTO): BodegaFormulario {
  return {
    descri: dto.descri,
    estado: dto.estado,
  }
}

/**
 * Cuerpo de POST/PUT (BodegaDTO sin `bodegaId` ni `estado`). `estado` es de
 * solo lectura en la API: el alta crea la bodega activa y solo cambia con
 * DELETE y PUT /bodegas/{id}/activar
 * (../soem/.../configuracion/dto/BodegaDTO.java).
 */
export function aCuerpoBodega(formulario: BodegaFormulario) {
  return {
    descri: formulario.descri,
  }
}

// Campos que acepta `ordenarPor` (BodegaRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_BODEGA = ["bodegaId", "descri", "estado"] as const

export type CampoOrdenBodega = (typeof CAMPOS_ORDEN_BODEGA)[number]

// Query params de GET /bodegas (BodegaControlador#buscar).
export const FILTROS_BODEGA = ["descri", "estado"] as const

export type FiltroBodega = (typeof FILTROS_BODEGA)[number]
