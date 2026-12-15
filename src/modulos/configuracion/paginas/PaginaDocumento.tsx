import { useState } from "react"
import { useNavigate, useParams } from "react-router"
import { toast } from "sonner"

import { detalleDeError, mensajeDeError } from "@/compartido/api/errores"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { DialogoCambiosSinGuardar } from "@/compartido/componentes/DialogoCambiosSinGuardar"
import { DialogoConfirmacion } from "@/compartido/componentes/DialogoConfirmacion"
import { EncabezadoDetalle } from "@/compartido/componentes/EncabezadoDetalle"
import { Skeleton } from "@/compartido/componentes/ui/skeleton"
import { useAvisoCambiosSinGuardar } from "@/compartido/hooks/useAvisoCambiosSinGuardar"
import { useRutaRetorno } from "@/compartido/hooks/useRutaRetorno"
import { useTienePermiso } from "@/compartido/sesion/useTienePermiso"
import {
  useActivarDocumento,
  useCrearDocumento,
  useDocumento,
  useEliminarDocumento,
  useModificarDocumento,
} from "@/modulos/configuracion/api/documentos"
import {
  RECURSO_CONFIGURACION,
  RUTA_DOCUMENTOS,
} from "@/modulos/configuracion/constantes"
import { FormularioDocumento } from "@/modulos/configuracion/componentes/FormularioDocumento"
import {
  aFormularioDocumento,
  valoresDocumentoNuevo,
  type DocumentoValidado,
} from "@/modulos/configuracion/esquemas/documento"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_DOCUMENTO = "los datos del documento"

// Migas de pan de las pantallas de un documento.
const MIGAS = { modulo: "Configuración", etiquetaListado: "Documentos" }

// DocumentoServicio#modificar rechaza los documentos heredados sin módulo.
const SIN_MODULO =
  "El documento no tiene módulo asignado en la base de datos y no puede modificarse."

/** Texto de la confirmación al eliminar o desactivar. */
function DescripcionEliminacion({ descri }: { descri: string }) {
  return (
    <>
      El documento <strong>{descri}</strong> quedará en estado Inactivo y dejará
      de ofrecerse para seleccionar. ¿Desea continuar?
    </>
  )
}

/** Alta de un documento. Al crearlo se vuelve al listado. */
export function PaginaNuevoDocumento() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_DOCUMENTOS)
  const crear = useCrearDocumento()
  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    documento: { pendiente: cambios, descripcion: DATOS_DOCUMENTO },
  })

  const guardar = (valores: DocumentoValidado) =>
    salida.sinAviso("documento", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nuevo documento"
      />
      {puedeCrear ? (
        <FormularioDocumento
          valoresIniciales={valoresDocumentoNuevo}
          esAlta
          soloLectura={false}
          textoGuardar="Crear documento"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear documentos." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoDocumento() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando documento…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </div>
  )
}

function EdicionDocumento({
  documentoId,
  rutaListado,
}: {
  documentoId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const documento = useDocumento(documentoId)
  const modificar = useModificarDocumento(documentoId)
  const eliminar = useEliminarDocumento()
  const activar = useActivarDocumento()
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")
  // Confirmación de la desactivación: guarda el `resolve` de la promesa que
  // espera `guardar` hasta que el usuario responde.
  const [respuestaConfirmacion, setRespuestaConfirmacion] = useState<
    ((confirmada: boolean) => void) | null
  >(null)
  const confirmarDesactivacion = () =>
    new Promise<boolean>((resolve) => setRespuestaConfirmacion(() => resolve))
  const responderConfirmacion = (confirmada: boolean) => {
    respuestaConfirmacion?.(confirmada)
    setRespuestaConfirmacion(null)
  }
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    documento: { pendiente: cambios, descripcion: DATOS_DOCUMENTO },
  })

  if (documento.isPending) {
    return <CargandoDocumento />
  }
  if (documento.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Documento"
        />
        <AvisoError mensaje={mensajeDeError(documento.error)} />
      </>
    )
  }

  const estadoActual = documento.data.estado
  const { moduloId, moduloDescri } = documento.data
  const sinModulo = moduloId === null || moduloId === undefined

  // El PUT ignora el estado: si el interruptor cambió se aplica después con
  // DELETE (desactivar, previa confirmación) o PUT /activar. Mismo flujo que
  // DIMM.
  const guardar = (valores: DocumentoValidado) =>
    salida.sinAviso("documento", async () => {
      const desactiva = estadoActual && !valores.estado
      if (desactiva && !(await confirmarDesactivacion())) {
        return false
      }
      const { mensaje } = await modificar.mutateAsync(valores)
      toast.success(mensaje)
      if (valores.estado !== estadoActual) {
        const respuesta = valores.estado
          ? await activar.mutateAsync(documentoId)
          : await eliminar.mutateAsync(documentoId)
        toast.success(respuesta.mensaje)
      }
      void navegar(rutaListado)
      return true
    })

  // Eliminar desde el encabezado: borrado lógico y vuelta al listado.
  const eliminarDesdeEncabezado = async () => {
    try {
      const { mensaje } = await eliminar.mutateAsync(documentoId)
      toast.success(mensaje)
      void navegar(rutaListado)
    } catch (error) {
      toast.error(mensajeDeError(error), {
        description: detalleDeError(error),
      })
    }
  }

  return (
    <>
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={rutaListado}
        titulo={documento.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar documento",
                descripcion: (
                  <DescripcionEliminacion descri={documento.data.descri} />
                ),
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      {sinModulo && <AvisoError mensaje={SIN_MODULO} />}
      <FormularioDocumento
        valoresIniciales={aFormularioDocumento(documento.data)}
        documentoId={documentoId}
        moduloActual={
          sinModulo
            ? undefined
            : { valor: moduloId, etiqueta: moduloDescri ?? String(moduloId) }
        }
        esAlta={false}
        soloLectura={!puedeModificar || sinModulo}
        puedeCambiarEstado={puedeEliminar}
        textoGuardar="Guardar cambios"
        onGuardar={guardar}
        onCancelar={() => void navegar(rutaListado)}
        onCambiosPendientes={setCambios}
      />
      <DialogoCambiosSinGuardar salida={salida} />
      <DialogoConfirmacion
        abierto={respuestaConfirmacion !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            responderConfirmacion(false)
          }
        }}
        titulo="Desactivar documento"
        descripcion={<DescripcionEliminacion descri={documento.data.descri} />}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de un documento. */
export function PaginaDocumento() {
  const { documentoId } = useParams()
  const listado = useRutaRetorno(RUTA_DOCUMENTOS)
  const id =
    documentoId && /^\d+$/.test(documentoId) ? Number(documentoId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Documento"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionDocumento
          key={id}
          documentoId={id}
          rutaListado={listado.ruta}
        />
      )}
    </section>
  )
}
