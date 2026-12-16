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
  useCrearMenu,
  useEliminarMenu,
  useMenu,
  useModificarMenu,
} from "@/modulos/seguridad/api/menus"
import { DescripcionEliminacionMenu } from "@/modulos/seguridad/componentes/DescripcionEliminacionMenu"
import { FormularioMenu } from "@/modulos/seguridad/componentes/FormularioMenu"
import { RECURSO_SEGURIDAD, RUTA_MENUS } from "@/modulos/seguridad/constantes"
import {
  aFormularioMenu,
  valoresMenuNuevo,
  type MenuFormulario,
} from "@/modulos/seguridad/esquemas/menu"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_MENU = "los datos del menú"

// Migas de pan de las pantallas de un menú.
const MIGAS = { modulo: "Seguridad", etiquetaListado: "Menús" }

/** Alta de un menú. Al crearlo se vuelve al listado. */
export function PaginaNuevoMenu() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_MENUS)
  const crear = useCrearMenu()
  const puedeCrear = useTienePermiso(RECURSO_SEGURIDAD, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    menu: { pendiente: cambios, descripcion: DATOS_MENU },
  })

  const guardar = (valores: MenuFormulario) =>
    salida.sinAviso("menu", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nuevo menú"
      />
      {puedeCrear ? (
        <FormularioMenu
          menuId={null}
          valoresIniciales={valoresMenuNuevo}
          soloLectura={false}
          textoGuardar="Crear menú"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear menús." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoMenu() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando menú…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  )
}

function EdicionMenu({
  menuId,
  rutaListado,
}: {
  menuId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const menu = useMenu(menuId)
  const modificar = useModificarMenu(menuId)
  const eliminar = useEliminarMenu()
  const puedeModificar = useTienePermiso(RECURSO_SEGURIDAD, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_SEGURIDAD, "eliminar")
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
    menu: { pendiente: cambios, descripcion: DATOS_MENU },
  })

  if (menu.isPending) {
    return <CargandoMenu />
  }
  if (menu.isError) {
    return (
      <>
        <EncabezadoDetalle {...MIGAS} rutaListado={rutaListado} titulo="Menú" />
        <AvisoError mensaje={mensajeDeError(menu.error)} />
      </>
    )
  }

  const estadoActual = menu.data.estado

  // El PUT reemplaza el registro con su `estado`: desactivar o reactivar es
  // el mismo PUT (no hay /activar). Desactivar pide confirmación antes.
  const guardar = (valores: MenuFormulario) =>
    salida.sinAviso("menu", async () => {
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
      const { mensaje } = await eliminar.mutateAsync(menuId)
      toast.success(mensaje)
      void navegar(rutaListado)
    } catch (error) {
      toast.error(mensajeDeError(error), {
        description: detalleDeError(error),
      })
    }
  }

  const descripcionEliminacion = (
    <DescripcionEliminacionMenu descri={menu.data.descri} />
  )

  return (
    <>
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={rutaListado}
        titulo={menu.data.descri}
        eliminacion={
          puedeEliminar && estadoActual
            ? {
                titulo: "Eliminar menú",
                descripcion: descripcionEliminacion,
                pendiente: eliminar.isPending,
                onConfirmar: eliminarDesdeEncabezado,
              }
            : undefined
        }
      />
      <FormularioMenu
        menuId={menuId}
        valoresIniciales={aFormularioMenu(menu.data)}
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
        titulo="Desactivar menú"
        descripcion={descripcionEliminacion}
        textoConfirmar="Desactivar"
        onConfirmar={() => responderConfirmacion(true)}
      />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de un menú. */
export function PaginaMenu() {
  const { menuId } = useParams()
  const listado = useRutaRetorno(RUTA_MENUS)
  const id = menuId && /^\d+$/.test(menuId) ? Number(menuId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Menú"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionMenu key={id} menuId={id} rutaListado={listado.ruta} />
      )}
    </section>
  )
}
