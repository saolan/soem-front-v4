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
  useActivarFormaPago,
  useFormaPago,
  useCrearFormaPago,
  useEliminarFormaPago,
  useModificarFormaPago,
} from "@/modulos/configuracion/api/formasPago"
import {
  RECURSO_CONFIGURACION,
  RUTA_FORMAS_PAGO,
} from "@/modulos/configuracion/constantes"
import { FormularioFormaPago } from "@/modulos/configuracion/componentes/FormularioFormaPago"
import {
  aFormularioFormaPago,
  valoresFormaPagoNueva,
  type FormPagoValidado,
} from "@/modulos/configuracion/esquemas/formaPago"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_FORMA_PAGO = "los datos de la forma de pago"

// Migas de pan de las pantallas de una forma de pago.
const MIGAS = { modulo: "Configuración", etiquetaListado: "Formas de pago" }

/** Texto de la confirmación al eliminar o desactivar (FormPagoServicio#eliminar). */
function DescripcionEliminacion({ descri }: { descri: string }) {
  return (
    <>
      La forma de pago <strong>{descri}</strong> quedará en estado Inactivo y
      los roles perderán el acceso a ella. ¿Desea continuar?
    </>
  )
}

/** Alta de una forma de pago. Al crearla se vuelve al listado. */
export function PaginaNuevaFormaPago() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_FORMAS_PAGO)
  const crear = useCrearFormaPago()
  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    formaPago: { pendiente: cambios, descripcion: DATOS_FORMA_PAGO },
  })

  const guardar = (valores: FormPagoValidado) =>
    salida.sinAviso("formaPago", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nueva forma de pago"
      />
      {puedeCrear ? (
        <FormularioFormaPago
          valoresIniciales={valoresFormaPagoNueva}
          esAlta
          soloLectura={false}
          textoGuardar="Crear forma de pago"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear formas de pago." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoFormaPago() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando forma de pago…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  )
}

function EdicionFormaPago({
  formPagoId,
  rutaListado,
}: {
  formPagoId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const formaPago = useFormaPago(formPagoId)
  const modificar = useModificarFormaPago(formPagoId)
  const eliminar = useEliminarFormaPago()
  const activar = useActivarFormaPago()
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
    formaPago: { pendiente: cambios, descripcion: DATOS_FORMA_PAGO },
  })

  if (formaPago.isPending) {
    return <CargandoFormaPago />
  }
  if (formaPago.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Forma de pago"
        />
        <AvisoError mensaje={mensajeDeError(formaPago.error)} />
      </>
    )
  }

  const estadoActual = formaPago.data.estado

  // El PUT ignora el estado: si el interruptor cambió se aplica después con
  // DELETE (desactivar, previa confirmación) o PUT /activar, que quitan o
  // restablecen el acceso de los roles (ROL_FORM_PAGO). Mismo flujo que precios y bodegas.
  const guardar = (valores: FormPagoValidado) =>
    salida.sinAviso("formaPago", async () => {
      const desactiva = estadoActual && !valores.estado
      if (desactiva && !(await confirmarDesactivacion())) {
        return false
      }
      const { mensaje } = await modificar.mutateAsync(valores)
      toast.success(mensaje)
      if (valores.estado !== estadoActual) {
        const respuesta = valores.estado
          ? await activar.mutateAsync(formPagoId)
          : await eliminar.mutateAsync(formPagoId)
        toast.success(respuesta.mensaje)
      }
      void navegar(rutaListado)
      return true
    })

  // Eliminar desde el encabezado: borrado lógico y vuelta al listado.
  const eliminarDesdeEncabezado = async () => {
    try {
      const { mensaje } = await eliminar.mutateAsync(formPagoId)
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
        titulo={formaPago.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar forma de pago",
                descripcion: (
                  <DescripcionEliminacion descri={formaPago.data.descri} />
                ),
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      <FormularioFormaPago
        valoresIniciales={aFormularioFormaPago(formaPago.data)}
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
        titulo="Desactivar forma de pago"
        descripcion={<DescripcionEliminacion descri={formaPago.data.descri} />}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de una forma de pago. */
export function PaginaFormaPago() {
  const { formPagoId } = useParams()
  const listado = useRutaRetorno(RUTA_FORMAS_PAGO)
  const id = formPagoId && /^\d+$/.test(formPagoId) ? Number(formPagoId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Forma de pago"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionFormaPago key={id} formPagoId={id} rutaListado={listado.ruta} />
      )}
    </section>
  )
}
