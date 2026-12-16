import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"

import { aplicarErroresFormulario } from "@/compartido/api/aplicarErroresFormulario"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { BarraAccionesFormulario } from "@/compartido/componentes/BarraAccionesFormulario"
import { CampoEstado } from "@/compartido/componentes/CampoEstado"
import { CampoFormulario } from "@/compartido/componentes/CampoFormulario"
import {
  GrillaCampos,
  SeccionFormulario,
} from "@/compartido/componentes/SeccionFormulario"
import { Button } from "@/compartido/componentes/ui/button"
import {
  CAMPOS_CERTIFICADO_EMISOR,
  esquemaCertificadoEmisorFormulario,
  LONGITUDES_CERTIFICADO_EMISOR,
  type CertificadoEmisorFormulario,
} from "@/modulos/configuracion/esquemas/certificadoEmisor"

interface PropsFormularioCertificadoEmisor {
  valoresIniciales: CertificadoEmisorFormulario
  /** En el alta se puede enviar sin cambios (para ver las validaciones). */
  esAlta: boolean
  /** Sin permiso de crear o modificar el formulario es de solo lectura. */
  soloLectura: boolean
  /**
   * Desactivar es un borrado lógico: el estado solo lo cambia quien tiene
   * permiso para eliminar.
   */
  puedeCambiarEstado?: boolean
  textoGuardar: string
  /**
   * Debe lanzar el error del API para reflejarlo en los campos. Si devuelve
   * `false` (p. ej. se canceló una confirmación) los cambios se conservan.
   */
  onGuardar: (valores: CertificadoEmisorFormulario) => Promise<boolean | void>
  onCancelar: () => void
  /** Informa si hay cambios sin guardar (aviso al salir de la página). */
  onCambiosPendientes?: (hayCambios: boolean) => void
}

/** Datos de un emisor de certificados de firma electrónica (CertEmisDTO). */
export function FormularioCertificadoEmisor({
  valoresIniciales,
  esAlta,
  soloLectura,
  puedeCambiarEstado = false,
  textoGuardar,
  onGuardar,
  onCancelar,
  onCambiosPendientes,
}: PropsFormularioCertificadoEmisor) {
  const [aviso, setAviso] = useState<string | null>(null)
  const formulario = useForm<CertificadoEmisorFormulario>({
    resolver: zodResolver(esquemaCertificadoEmisorFormulario),
    defaultValues: valoresIniciales,
  })
  const { control } = formulario
  const { isDirty, isSubmitting } = formulario.formState

  useEffect(() => {
    onCambiosPendientes?.(isDirty)
  }, [isDirty, onCambiosPendientes])

  // Al abrir el alta o la edición se escribe directo en el primer campo, sin
  // tener que hacer clic. En consulta (sin permiso) no hay nada que editar.
  useEffect(() => {
    if (!soloLectura) {
      formulario.setFocus("descri")
    }
  }, [formulario, soloLectura])

  const enviar = formulario.handleSubmit(async (valores) => {
    setAviso(null)
    try {
      if ((await onGuardar(valores)) !== false) {
        formulario.reset(valores)
      }
    } catch (error) {
      // El 409 por sucursales asignadas llega en `estado` (interruptor).
      setAviso(
        aplicarErroresFormulario(
          error,
          formulario.setError,
          CAMPOS_CERTIFICADO_EMISOR
        )
      )
    }
  })

  return (
    <form
      onSubmit={enviar}
      noValidate
      autoComplete="off"
      className="flex flex-col gap-6"
    >
      <AvisoError mensaje={aviso} enfocar />
      <fieldset disabled={soloLectura} className="flex flex-col gap-6">
        <SeccionFormulario titulo="Datos del certificado emisor">
          {/* Pocos campos: 2 columnas también en xl. */}
          <GrillaCampos className="xl:grid-cols-2">
            <CampoFormulario
              control={control}
              name="descri"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.descri}
              etiqueta="Descripción"
              obligatorio={!soloLectura}
            />
            {/* El alta crea el registro en estado Activo. */}
            {!esAlta && (
              <CampoEstado
                control={control}
                name="estado"
                puedeCambiar={puedeCambiarEstado}
                soloLectura={soloLectura}
                // Comparte fila con Descripción (etiqueta e input).
                etiquetaArriba
              />
            )}
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario
          titulo="Sujeto del emisor"
          descripcion="Atributos del nombre distinguido (X.509) del emisor del certificado."
        >
          <GrillaCampos className="xl:grid-cols-2">
            <CampoFormulario
              control={control}
              name="certCn"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.certCn}
              etiqueta="Nombre común (CN)"
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="certOu"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.certOu}
              etiqueta="Unidad organizacional (OU)"
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="certO"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.certO}
              etiqueta="Organización (O)"
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="certC"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.certC}
              etiqueta="País (C)"
              obligatorio={!soloLectura}
            />
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario titulo="Identificadores de objeto (OID)">
          <GrillaCampos className="xl:grid-cols-2">
            <CampoFormulario
              control={control}
              name="certOid"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.certOid}
              etiqueta="OID de la política"
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="certOrganiIden"
              maxLength={LONGITUDES_CERTIFICADO_EMISOR.certOrganiIden}
              etiqueta="OID del identificador de organización"
              descripcion="Notación con puntos, ej. 2.5.4.97 (organizationIdentifier)."
              inputMode="decimal"
              obligatorio={!soloLectura}
            />
          </GrillaCampos>
        </SeccionFormulario>
      </fieldset>

      {soloLectura ? (
        <div>
          <Button type="button" variant="outline" onClick={onCancelar}>
            Volver
          </Button>
        </div>
      ) : (
        <BarraAccionesFormulario pendiente={isDirty}>
          <Button type="button" variant="outline" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || (!esAlta && !isDirty)}
          >
            {isSubmitting ? "Guardando…" : textoGuardar}
          </Button>
        </BarraAccionesFormulario>
      )}
    </form>
  )
}
