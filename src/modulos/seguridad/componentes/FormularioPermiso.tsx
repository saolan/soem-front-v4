import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"

import { aplicarErroresFormulario } from "@/compartido/api/aplicarErroresFormulario"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { BarraAccionesFormulario } from "@/compartido/componentes/BarraAccionesFormulario"
import { CampoFormulario } from "@/compartido/componentes/CampoFormulario"
import { CampoSeleccion } from "@/compartido/componentes/CampoSeleccion"
import {
  GrillaCampos,
  SeccionFormulario,
} from "@/compartido/componentes/SeccionFormulario"
import { Button } from "@/compartido/componentes/ui/button"
import {
  CAMPOS_PERMISO,
  esquemaPermisoFormulario,
  LONGITUDES_PERMISO,
  OPCIONES_ACCION,
  type PermisoFormulario,
  type PermisoValidado,
} from "@/modulos/seguridad/esquemas/permiso"

// Recurso y acción no cambian tras el alta (PermisoServicio): cambiarlos
// redirigiría en silencio las asignaciones de los roles.
const AYUDA_INMUTABLE =
  "No se puede cambiar después del alta; cree un permiso nuevo."

interface PropsFormularioPermiso {
  /** `true` en el alta: recurso y acción solo se eligen al crear. */
  esAlta: boolean
  valoresIniciales: PermisoFormulario
  /** Sin permiso de crear o modificar el formulario es de solo lectura. */
  soloLectura: boolean
  textoGuardar: string
  /** Debe lanzar el error del API para reflejarlo en los campos. */
  onGuardar: (valores: PermisoValidado) => Promise<void>
  onCancelar: () => void
  /** Informa si hay cambios sin guardar (aviso al salir de la página). */
  onCambiosPendientes?: (hayCambios: boolean) => void
}

/** Datos de un permiso del catálogo (PermisoDTO). */
export function FormularioPermiso({
  esAlta,
  valoresIniciales,
  soloLectura,
  textoGuardar,
  onGuardar,
  onCancelar,
  onCambiosPendientes,
}: PropsFormularioPermiso) {
  const [aviso, setAviso] = useState<string | null>(null)
  const formulario = useForm<PermisoFormulario, unknown, PermisoValidado>({
    resolver: zodResolver(esquemaPermisoFormulario),
    defaultValues: valoresIniciales,
  })
  const { control } = formulario
  const { isDirty, isSubmitting } = formulario.formState

  useEffect(() => {
    onCambiosPendientes?.(isDirty)
  }, [isDirty, onCambiosPendientes])

  // Al abrir el alta o la edición se escribe directo en el primer campo
  // editable, sin tener que hacer clic.
  useEffect(() => {
    if (!soloLectura) {
      formulario.setFocus(esAlta ? "recurso" : "descri")
    }
  }, [formulario, soloLectura, esAlta])

  const enviar = formulario.handleSubmit(async (valores) => {
    setAviso(null)
    try {
      await onGuardar(valores)
      formulario.reset(valores)
    } catch (error) {
      setAviso(
        aplicarErroresFormulario(error, formulario.setError, CAMPOS_PERMISO)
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
        <SeccionFormulario titulo="Datos del permiso">
          <GrillaCampos className="xl:grid-cols-2">
            <CampoFormulario
              control={control}
              name="recurso"
              maxLength={LONGITUDES_PERMISO.recurso}
              etiqueta="Recurso"
              descripcion={
                esAlta
                  ? "Minúsculas y números separados por '-', ej. caja-crud."
                  : AYUDA_INMUTABLE
              }
              obligatorio={esAlta && !soloLectura}
              readOnly={!esAlta}
              spellCheck={false}
              autoCapitalize="none"
            />
            <CampoSeleccion
              control={control}
              name="accion"
              etiqueta="Acción"
              descripcion={esAlta ? undefined : AYUDA_INMUTABLE}
              opciones={OPCIONES_ACCION}
              obligatorio={esAlta && !soloLectura}
              disabled={soloLectura || !esAlta}
            />
            <CampoFormulario
              control={control}
              name="descri"
              maxLength={LONGITUDES_PERMISO.descri}
              etiqueta="Descripción"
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
