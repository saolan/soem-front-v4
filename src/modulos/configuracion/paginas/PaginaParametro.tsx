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
  useActivarParametro,
  useCrearParametro,
  useEliminarParametro,
  useModificarParametro,
  useParametro,
} from "@/modulos/configuracion/api/parametros"
import {
  RECURSO_CONFIGURACION,
  RUTA_PARAMETROS,
} from "@/modulos/configuracion/constantes"
import { FormularioParametro } from "@/modulos/configuracion/componentes/FormularioParametro"
import {
  aFormularioParametro,
  valoresParametroNuevo,
  type ParametroFormulario,
} from "@/modulos/configuracion/esquemas/parametro"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_PARAMETRO = "los datos del parámetro"

// Migas de pan de las pantallas de un parámetro.
const MIGAS = { modulo: "Configuración", etiquetaListado: "Parámetros" }

/**
 * Texto de la confirmación al eliminar o desactivar: el combo excluye los
 * inactivos (ParametroServicio#eliminar).
 */
function DescripcionEliminacion({ descri }: { descri: string }) {
  return (
    <>
      El parámetro <strong>{descri}</strong> quedará en estado Inactivo y dejará
      de ofrecerse para seleccionar. ¿Desea continuar?
    </>
  )
}

/** Alta de un parámetro. Al crearlo se vuelve al listado. */
export function PaginaNuevoParametro() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_PARAMETROS)
  const crear = useCrearParametro()
  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    parametro: { pendiente: cambios, descripcion: DATOS_PARAMETRO },
  })

  const guardar = (valores: ParametroFormulario) =>
    salida.sinAviso("parametro", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nuevo parámetro"
      />
      {puedeCrear ? (
        <FormularioParametro
          valoresIniciales={valoresParametroNuevo}
          esAlta
          soloLectura={false}
          textoGuardar="Crear parámetro"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear parámetros." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoParametro() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando parámetro…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  )
}

function EdicionParametro({
  parametroId,
  rutaListado,
}: {
  parametroId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const parametro = useParametro(parametroId)
  const modificar = useModificarParametro(parametroId)
  const eliminar = useEliminarParametro()
  const activar = useActivarParametro()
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
    parametro: { pendiente: cambios, descripcion: DATOS_PARAMETRO },
  })

  if (parametro.isPending) {
    return <CargandoParametro />
  }
  if (parametro.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Parámetro"
        />
        <AvisoError mensaje={mensajeDeError(parametro.error)} />
      </>
    )
  }

  const estadoActual = parametro.data.estado

  // El PUT ignora el estado: si el interruptor cambió se aplica después con
  // DELETE (desactivar, previa confirmación) o PUT /activar. Mismo flujo que
  // precios y bodegas.
  const guardar = (valores: ParametroFormulario) =>
    salida.sinAviso("parametro", async () => {
      const desactiva = estadoActual && !valores.estado
      if (desactiva && !(await confirmarDesactivacion())) {
        return false
      }
      const { mensaje } = await modificar.mutateAsync(valores)
      toast.success(mensaje)
      if (valores.estado !== estadoActual) {
        const respuesta = valores.estado
          ? await activar.mutateAsync(parametroId)
          : await eliminar.mutateAsync(parametroId)
        toast.success(respuesta.mensaje)
      }
      void navegar(rutaListado)
      return true
    })

  // Eliminar desde el encabezado: borrado lógico y vuelta al listado.
  const eliminarDesdeEncabezado = async () => {
    try {
      const { mensaje } = await eliminar.mutateAsync(parametroId)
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
        titulo={parametro.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar parámetro",
                descripcion: (
                  <DescripcionEliminacion descri={parametro.data.descri} />
                ),
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      <FormularioParametro
        valoresIniciales={aFormularioParametro(parametro.data)}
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
        titulo="Desactivar parámetro"
        descripcion={<DescripcionEliminacion descri={parametro.data.descri} />}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de un parámetro. */
export function PaginaParametro() {
  const { parametroId } = useParams()
  const listado = useRutaRetorno(RUTA_PARAMETROS)
  const id =
    parametroId && /^\d+$/.test(parametroId) ? Number(parametroId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Parámetro"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionParametro
          key={id}
          parametroId={id}
          rutaListado={listado.ruta}
        />
      )}
    </section>
  )
}
