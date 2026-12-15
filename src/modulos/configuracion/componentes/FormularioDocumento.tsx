import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef, useState } from "react"
import { useForm, useWatch, type UseFormReturn } from "react-hook-form"

import { aplicarErroresFormulario } from "@/compartido/api/aplicarErroresFormulario"
import { mensajeDeError } from "@/compartido/api/errores"
import type { ComboDTO } from "@/compartido/api/esquemas"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { BarraAccionesFormulario } from "@/compartido/componentes/BarraAccionesFormulario"
import { CampoEstado } from "@/compartido/componentes/CampoEstado"
import { CampoFormulario } from "@/compartido/componentes/CampoFormulario"
import { CampoInterruptor } from "@/compartido/componentes/CampoInterruptor"
import { CampoSeleccion } from "@/compartido/componentes/CampoSeleccion"
import {
  GrillaCampos,
  SeccionFormulario,
} from "@/compartido/componentes/SeccionFormulario"
import { Button } from "@/compartido/componentes/ui/button"
import {
  useCatalogosDocumento,
  useComboDocumentos,
} from "@/modulos/configuracion/api/documentos"
import { SeccionDatosTipoDocumento } from "@/modulos/configuracion/componentes/SeccionDatosTipoDocumento"
import {
  ALIAS_ERRORES_DOCUMENTO,
  CAMPOS_DOCUMENTO,
  codigoDeTipoComprobante,
  esModuloDocumento,
  esquemaDocumentoFormulario,
  LONGITUDES_DOCUMENTO,
  OPCIONES_FACTOR_DOCUMENTO,
  SIN_SUPERIOR,
  type CatalogosDocumentoDTO,
  type DocumentoFormulario,
  type DocumentoValidado,
} from "@/modulos/configuracion/esquemas/documento"

interface PropsFormularioDocumento {
  valoresIniciales: DocumentoFormulario
  /** Identificador del documento editado (se excluye de los superiores). */
  documentoId?: number
  /**
   * Módulo guardado (`moduloId` y `moduloDescri` del DTO): se muestra aunque
   * su parámetro ya esté inactivo y no venga en `catalogos.modulos`.
   */
  moduloActual?: ComboDTO
  /** En el alta se puede enviar sin cambios (para ver las validaciones). */
  esAlta: boolean
  /** Sin permiso de crear o modificar el formulario es de solo lectura. */
  soloLectura: boolean
  /** Desactivar es un borrado lógico: requiere permiso para eliminar. */
  puedeCambiarEstado?: boolean
  textoGuardar: string
  /**
   * Debe lanzar el error del API para reflejarlo en los campos. Si devuelve
   * `false` (p. ej. se canceló una confirmación) los cambios se conservan.
   */
  onGuardar: (valores: DocumentoValidado) => Promise<boolean | void>
  onCancelar: () => void
  /** Informa si hay cambios sin guardar (aviso al salir de la página). */
  onCambiosPendientes?: (hayCambios: boolean) => void
}

/**
 * Al elegir otro tipo de comprobante del SRI, `tipoComp` toma su código. Solo
 * reacciona a cambios: al editar se conserva el código guardado aunque el
 * tipo ya no esté activo.
 */
function useDerivarTipoComp(
  formulario: UseFormReturn<DocumentoFormulario, unknown, DocumentoValidado>,
  bloque: "docuEgre" | "docuIngr",
  catalogos: CatalogosDocumentoDTO | undefined
) {
  const dimmId = useWatch({
    control: formulario.control,
    name: `${bloque}.dimmId`,
  })
  const anterior = useRef(dimmId)
  useEffect(() => {
    if (anterior.current === dimmId || !catalogos) {
      return
    }
    anterior.current = dimmId
    formulario.setValue(
      `${bloque}.tipoComp`,
      codigoDeTipoComprobante(catalogos, dimmId) ?? "",
      { shouldDirty: true, shouldValidate: formulario.formState.isSubmitted }
    )
  }, [formulario, bloque, catalogos, dimmId])
}

/**
 * Documento y su especialización en una sola pantalla: datos comunes
 * (DOCUMENTO), módulo y la sección del módulo elegido (DocumentoDTO).
 */
export function FormularioDocumento({
  valoresIniciales,
  documentoId,
  moduloActual,
  esAlta,
  soloLectura,
  puedeCambiarEstado = false,
  textoGuardar,
  onGuardar,
  onCancelar,
  onCambiosPendientes,
}: PropsFormularioDocumento) {
  const [aviso, setAviso] = useState<string | null>(null)
  const formulario = useForm<DocumentoFormulario, unknown, DocumentoValidado>({
    resolver: zodResolver(esquemaDocumentoFormulario),
    defaultValues: valoresIniciales,
  })
  const { control } = formulario
  const { isDirty, isSubmitting } = formulario.formState
  const moduloId = useWatch({ control, name: "moduloId" })
  const catalogos = useCatalogosDocumento()
  const documentos = useComboDocumentos()

  useDerivarTipoComp(formulario, "docuEgre", catalogos.data)
  useDerivarTipoComp(formulario, "docuIngr", catalogos.data)

  useEffect(() => {
    onCambiosPendientes?.(isDirty)
  }, [isDirty, onCambiosPendientes])

  // Al abrir, foco en el primer campo editable: en el alta el módulo (cuando
  // llegan los catálogos y deja de estar deshabilitado); al editar, la
  // descripción. Una sola vez y sin quitar el foco si el usuario ya lo movió.
  const focoInicial = useRef(false)
  const catalogosPendientes = catalogos.isPending
  const catalogosListos = catalogos.isSuccess
  useEffect(() => {
    if (soloLectura || focoInicial.current) {
      return
    }
    if (esAlta && catalogosPendientes) {
      return
    }
    focoInicial.current = true
    const sinFoco =
      document.activeElement === null ||
      document.activeElement === document.body
    if (sinFoco) {
      formulario.setFocus(esAlta && catalogosListos ? "moduloId" : "descri")
    }
  }, [formulario, soloLectura, esAlta, catalogosPendientes, catalogosListos])

  const enviar = formulario.handleSubmit(async (valores) => {
    setAviso(null)
    try {
      if ((await onGuardar(valores)) !== false) {
        formulario.reset(valores)
      }
    } catch (error) {
      setAviso(
        aplicarErroresFormulario(
          error,
          formulario.setError,
          CAMPOS_DOCUMENTO,
          ALIAS_ERRORES_DOCUMENTO
        )
      )
    }
  })

  const opcionesSuperior = [
    { valor: SIN_SUPERIOR, etiqueta: "Sin documento superior" },
    // El propio documento no puede ser su superior.
    ...(documentos.data ?? []).filter(({ valor }) => valor !== documentoId),
  ]
  const modulos = catalogos.data?.modulos ?? []
  // Un módulo inactivo no se ofrece en el alta, pero el documento que ya lo
  // tiene se sigue modificando (DocumentoServicio#modificar).
  const opcionesModulo =
    moduloActual && !modulos.some(({ valor }) => valor === moduloActual.valor)
      ? [...modulos, moduloActual]
      : modulos
  const errorCombos = catalogos.error ?? documentos.error
  const cargandoCatalogos = !catalogos.isSuccess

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
        <SeccionFormulario titulo="Módulo del documento">
          <GrillaCampos>
            <CampoSeleccion
              control={control}
              name="moduloId"
              etiqueta="Módulo"
              descripcion={
                esAlta
                  ? "Define los datos adicionales; no se puede cambiar después."
                  : "No se puede cambiar después del alta."
              }
              opciones={opcionesModulo}
              cargando={cargandoCatalogos}
              etiquetaNoDisponible="Módulo inactivo, elija otro"
              obligatorio={esAlta && !soloLectura}
              disabled={!esAlta || soloLectura || cargandoCatalogos}
            />
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionFormulario titulo="Datos del documento">
          <GrillaCampos>
            <CampoFormulario
              control={control}
              name="descri"
              maxLength={LONGITUDES_DOCUMENTO.descri}
              etiqueta="Descripción"
              descripcion="Única entre todos los documentos."
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="numero"
              maxLength={LONGITUDES_DOCUMENTO.numero}
              etiqueta="Número"
              obligatorio={!soloLectura}
              inputMode="numeric"
              className="tabular-nums"
            />
            <CampoSeleccion
              control={control}
              name="factor"
              etiqueta="Factor"
              descripcion="Efecto en inventario y caja."
              opciones={OPCIONES_FACTOR_DOCUMENTO}
              obligatorio={!soloLectura}
              disabled={soloLectura}
            />
            <CampoFormulario
              control={control}
              name="format"
              maxLength={LONGITUDES_DOCUMENTO.format}
              etiqueta="Formato de impresión"
              obligatorio={!soloLectura}
            />
            <CampoFormulario
              control={control}
              name="copias"
              maxLength={LONGITUDES_DOCUMENTO.copias}
              etiqueta="Copias"
              obligatorio={!soloLectura}
              inputMode="numeric"
              className="tabular-nums"
            />
            <CampoSeleccion
              control={control}
              name="documentoSupeId"
              etiqueta="Documento superior"
              opciones={opcionesSuperior}
              cargando={!documentos.isSuccess}
              etiquetaNoDisponible="Documento inactivo, elija otro"
              disabled={soloLectura || documentos.isPending}
            />
          </GrillaCampos>
          <GrillaCampos>
            <CampoInterruptor
              control={control}
              name="contab"
              etiqueta="Se contabiliza"
              disabled={soloLectura}
            />
            <CampoInterruptor
              control={control}
              name="enviaCorreo"
              etiqueta="Se envía por correo"
              disabled={soloLectura}
            />
            {/* El alta crea el documento en estado Activo. */}
            {!esAlta && (
              <CampoEstado
                control={control}
                name="estado"
                puedeCambiar={puedeCambiarEstado}
                soloLectura={soloLectura}
              />
            )}
          </GrillaCampos>
        </SeccionFormulario>

        <SeccionDatosTipoDocumento
          moduloId={esModuloDocumento(moduloId) ? moduloId : null}
          control={control}
          catalogos={catalogos.data}
          cargando={cargandoCatalogos}
          soloLectura={soloLectura}
        />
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
