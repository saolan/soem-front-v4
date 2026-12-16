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
  useActivarMenu,
  useArbolMenus,
  useEliminarMenu,
  useMenus,
} from "@/modulos/seguridad/api/menus"
import { DescripcionEliminacionMenu } from "@/modulos/seguridad/componentes/DescripcionEliminacionMenu"
import { EtiquetaTipoMenu } from "@/modulos/seguridad/componentes/EtiquetaTipoMenu"
import { FiltrosMenus } from "@/modulos/seguridad/componentes/FiltrosMenus"
import { TarjetaMenu } from "@/modulos/seguridad/componentes/TarjetaMenu"
import {
  RECURSO_SEGURIDAD,
  RUTA_NUEVO_MENU,
  rutaEdicionMenu,
} from "@/modulos/seguridad/constantes"
import {
  CAMPOS_ORDEN_MENU,
  FILTROS_MENU,
  type MenuDTO,
} from "@/modulos/seguridad/esquemas/menu"
import { gruposDelArbol } from "@/modulos/seguridad/utilidades/jerarquiaMenu"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_MENU,
  ordenPredeterminado: { ordenarPor: "menuId", direccion: "asc" },
  filtros: FILTROS_MENU,
} as const

/** Texto de la columna "Menú superior" de un menú raíz. */
const SIN_SUPERIOR = "Ninguno"

export function PaginaMenus() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const menus = useMenus({ pagina, tamanio, orden, filtros })
  const arbol = useArbolMenus()
  const eliminar = useEliminarMenu()
  const [porEliminar, setPorEliminar] = useState<MenuDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_SEGURIDAD, "crear")
  const puedeModificar = useTienePermiso(RECURSO_SEGURIDAD, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_SEGURIDAD, "eliminar")
  // Reactivar es el PUT del registro completo (no hay /activar): además de
  // eliminar (quien cambia el estado) exige permiso para modificar.
  const puedeActivar = puedeEliminar && puedeModificar

  // El listado solo trae `menuSupeId`: el camino del grupo sale del árbol.
  const grupos = useMemo(() => gruposDelArbol(arbol.data ?? []), [arbol.data])
  const superiorDe = useCallback(
    (menu: MenuDTO) => {
      if (menu.menuSupeId == null) {
        return SIN_SUPERIOR
      }
      return (
        grupos.find((grupo) => grupo.menuId === menu.menuSupeId)?.etiqueta ?? ""
      )
    },
    [grupos]
  )

  // Reactivar no es destructivo: sin confirmación.
  const { mutate: mutarActivar, isPending: activando } = useActivarMenu()
  const activar = useCallback(
    (menu: MenuDTO) =>
      mutarActivar(menu, {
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
    (menu: MenuDTO) => (
      <AccionesRegistro
        descripcion={menu.descri}
        ruta={rutaEdicionMenu(menu.menuId)}
        activo={menu.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        puedeActivar={puedeActivar}
        onEliminar={() => setPorEliminar(menu)}
        onActivar={() => activar(menu)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, puedeActivar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<MenuDTO>[]>(
    () => [
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      {
        id: "menuSupeId",
        header: "Menú superior",
        enableSorting: false,
        cell: ({ row }) => superiorDe(row.original),
      },
      {
        id: "detall",
        accessorKey: "detall",
        header: "Tipo",
        meta: { clase: "w-28" },
        cell: ({ row }) => <EtiquetaTipoMenu pagina={row.original.detall} />,
      },
      {
        id: "paginaRuta",
        header: "Ruta",
        enableSorting: false,
        cell: ({ row }) => row.original.paginaRuta ?? "",
      },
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
    [acciones, superiorDe]
  )

  const confirmarEliminacion = () => {
    if (!porEliminar) {
      return
    }
    eliminar.mutate(porEliminar.menuId, {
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
        <EncabezadoPagina titulo="Menús">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVO_MENU}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosMenus
          key={JSON.stringify(filtros)}
          filtros={filtros}
          grupos={grupos}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de menús"
        columnas={columnas}
        datos={menus.data?.datos}
        paginacion={menus.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={menus.isPending}
        actualizando={menus.isPlaceholderData}
        error={menus.error}
        idFila={(menu) => String(menu.menuId)}
        tarjeta={(menu) => (
          <TarjetaMenu
            menu={menu}
            superior={superiorDe(menu)}
            acciones={acciones(menu)}
          />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void menus.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar menú"
        descripcion={
          <DescripcionEliminacionMenu descri={porEliminar?.descri ?? ""} />
        }
        textoConfirmar="Eliminar"
        pendiente={eliminar.isPending}
        onConfirmar={confirmarEliminacion}
      />
    </section>
  )
}
