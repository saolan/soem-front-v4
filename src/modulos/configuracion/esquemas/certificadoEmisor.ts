import { z } from "zod"

// Espejo de CertEmisDTO (../soem/.../configuracion/dto/CertEmisDTO.java):
// atributos del sujeto X.509 del emisor de certificados de firma electrónica.
export const esquemaCertEmisDTO = z.object({
  certEmisId: z.number().int(),
  descri: z.string(),
  certCn: z.string(),
  certOu: z.string(),
  certO: z.string(),
  certC: z.string(),
  certOid: z.string(),
  certOrganiIden: z.string(),
  estado: z.boolean(),
})

export type CertEmisDTO = z.infer<typeof esquemaCertEmisDTO>

// Longitudes máximas de CertEmisDTO (@Size).
export const LONGITUDES_CERTIFICADO_EMISOR = {
  descri: 100,
  certCn: 100,
  certOu: 100,
  certO: 100,
  certC: 100,
  certOid: 100,
  certOrganiIden: 24,
} as const

// CertEmisDTO#PATRON_OID: primer arco 0, 1 o 2 seguido de arcos numéricos.
const PATRON_OID = /^[0-2](\.\d+)+$/

const obligatorio = (mensaje: string, max: number, mensajeMax: string) =>
  z.string().trim().min(1, mensaje).max(max, mensajeMax)

// Replica las reglas de Bean Validation de CertEmisDTO, con sus mismos
// mensajes. La validación definitiva la hace el back-end (unicidad de la
// descripción y emisor asignado a sucursales al desactivarlo).
export const esquemaCertificadoEmisorFormulario = z.object({
  descri: obligatorio(
    "La descripción es obligatoria",
    LONGITUDES_CERTIFICADO_EMISOR.descri,
    "La descripción no puede superar los 100 caracteres"
  ),
  certCn: obligatorio(
    "El nombre común (CN) es obligatorio",
    LONGITUDES_CERTIFICADO_EMISOR.certCn,
    "El nombre común (CN) no puede superar los 100 caracteres"
  ),
  certOu: obligatorio(
    "La unidad organizacional (OU) es obligatoria",
    LONGITUDES_CERTIFICADO_EMISOR.certOu,
    "La unidad organizacional (OU) no puede superar los 100 caracteres"
  ),
  certO: obligatorio(
    "La organización (O) es obligatoria",
    LONGITUDES_CERTIFICADO_EMISOR.certO,
    "La organización (O) no puede superar los 100 caracteres"
  ),
  certC: obligatorio(
    "El país (C) es obligatorio",
    LONGITUDES_CERTIFICADO_EMISOR.certC,
    "El país (C) no puede superar los 100 caracteres"
  ),
  certOid: obligatorio(
    "El OID es obligatorio",
    LONGITUDES_CERTIFICADO_EMISOR.certOid,
    "El OID no puede superar los 100 caracteres"
  ),
  // Zod 4 ejecuta todas las validaciones aunque una falle: `abort` corta la
  // cadena para mostrar un único mensaje por campo.
  certOrganiIden: z
    .string()
    .trim()
    .min(1, {
      error: "El OID del identificador de organización es obligatorio",
      abort: true,
    })
    .max(LONGITUDES_CERTIFICADO_EMISOR.certOrganiIden, {
      error:
        "El OID del identificador de organización no puede superar los 24 caracteres",
      abort: true,
    })
    .regex(
      PATRON_OID,
      "El OID del identificador de organización no tiene un formato válido (ej. 2.5.4.97)"
    ),
  estado: z.boolean(),
})

export type CertificadoEmisorFormulario = z.infer<
  typeof esquemaCertificadoEmisorFormulario
>

export const CAMPOS_CERTIFICADO_EMISOR = Object.keys(
  esquemaCertificadoEmisorFormulario.shape
) as (keyof CertificadoEmisorFormulario)[]

export const valoresCertificadoEmisorNuevo: CertificadoEmisorFormulario = {
  descri: "",
  certCn: "",
  certOu: "",
  certO: "",
  certC: "",
  certOid: "",
  certOrganiIden: "",
  estado: true,
}

/** Valores del formulario a partir del DTO. */
export function aFormularioCertificadoEmisor(
  dto: CertEmisDTO
): CertificadoEmisorFormulario {
  return {
    descri: dto.descri,
    certCn: dto.certCn,
    certOu: dto.certOu,
    certO: dto.certO,
    certC: dto.certC,
    certOid: dto.certOid,
    certOrganiIden: dto.certOrganiIden,
    estado: dto.estado,
  }
}

/**
 * Cuerpo de POST/PUT: CertEmisDTO completo sin `certEmisId` (lo ignora). A
 * diferencia de otros catálogos, `estado` es obligatorio y el PUT lo aplica:
 * desactivar o reactivar es un PUT con el registro completo (no hay
 * PUT /activar; CertEmisServicio#modificar).
 */
export function aCuerpoCertificadoEmisor(
  formulario: CertificadoEmisorFormulario
) {
  return {
    descri: formulario.descri,
    certCn: formulario.certCn,
    certOu: formulario.certOu,
    certO: formulario.certO,
    certC: formulario.certC,
    certOid: formulario.certOid,
    certOrganiIden: formulario.certOrganiIden,
    estado: formulario.estado,
  }
}

// Campos que acepta `ordenarPor` (CertEmisRepositorio#CAMPOS_ORDEN_PERMITIDOS).
export const CAMPOS_ORDEN_CERTIFICADO_EMISOR = [
  "certEmisId",
  "descri",
  "certCn",
  "certO",
  "certC",
  "estado",
] as const

export type CampoOrdenCertificadoEmisor =
  (typeof CAMPOS_ORDEN_CERTIFICADO_EMISOR)[number]

// Query params de GET /certificados-emisor (CertEmisControlador#buscar).
export const FILTROS_CERTIFICADO_EMISOR = [
  "descri",
  "certCn",
  "certO",
  "estado",
] as const

export type FiltroCertificadoEmisor =
  (typeof FILTROS_CERTIFICADO_EMISOR)[number]
