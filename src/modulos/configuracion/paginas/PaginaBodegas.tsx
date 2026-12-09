import { PlusIcon } from "lucide-react"
import { useCallback, useMemo, useState } from "react"
import { Link, useLocation } from "react-router"
import { toast } from "sonner"

import { detalleDeError, mensajeDeError } from "@/compartido/api/errores"
import { AccionesRegistro } from "@/compartido/componentes/AccionesRegistro"
import { DialogoConfirmacion } from "@/compartido/componentes/DialogoConfirmacion"
import { EncabezadoPagina } from "@/compartido/componentes/EncabezadoPagina"
import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import {
  TablaPaginada,
  type ColumnaTabla,
} from "@/compartido/componentes/TablaPaginada"
import { buttonVariants } from "@/compartido/componentes/ui/button"
import { Separator } from "@/compartido/componentes/ui/separator"
import { useParametrosListado } from "@/compartido/hooks/useParametrosListado"
import { estadoRetorno } from "@/compartido/hooks/useRutaRetorno"
import { useTienePermiso } from "@/compartido/sesion/useTienePermiso"
import {
  useActivarBodega,
  useBodegas,
  useEliminarBodega,
} from "@/modulos/configuracion/api/bodegas"
import {
  RECURSO_CONFIGURACION,
  RUTA_NUEVA_BODEGA,
  rutaBodega,
} from "@/modulos/configuracion/constantes"
import { FiltrosBodegas } from "@/modulos/configuracion/componentes/FiltrosBodegas"
import { TarjetaBodega } from "@/modulos/configuracion/componentes/TarjetaBodega"
import {
  CAMPOS_ORDEN_BODEGA,
  FILTROS_BODEGA,
  type BodegaDTO,
} from "@/modulos/configuracion/esquemas/bodega"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_BODEGA,
  ordenPredeterminado: { ordenarPor: "descri", direccion: "asc" },
  filtros: FILTROS_BODEGA,
} as const

export function PaginaBodegas() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const bodegas = useBodegas({ pagina, tamanio, orden, filtros })
  const eliminar = useEliminarBodega()
  const [porEliminar, setPorEliminar] = useState<BodegaDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")

  // Reactivar no es destructivo: sin confirmación.
  const { mutate: mutarActivar, isPending: activando } = useActivarBodega()
  const activar = useCallback(
    (bodega: BodegaDTO) =>
      mutarActivar(bodega.bodegaId, {
        onSuccess: ({ mensaje }) => toast.success(mensaje),
        onError: (error) =>
          toast.error(mensajeDeError(error), {
            description: detalleDeError(error),
          }),
      }),
    [mutarActivar]
  )

  // Compartido por la columna de la tabla y la tarjeta móvil.
  const acciones = useCallback(
    (bodega: BodegaDTO) => (
      <AccionesRegistro
        descripcion={bodega.descri}
        ruta={rutaBodega(bodega.bodegaId)}
        activo={bodega.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        onEliminar={() => setPorEliminar(bodega)}
        onActivar={() => activar(bodega)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<BodegaDTO>[]>(
    () => [
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      {
        id: "estado",
        accessorKey: "estado",
        header: "Estado",
        meta: { clase: "w-28" },
        cell: ({ row }) => <EtiquetaEstado activo={row.original.estado} />,
      },
      {
        id: "acciones",
        header: "Acciones",
        meta: { clase: "w-28" },
        enableSorting: false,
        cell: ({ row }) => acciones(row.original),
      },
    ],
    [acciones]
  )

  const confirmarEliminacion = () => {
    if (!porEliminar) {
      return
    }
    eliminar.mutate(porEliminar.bodegaId, {
      onSuccess: ({ mensaje }) => toast.success(mensaje),
      onError: (error) =>
        toast.error(mensajeDeError(error), {
          description: detalleDeError(error),
        }),
      onSettled: () => setPorEliminar(null),
    })
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <EncabezadoPagina titulo="Bodegas">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVA_BODEGA}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosBodegas
          key={JSON.stringify(filtros)}
          filtros={filtros}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de bodegas"
        columnas={columnas}
        datos={bodegas.data?.datos}
        paginacion={bodegas.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={bodegas.isPending}
        actualizando={bodegas.isPlaceholderData}
        error={bodegas.error}
        idFila={(bodega) => String(bodega.bodegaId)}
        tarjeta={(bodega) => (
          <TarjetaBodega bodega={bodega} acciones={acciones(bodega)} />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void bodegas.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar bodega"
        descripcion={
          <>
            La bodega <strong>{porEliminar?.descri}</strong> quedará en estado
            Inactivo y los roles perderán el acceso a ella. ¿Desea continuar?
          </>
        }
        textoConfirmar="Eliminar"
        pendiente={eliminar.isPending}
        onConfirmar={confirmarEliminacion}
      />
    </section>
  )
}
