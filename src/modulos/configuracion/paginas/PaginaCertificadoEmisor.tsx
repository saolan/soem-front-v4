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
  useCertificadoEmisor,
  useCrearCertificadoEmisor,
  useEliminarCertificadoEmisor,
  useModificarCertificadoEmisor,
} from "@/modulos/configuracion/api/certificadosEmisor"
import {
  RECURSO_CONFIGURACION,
  RUTA_CERTIFICADOS_EMISOR,
} from "@/modulos/configuracion/constantes"
import { FormularioCertificadoEmisor } from "@/modulos/configuracion/componentes/FormularioCertificadoEmisor"
import {
  aFormularioCertificadoEmisor,
  valoresCertificadoEmisorNuevo,
  type CertificadoEmisorFormulario,
} from "@/modulos/configuracion/esquemas/certificadoEmisor"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_CERTIFICADO = "los datos del certificado emisor"

// Migas de pan de las pantallas de un certificado emisor.
const MIGAS = {
  modulo: "Configuración",
  etiquetaListado: "Certificados emisores",
}

/**
 * Texto de la confirmación al eliminar o desactivar
 * (CertEmisServicio#eliminar y #modificar).
 */
function DescripcionEliminacionCertificadoEmisor({
  descri,
}: {
  descri: string
}) {
  return (
    <>
      El certificado emisor <strong>{descri}</strong> quedará en estado Inactivo
      y dejará de ofrecerse en el certificado de las sucursales. No se puede
      desactivar si alguna sucursal lo tiene asignado. ¿Desea continuar?
    </>
  )
}

/** Alta de un certificado emisor. Al crearlo se vuelve al listado. */
export function PaginaNuevoCertificadoEmisor() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_CERTIFICADOS_EMISOR)
  const crear = useCrearCertificadoEmisor()
  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    certificado: { pendiente: cambios, descripcion: DATOS_CERTIFICADO },
  })

  const guardar = (valores: CertificadoEmisorFormulario) =>
    salida.sinAviso("certificado", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nuevo certificado emisor"
      />
      {puedeCrear ? (
        <FormularioCertificadoEmisor
          valoresIniciales={valoresCertificadoEmisorNuevo}
          esAlta
          soloLectura={false}
          textoGuardar="Crear certificado emisor"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear certificados emisores." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoCertificadoEmisor() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando certificado emisor…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  )
}

function EdicionCertificadoEmisor({
  certEmisId,
  rutaListado,
}: {
  certEmisId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const certificado = useCertificadoEmisor(certEmisId)
  const modificar = useModificarCertificadoEmisor(certEmisId)
  const eliminar = useEliminarCertificadoEmisor()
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
    certificado: { pendiente: cambios, descripcion: DATOS_CERTIFICADO },
  })

  if (certificado.isPending) {
    return <CargandoCertificadoEmisor />
  }
  if (certificado.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Certificado emisor"
        />
        <AvisoError mensaje={mensajeDeError(certificado.error)} />
      </>
    )
  }

  const estadoActual = certificado.data.estado

  // El PUT reemplaza el registro con su `estado`: desactivar o reactivar es
  // el mismo PUT (no hay /activar). Desactivar pide confirmación antes.
  const guardar = (valores: CertificadoEmisorFormulario) =>
    salida.sinAviso("certificado", async () => {
      const desactiva = estadoActual && !valores.estado
      if (desactiva && !(await confirmarDesactivacion())) {
        return false
      }
      const { mensaje } = await modificar.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(rutaListado)
      return true
    })

  // Eliminar desde el encabezado: borrado lógico y vuelta al listado.
  const eliminarDesdeEncabezado = async () => {
    try {
      const { mensaje } = await eliminar.mutateAsync(certEmisId)
      toast.success(mensaje)
      void navegar(rutaListado)
    } catch (error) {
      toast.error(mensajeDeError(error), {
        description: detalleDeError(error),
      })
    }
  }

  const descripcionEliminacion = (
    <DescripcionEliminacionCertificadoEmisor descri={certificado.data.descri} />
  )

  return (
    <>
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={rutaListado}
        titulo={certificado.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar certificado emisor",
                descripcion: descripcionEliminacion,
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      <FormularioCertificadoEmisor
        valoresIniciales={aFormularioCertificadoEmisor(certificado.data)}
        esAlta={false}
        soloLectura={!puedeModificar}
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
        titulo="Desactivar certificado emisor"
        descripcion={descripcionEliminacion}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de un certificado emisor. */
export function PaginaCertificadoEmisor() {
  const { certEmisId } = useParams()
  const listado = useRutaRetorno(RUTA_CERTIFICADOS_EMISOR)
  const id = certEmisId && /^\d+$/.test(certEmisId) ? Number(certEmisId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Certificado emisor"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionCertificadoEmisor
          key={id}
          certEmisId={id}
          rutaListado={listado.ruta}
        />
      )}
    </section>
  )
}
