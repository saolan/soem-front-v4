import { useState } from "react"
import { useNavigate, useParams } from "react-router"
import { toast } from "sonner"

import { mensajeDeError } from "@/compartido/api/errores"
import { AvisoError } from "@/compartido/componentes/AvisoError"
import { DialogoCambiosSinGuardar } from "@/compartido/componentes/DialogoCambiosSinGuardar"
import { EncabezadoDetalle } from "@/compartido/componentes/EncabezadoDetalle"
import { Skeleton } from "@/compartido/componentes/ui/skeleton"
import { useAvisoCambiosSinGuardar } from "@/compartido/hooks/useAvisoCambiosSinGuardar"
import { useRutaRetorno } from "@/compartido/hooks/useRutaRetorno"
import { useTienePermiso } from "@/compartido/sesion/useTienePermiso"
import {
  useCrearPermiso,
  useModificarPermiso,
  usePermiso,
} from "@/modulos/seguridad/api/permisos"
import { FormularioPermiso } from "@/modulos/seguridad/componentes/FormularioPermiso"
import {
  RECURSO_SEGURIDAD,
  RUTA_PERMISOS,
} from "@/modulos/seguridad/constantes"
import {
  aFormularioPermiso,
  valoresPermisoNuevo,
  type PermisoValidado,
} from "@/modulos/seguridad/esquemas/permiso"

// Qué se perdería al salir con cambios sin guardar (aviso de salida).
const DATOS_PERMISO = "los datos del permiso"

// Migas de pan de las pantallas de un permiso.
const MIGAS = { modulo: "Seguridad", etiquetaListado: "Permisos" }

/** Alta de un permiso. Al crearlo se vuelve al listado. */
export function PaginaNuevoPermiso() {
  const navegar = useNavigate()
  const listado = useRutaRetorno(RUTA_PERMISOS)
  const crear = useCrearPermiso()
  const puedeCrear = useTienePermiso(RECURSO_SEGURIDAD, "crear")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    permiso: { pendiente: cambios, descripcion: DATOS_PERMISO },
  })

  const guardar = (valores: PermisoValidado) =>
    salida.sinAviso("permiso", async () => {
      const { mensaje } = await crear.mutateAsync(valores)
      toast.success(mensaje)
      void navegar(listado.ruta)
    })

  return (
    <section className="flex flex-col gap-6">
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={listado.ruta}
        titulo="Nuevo permiso"
      />
      {puedeCrear ? (
        <FormularioPermiso
          esAlta
          valoresIniciales={valoresPermisoNuevo}
          soloLectura={false}
          textoGuardar="Crear permiso"
          onGuardar={guardar}
          onCancelar={() => void navegar(listado.ruta)}
          onCambiosPendientes={setCambios}
        />
      ) : (
        <AvisoError mensaje="No tiene permiso para crear permisos." />
      )}
      <DialogoCambiosSinGuardar salida={salida} />
    </section>
  )
}

/** Esqueleto con la forma de la pantalla de edición. */
function CargandoPermiso() {
  return (
    <div role="status" className="flex flex-col gap-6">
      <span className="sr-only">Cargando permiso…</span>
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  )
}

function EdicionPermiso({
  permisoId,
  rutaListado,
}: {
  permisoId: number
  rutaListado: string
}) {
  const navegar = useNavigate()
  const permiso = usePermiso(permisoId)
  const modificar = useModificarPermiso(permisoId)
  const puedeModificar = useTienePermiso(RECURSO_SEGURIDAD, "modificar")
  const [cambios, setCambios] = useState(false)
  const salida = useAvisoCambiosSinGuardar({
    permiso: { pendiente: cambios, descripcion: DATOS_PERMISO },
  })

  if (permiso.isPending) {
    return <CargandoPermiso />
  }
  if (permiso.isError) {
    return (
      <>
        <EncabezadoDetalle
          {...MIGAS}
          rutaListado={rutaListado}
          titulo="Permiso"
        />
        <AvisoError mensaje={mensajeDeError(permiso.error)} />
      </>
    )
  }

  const guardar = (valores: PermisoValidado) =>
    salida.sinAviso("permiso", async () => {
      const { mensaje } = await modificar.mutateAsync({
        valores,
        valor: permiso.data.valor ?? null,
      })
      toast.success(mensaje)
      void navegar(rutaListado)
    })

  // Sin "Eliminar" en el encabezado: el recurso no tiene DELETE.
  return (
    <>
      <EncabezadoDetalle
        {...MIGAS}
        rutaListado={rutaListado}
        titulo={permiso.data.descri}
      />
      <FormularioPermiso
        esAlta={false}
        valoresIniciales={aFormularioPermiso(permiso.data)}
        soloLectura={!puedeModificar}
        textoGuardar="Guardar cambios"
        onGuardar={guardar}
        onCancelar={() => void navegar(rutaListado)}
        onCambiosPendientes={setCambios}
      />
      <DialogoCambiosSinGuardar salida={salida} />
    </>
  )
}

/** Edición (o consulta sin permiso de modificar) de un permiso. */
export function PaginaPermiso() {
  const { permisoId } = useParams()
  const listado = useRutaRetorno(RUTA_PERMISOS)
  const id = permisoId && /^\d+$/.test(permisoId) ? Number(permisoId) : null

  return (
    <section className="flex flex-col gap-6">
      {id === null ? (
        <>
          <EncabezadoDetalle
            {...MIGAS}
            rutaListado={listado.ruta}
            titulo="Permiso"
          />
          <AvisoError mensaje="El recurso solicitado no existe" />
        </>
      ) : (
        <EdicionPermiso key={id} permisoId={id} rutaListado={listado.ruta} />
      )}
    </section>
  )
}
