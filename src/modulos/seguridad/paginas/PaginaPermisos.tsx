import { PlusIcon } from "lucide-react"
import { useCallback, useMemo } from "react"
import { Link, useLocation } from "react-router"

import { EnlaceDetalleRegistro } from "@/compartido/componentes/AccionesRegistro"
import { EncabezadoPagina } from "@/compartido/componentes/EncabezadoPagina"
import {
  TablaPaginada,
  type ColumnaTabla,
} from "@/compartido/componentes/TablaPaginada"
import { buttonVariants } from "@/compartido/componentes/ui/button"
import { Separator } from "@/compartido/componentes/ui/separator"
import { useParametrosListado } from "@/compartido/hooks/useParametrosListado"
import { estadoRetorno } from "@/compartido/hooks/useRutaRetorno"
import { useTienePermiso } from "@/compartido/sesion/useTienePermiso"
import { usePermisos } from "@/modulos/seguridad/api/permisos"
import { FiltrosPermisos } from "@/modulos/seguridad/componentes/FiltrosPermisos"
import { TarjetaPermiso } from "@/modulos/seguridad/componentes/TarjetaPermiso"
import {
  RECURSO_SEGURIDAD,
  RUTA_NUEVO_PERMISO,
  rutaEdicionPermiso,
} from "@/modulos/seguridad/constantes"
import {
  CAMPOS_ORDEN_PERMISO,
  etiquetaAccion,
  FILTROS_PERMISO,
  type PermisoDTO,
} from "@/modulos/seguridad/esquemas/permiso"

// Orden predeterminado del back-end (PermisoControlador#buscar).
const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_PERMISO,
  ordenPredeterminado: { ordenarPor: "recurso", direccion: "asc" },
  filtros: FILTROS_PERMISO,
} as const

/**
 * Listado del catálogo de permisos. Sin eliminar ni reactivar: el recurso no
 * tiene `estado` ni DELETE (PermisoControlador); a un rol se le quita un
 * permiso desde sus asignaciones.
 */
export function PaginaPermisos() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const permisos = usePermisos({ pagina, tamanio, orden, filtros })

  const puedeCrear = useTienePermiso(RECURSO_SEGURIDAD, "crear")
  const puedeModificar = useTienePermiso(RECURSO_SEGURIDAD, "modificar")

  // Compartido por la columna de la tabla y la tarjeta móvil.
  const acciones = useCallback(
    (permiso: PermisoDTO) => (
      <EnlaceDetalleRegistro
        descripcion={permiso.descri}
        ruta={rutaEdicionPermiso(permiso.permisoId)}
        puedeModificar={puedeModificar}
      />
    ),
    [puedeModificar]
  )

  const columnas = useMemo<ColumnaTabla<PermisoDTO>[]>(
    () => [
      { id: "recurso", accessorKey: "recurso", header: "Recurso" },
      {
        id: "accion",
        accessorKey: "accion",
        header: "Acción",
        meta: { clase: "w-36" },
        cell: ({ row }) => etiquetaAccion(row.original.accion),
      },
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      {
        id: "acciones",
        header: "Acciones",
        meta: { clase: "w-24" },
        enableSorting: false,
        cell: ({ row }) => acciones(row.original),
      },
    ],
    [acciones]
  )

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <EncabezadoPagina titulo="Permisos">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVO_PERMISO}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosPermisos
          key={JSON.stringify(filtros)}
          filtros={filtros}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de permisos"
        columnas={columnas}
        datos={permisos.data?.datos}
        paginacion={permisos.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={permisos.isPending}
        actualizando={permisos.isPlaceholderData}
        error={permisos.error}
        idFila={(permiso) => String(permiso.permisoId)}
        tarjeta={(permiso) => (
          <TarjetaPermiso permiso={permiso} acciones={acciones(permiso)} />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void permisos.refetch()}
      />
    </section>
  )
}
