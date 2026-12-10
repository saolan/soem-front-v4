import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef, useState } from "react"
import { useForm, useWatch } from "react-hook-form"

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
import { useComboDimm, useTablasDimm } from "@/modulos/configuracion/api/dimms"
import {
  CAMPOS_DIMM,
  esquemaDimmFormulario,
  LONGITUDES_DIMM,
  OPCIONES_FACTOR,
  SIN_SUPERIOR,
  type DimmFormulario,
  type DimmValidado,
} from "@/modulos/configuracion/esquemas/dimm"

interface PropsFormularioDimm {
  valoresIniciales: DimmFormulario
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
  onGuardar: (valores: DimmValidado) => Promise<boolean | void>
  onCancelar: () => void
  /** Informa si hay cambios sin guardar (aviso al salir de la página). */
  onCambiosPendientes?: (hayCambios: boolean) => void
}

// Identificador y tabla solo se toman en el alta (el PUT los ignora).
const AYUDA_INMUTABLE = "No se puede cambiar después del alta."

/** Datos de un registro DIMM (DimmDTO), en tres secciones. */
export function FormularioDimm({
  valoresIniciales,
  esAlta,
  soloLectura,
  puedeCambiarEstado = false,
  textoGuardar,
  onGuardar,
  onCancelar,
  onCambiosPendientes,
}: PropsFormularioDimm) {
  const [aviso, setAviso] = useState<string | null>(null)
  const formulario = useForm<DimmFormulario, unknown, DimmValidado>({
    resolver: zodResolver(esquemaDimmFormulario),
    defaultValues: valoresIniciales,
  })
  const { control } = formulario
  const { isDirty, isSubmitting } = formulario.formState
  const tablaSupe = useWatch({ control, name: "tablaSupe" })
  const tablas = useTablasDimm()
  const superiores = useComboDimm(tablaSupe)

  useEffect(() => {
    onCambiosPendientes?.(isDirty)
  }, [isDirty, onCambiosPendientes])

  // Al abrir se escribe directo en el primer campo editable, sin tener que
  // hacer clic. En consulta (sin permiso) no hay nada que editar.
  useEffect(() => {
    if (!soloLectura) {
      formulario.setFocus(esAlta ? "dimmId" : "tablaDesc")
    }
  }, [formulario, soloLectura, esAlta])

  // Otra tabla del superior: el registro elegido ya no pertenece a ella.
  const tablaSupeAnterior = useRef(tablaSupe)
  useEffect(() => {
    if (tablaSupeAnterior.current !== tablaSupe) {
      tablaSupeAnterior.current = tablaSupe
      formulario.setValue("dimmSupeId", null, { shouldDirty: true })
    }
  }, [formulario, tablaSupe])

  const enviar = formulario.handleSubmit(async (valores) => {
    setAviso(null)
    try {
      if ((await onGuardar(valores)) !== false) {
        formulario.reset(valores)
      }
    } catch (error) {
      setAviso(
        aplicarErroresFormulario(error, formulario.setError, CAMPOS_DIMM)
      )
    }
  })

  const opcionesTablaSupe = [
    { valor: SIN_SUPERIOR, etiqueta: "Sin registro superior" },
    ...(tablas.data ?? []).map(({ tablaRefe, tablaDesc }) => ({
      valor: tablaRefe,
      etiqueta: `${tablaRefe} · ${tablaDesc}`,
    })),
  ]
  const sinTablaSupe = tablaSupe === SIN_SUPERIOR
  const errorCombos = tablas.error ?? superiores.error

  return (
    <form
      onSubmit={enviar}
      noValidate
      autoComplete="off"
      className="flex flex-col gap-6"
    >
      <AvisoError mensaje={aviso} enfocar />
      <AvisoError mensaje={errorCombos ? mensajeDeError(errorCombos) : null} />
      <fieldset disabled={soloLectura} className="flex flex-col gap-6">
        <SeccionFormulario titulo="Tabla de referencia">
          <GrillaCampos>
            <CampoFormulario
              control={control}
              name="dimmId"
              maxLength={LONGITUDES_DIMM.dimmId}
              etiqueta="Identificador"
              descripcion={
                esAlta ? "Respete el rango de la tabla." : AYUDA_INMUTABLE
              }
              obligatorio={esAlta && !soloLectura}
              readOnly={!esAlta}
              inputMode="numeric"
              className="tabular-nums"
            />
            <CampoFormulario
              control={control}
              name="tablaRefe"
              maxLength={LONGITUDES_DIMM.tablaRefe}
              etiqueta="Tabla"
              descripcion={esAlta ? "Ej. Tabla13." : AYUDA_INMUTABLE}
              obligatorio={esAlta && !soloLectura}
              readOnly={!esAlta}
            />
            <CampoFormulario
              control={control}
              name="tablaDesc"
              maxLength={LONGITUDES_DIMM.tablaDesc}
              etiqueta="Descripción de la tabla"
              obligatorio={!soloLectura}
            />
            <CampoSeleccion
              control={control}
              name="tablaSupe"
              etiqueta="Tabla del registro superior"
              opciones={opcionesTablaSupe}
              cargando={!tablas.isSuccess}
              disabled={soloLectura || tablas.isPending}
            />
            <CampoSeleccion
              control={control}
              name="dimmSupeId"
              etiqueta="Registro superior"
              descripcion={
                sinTablaSupe
                  ? "Elija primero la tabla del superior."
                  : undefined
              }
              opciones={superiores.data ?? []}
              placeholder={sinTablaSupe ? "Sin registro superior" : undefined}
              // Sin la lista (cargando o con error) no se sabe si está inactivo.
              cargando={!sinTablaSupe && !superiores.isSuccess}
              etiquetaNoDisponible="Registro inactivo, elija otro"
              disabled={soloLectura || sinTablaSupe || superiores.isPending}
            />
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario titulo="Datos del registro">
          <GrillaCampos>
            <CampoFormulario
              control={control}
              name="codigo"
              maxLength={LONGITUDES_DIMM.codigo}
              etiqueta="Código"
              descripcion="Único entre los registros activos de la tabla."
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="descri"
              maxLength={LONGITUDES_DIMM.descri}
              etiqueta="Descripción"
              obligatorio={!soloLectura}
            />
            {/* BigDecimal: se edita como texto, sin convertir a número. */}
            <CampoFormulario
              control={control}
              name="porcen"
              maxLength={LONGITUDES_DIMM.porcen}
              etiqueta="Porcentaje"
              descripcion="Entre 0 y 100, hasta 4 decimales."
              obligatorio={!soloLectura}
              inputMode="decimal"
              className="tabular-nums"
            />
            <CampoSeleccion
              control={control}
              name="factor"
              etiqueta="Factor"
              opciones={OPCIONES_FACTOR}
              obligatorio={!soloLectura}
              disabled={soloLectura}
            />
            {/* El alta crea el registro en estado Activo. */}
            {!esAlta && (
              <CampoEstado
                control={control}
                name="estado"
                puedeCambiar={puedeCambiarEstado}
                soloLectura={soloLectura}
                etiquetaArriba
              />
            )}
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario titulo="Vigencia">
          <GrillaCampos>
            <CampoFormulario
              control={control}
              name="desde"
              type="date"
              etiqueta="Desde"
            />
            <CampoFormulario
              control={control}
              name="hasta"
              type="date"
              etiqueta="Hasta"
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
