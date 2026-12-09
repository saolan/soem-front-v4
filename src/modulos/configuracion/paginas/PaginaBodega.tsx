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
  useActivarBodega,
  useBodega,
  useCrearBodega,
  useEliminarBodega,
  useModificarBodega,
} from "@/modulos/configuracion/api/bodegas"
import {
  RECURSO_CONFIGURACION,
  RUTA_BODEGAS,
} from "@/modulos/configuracion/constantes"
import { FormularioBodega } from "@/modulos/configuracion/componentes/FormularioBodega"
import {
  aFormularioBodega,
  valoresBodegaNueva,
  type BodegaFormulario,
} from "@/modulos/configuracion/esquemas/bodega"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_BODEGA = "los datos de la bodega"

// Migas de pan de las pantallas de una bodega.
const MIGAS = { modulo: "Configuración", etiquetaListado: "Bodegas" }

/** Texto de la confirmación al eliminar o desactivar (BodegaServicio#eliminar). */
function DescripcionEliminacion({ descri }: { descri: string }) {
  return (
    <>
      La bodega <strong>{descri}</strong> quedará en estado Inactivo y los roles
      perderán el acceso a ella. ¿Desea continuar?
    </>
  )
}

/** Alta de una bodega. Al crearla se vuelve al listado. */
export function PaginaNuevaBodega() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_BODEGAS)
  const crear = useCrearBodega()
  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    bodega: { pendiente: cambios, descripcion: DATOS_BODEGA },
  })

  const guardar = (valores: BodegaFormulario) =>
    salida.sinAviso("bodega", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nueva bodega"
      />
      {puedeCrear ? (
        <FormularioBodega
          valoresIniciales={valoresBodegaNueva}
          esAlta
          soloLectura={false}
          textoGuardar="Crear bodega"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear bodegas." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoBodega() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando bodega…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  )
}

function EdicionBodega({
  bodegaId,
  rutaListado,
}: {
  bodegaId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const bodega = useBodega(bodegaId)
  const modificar = useModificarBodega(bodegaId)
  const eliminar = useEliminarBodega()
  const activar = useActivarBodega()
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
    bodega: { pendiente: cambios, descripcion: DATOS_BODEGA },
  })

  if (bodega.isPending) {
    return <CargandoBodega />
  }
  if (bodega.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Bodega"
        />
        <AvisoError mensaje={mensajeDeError(bodega.error)} />
      </>
    )
  }

  const estadoActual = bodega.data.estado

  // El PUT ignora el estado: si el interruptor cambió se aplica después con
  // DELETE (desactivar, previa confirmación) o PUT /activar, que quitan o
  // restablecen el acceso de los roles (ROL_BODE). Mismo flujo que precios.
  const guardar = (valores: BodegaFormulario) =>
    salida.sinAviso("bodega", async () => {
      const desactiva = estadoActual && !valores.estado
      if (desactiva && !(await confirmarDesactivacion())) {
        return false
      }
      const { mensaje } = await modificar.mutateAsync(valores)
      toast.success(mensaje)
      if (valores.estado !== estadoActual) {
        const respuesta = valores.estado
          ? await activar.mutateAsync(bodegaId)
          : await eliminar.mutateAsync(bodegaId)
        toast.success(respuesta.mensaje)
      }
      void navegar(rutaListado)
      return true
    })

  // Eliminar desde el encabezado: borrado lógico y vuelta al listado.
  const eliminarDesdeEncabezado = async () => {
    try {
      const { mensaje } = await eliminar.mutateAsync(bodegaId)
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
        titulo={bodega.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar bodega",
                descripcion: (
                  <DescripcionEliminacion descri={bodega.data.descri} />
                ),
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      <FormularioBodega
        valoresIniciales={aFormularioBodega(bodega.data)}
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
        titulo="Desactivar bodega"
        descripcion={<DescripcionEliminacion descri={bodega.data.descri} />}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de una bodega. */
export function PaginaBodega() {
  const { bodegaId } = useParams()
  const listado = useRutaRetorno(RUTA_BODEGAS)
  const id = bodegaId && /^\d+$/.test(bodegaId) ? Number(bodegaId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Bodega"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionBodega key={id} bodegaId={id} rutaListado={listado.ruta} />
      )}
    </section>
  )
}
