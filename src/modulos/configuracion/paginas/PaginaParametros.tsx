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
  useActivarParametro,
  useEliminarParametro,
  useParametros,
} from "@/modulos/configuracion/api/parametros"
import {
  RECURSO_CONFIGURACION,
  RUTA_NUEVO_PARAMETRO,
  rutaParametro,
} from "@/modulos/configuracion/constantes"
import { FiltrosParametros } from "@/modulos/configuracion/componentes/FiltrosParametros"
import { TarjetaParametro } from "@/modulos/configuracion/componentes/TarjetaParametro"
import {
  CAMPOS_ORDEN_PARAMETRO,
  FILTROS_PARAMETRO,
  type ParametroDTO,
} from "@/modulos/configuracion/esquemas/parametro"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_PARAMETRO,
  ordenPredeterminado: { ordenarPor: "descri", direccion: "asc" },
  filtros: FILTROS_PARAMETRO,
} as const

export function PaginaParametros() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const parametros = useParametros({ pagina, tamanio, orden, filtros })
  const eliminar = useEliminarParametro()
  const [porEliminar, setPorEliminar] = useState<ParametroDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")

  // Reactivar no es destructivo: sin confirmación.
  const { mutate: mutarActivar, isPending: activando } = useActivarParametro()
  const activar = useCallback(
    (parametro: ParametroDTO) =>
      mutarActivar(parametro.parametroId, {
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
    (parametro: ParametroDTO) => (
      <AccionesRegistro
        descripcion={parametro.descri}
        ruta={rutaParametro(parametro.parametroId)}
        activo={parametro.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        onEliminar={() => setPorEliminar(parametro)}
        onActivar={() => activar(parametro)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<ParametroDTO>[]>(
    () => [
      {
        id: "codigo",
        accessorKey: "codigo",
        header: "Código",
        meta: { clase: "w-80" },
      },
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
    eliminar.mutate(porEliminar.parametroId, {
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
        <EncabezadoPagina titulo="Parámetros">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVO_PARAMETRO}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosParametros
          key={JSON.stringify(filtros)}
          filtros={filtros}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de parámetros"
        columnas={columnas}
        datos={parametros.data?.datos}
        paginacion={parametros.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={parametros.isPending}
        actualizando={parametros.isPlaceholderData}
        error={parametros.error}
        idFila={(parametro) => String(parametro.parametroId)}
        tarjeta={(parametro) => (
          <TarjetaParametro
            parametro={parametro}
            acciones={acciones(parametro)}
          />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void parametros.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar parámetro"
        descripcion={
          <>
            El parámetro <strong>{porEliminar?.descri}</strong> quedará en
            estado Inactivo y dejará de ofrecerse para seleccionar. ¿Desea
            continuar?
          </>
        }
        textoConfirmar="Eliminar"
        pendiente={eliminar.isPending}
        onConfirmar={confirmarEliminacion}
      />
    </section>
  )
}
