import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"

import { aplicarErroresFormulario } from "@/compartido/api/aplicarErroresFormulario"
import { mensajeDeError } from "@/compartido/api/errores"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { BarraAccionesFormulario } from "@/compartido/componentes/BarraAccionesFormulario"
import { CampoEstado } from "@/compartido/componentes/CampoEstado"
import { CampoFormulario } from "@/compartido/componentes/CampoFormulario"
import { CampoSeleccion } from "@/compartido/componentes/CampoSeleccion"
import {
  GrillaCampos,
  SeccionFormulario,
} from "@/compartido/componentes/SeccionFormulario"
import { Button } from "@/compartido/componentes/ui/button"
import { useComboFormasPagoSri } from "@/modulos/configuracion/api/formasPago"
import {
  CAMPOS_FORMA_PAGO,
  esquemaFormPagoFormulario,
  LONGITUDES_FORMA_PAGO,
  type FormPagoFormulario,
  type FormPagoValidado,
} from "@/modulos/configuracion/esquemas/formaPago"

interface PropsFormularioFormaPago {
  valoresIniciales: FormPagoFormulario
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
  onGuardar: (valores: FormPagoValidado) => Promise<boolean | void>
  onCancelar: () => void
  /** Informa si hay cambios sin guardar (aviso al salir de la página). */
  onCambiosPendientes?: (hayCambios: boolean) => void
}

/** Datos de una forma de pago (FormPagoDTO), en dos secciones. */
export function FormularioFormaPago({
  valoresIniciales,
  esAlta,
  soloLectura,
  puedeCambiarEstado = false,
  textoGuardar,
  onGuardar,
  onCancelar,
  onCambiosPendientes,
}: PropsFormularioFormaPago) {
  const [aviso, setAviso] = useState<string | null>(null)
  const formasPagoSri = useComboFormasPagoSri()
  const formulario = useForm<FormPagoFormulario, unknown, FormPagoValidado>({
    resolver: zodResolver(esquemaFormPagoFormulario),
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
      setAviso(
        aplicarErroresFormulario(error, formulario.setError, CAMPOS_FORMA_PAGO)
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
      <AvisoError
        mensaje={
          formasPagoSri.isError ? mensajeDeError(formasPagoSri.error) : null
        }
      />
      <fieldset disabled={soloLectura} className="flex flex-col gap-6">
        <SeccionFormulario titulo="Datos de la forma de pago">
          {/* 2 columnas también en xl: con el estado quedan dos filas
              completas. */}
          <GrillaCampos className="xl:grid-cols-2">
            <CampoFormulario
              control={control}
              name="descri"
              maxLength={LONGITUDES_FORMA_PAGO.descri}
              etiqueta="Descripción"
              descripcion="No puede repetirse dentro del mismo módulo."
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="refere"
              maxLength={LONGITUDES_FORMA_PAGO.refere}
              etiqueta="Referencia"
            />
            <CampoSeleccion
              control={control}
              name="dimmId"
              etiqueta="Forma de pago del SRI"
              obligatorio={!soloLectura}
              opciones={formasPagoSri.data ?? []}
              // Sin la lista (cargando o con error) no se sabe si está
              // inactiva.
              cargando={!formasPagoSri.isSuccess}
              etiquetaNoDisponible="Forma de pago del SRI inactiva, elija otra"
              disabled={soloLectura || formasPagoSri.isPending}
            />
            {/* El alta crea el registro en estado Activo. */}
            {!esAlta && (
              <CampoEstado
                control={control}
                name="estado"
                puedeCambiar={puedeCambiarEstado}
                soloLectura={soloLectura}
                // Comparte fila con la forma de pago del SRI.
                etiquetaArriba
              />
            )}
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario titulo="Clasificación">
          <GrillaCampos>
            <CampoFormulario
              control={control}
              name="modulo"
              maxLength={LONGITUDES_FORMA_PAGO.modulo}
              etiqueta="Módulo"
              descripcion="Ej. Compras, Cajas-Ventas."
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="tipo"
              maxLength={LONGITUDES_FORMA_PAGO.tipo}
              etiqueta="Tipo"
              descripcion="Ej. FP, CR, NC, AN, RR, RI."
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="tipo2"
              maxLength={LONGITUDES_FORMA_PAGO.tipo2}
              etiqueta="Tipo 2"
              descripcion="Ej. VN-CO, BA."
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
