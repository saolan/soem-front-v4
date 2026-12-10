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
  useActivarDimm,
  useDimm,
  useCrearDimm,
  useEliminarDimm,
  useModificarDimm,
} from "@/modulos/configuracion/api/dimms"
import {
  RECURSO_CONFIGURACION,
  RUTA_DIMMS,
} from "@/modulos/configuracion/constantes"
import { FormularioDimm } from "@/modulos/configuracion/componentes/FormularioDimm"
import {
  aFormularioDimm,
  valoresDimmNuevo,
  type DimmValidado,
} from "@/modulos/configuracion/esquemas/dimm"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_DIMM = "los datos del registro DIMM"

// Migas de pan de las pantallas de un registro DIMM.
const MIGAS = { modulo: "Configuración", etiquetaListado: "DIMM" }

/**
 * Texto de la confirmación al eliminar o desactivar: el combo excluye los
 * inactivos (DimmServicio#eliminar).
 */
function DescripcionEliminacion({ descri }: { descri: string }) {
  return (
    <>
      El registro <strong>{descri}</strong> quedará en estado Inactivo y dejará
      de ofrecerse para seleccionar. ¿Desea continuar?
    </>
  )
}

/** Alta de un registro DIMM. Al crearlo se vuelve al listado. */
export function PaginaNuevoDimm() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_DIMMS)
  const crear = useCrearDimm()
  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    dimm: { pendiente: cambios, descripcion: DATOS_DIMM },
  })

  const guardar = (valores: DimmValidado) =>
    salida.sinAviso("dimm", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nuevo registro DIMM"
      />
      {puedeCrear ? (
        <FormularioDimm
          valoresIniciales={valoresDimmNuevo}
          esAlta
          soloLectura={false}
          textoGuardar="Crear registro"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear registros DIMM." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoDimm() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando registro DIMM…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  )
}

function EdicionDimm({
  dimmId,
  rutaListado,
}: {
  dimmId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const dimm = useDimm(dimmId)
  // El DTO solo trae el id del superior: su tabla preselecciona la lista
  // "Tabla del registro superior".
  const superior = useDimm(dimm.data?.dimmSupeId ?? null)
  const modificar = useModificarDimm(dimmId)
  const eliminar = useEliminarDimm()
  const activar = useActivarDimm()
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
    dimm: { pendiente: cambios, descripcion: DATOS_DIMM },
  })

  if (dimm.isPending || superior.isLoading) {
    return <CargandoDimm />
  }
  if (dimm.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Registro DIMM"
        />
        <AvisoError mensaje={mensajeDeError(dimm.error)} />
      </>
    )
  }

  const estadoActual = dimm.data.estado

  // El PUT ignora el estado: si el interruptor cambió se aplica después con
  // DELETE (desactivar, previa confirmación) o PUT /activar (409 si otro
  // registro activo de la tabla usa el código). Mismo flujo que precios.
  const guardar = (valores: DimmValidado) =>
    salida.sinAviso("dimm", async () => {
      const desactiva = estadoActual && !valores.estado
      if (desactiva && !(await confirmarDesactivacion())) {
        return false
      }
      const { mensaje } = await modificar.mutateAsync(valores)
      toast.success(mensaje)
      if (valores.estado !== estadoActual) {
        const respuesta = valores.estado
          ? await activar.mutateAsync(dimmId)
          : await eliminar.mutateAsync(dimmId)
        toast.success(respuesta.mensaje)
      }
      void navegar(rutaListado)
      return true
    })

  // Eliminar desde el encabezado: borrado lógico y vuelta al listado.
  const eliminarDesdeEncabezado = async () => {
    try {
      const { mensaje } = await eliminar.mutateAsync(dimmId)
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
        titulo={dimm.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar registro DIMM",
                descripcion: (
                  <DescripcionEliminacion descri={dimm.data.descri} />
                ),
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      <FormularioDimm
        valoresIniciales={aFormularioDimm(
          dimm.data,
          // Sin el superior (p. ej. 404) se muestra como no disponible.
          superior.data?.tablaRefe ?? null
        )}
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
        titulo="Desactivar registro DIMM"
        descripcion={<DescripcionEliminacion descri={dimm.data.descri} />}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de un registro DIMM. */
export function PaginaDimm() {
  const { dimmId } = useParams()
  const listado = useRutaRetorno(RUTA_DIMMS)
  const id = dimmId && /^\d+$/.test(dimmId) ? Number(dimmId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Registro DIMM"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionDimm key={id} dimmId={id} rutaListado={listado.ruta} />
      )}
    </section>
  )
}
