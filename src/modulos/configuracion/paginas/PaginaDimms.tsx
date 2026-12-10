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
import { Badge } from "@/compartido/componentes/ui/badge"
import { buttonVariants } from "@/compartido/componentes/ui/button"
import { Separator } from "@/compartido/componentes/ui/separator"
import { useParametrosListado } from "@/compartido/hooks/useParametrosListado"
import { estadoRetorno } from "@/compartido/hooks/useRutaRetorno"
import { useTienePermiso } from "@/compartido/sesion/useTienePermiso"
import { formatoDecimal } from "@/compartido/utilidades/numero"
import {
  useActivarDimm,
  useDimms,
  useEliminarDimm,
  useTablasDimm,
} from "@/modulos/configuracion/api/dimms"
import {
  RECURSO_CONFIGURACION,
  RUTA_NUEVO_DIMM,
  rutaDimm,
} from "@/modulos/configuracion/constantes"
import { FiltrosDimms } from "@/modulos/configuracion/componentes/FiltrosDimms"
import { TarjetaDimm } from "@/modulos/configuracion/componentes/TarjetaDimm"
import {
  CAMPOS_ORDEN_DIMM,
  ETIQUETAS_FACTOR,
  FILTROS_DIMM,
  type DimmDTO,
} from "@/modulos/configuracion/esquemas/dimm"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_DIMM,
  ordenPredeterminado: { ordenarPor: "tablaRefe", direccion: "asc" },
  filtros: FILTROS_DIMM,
} as const

export function PaginaDimms() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const dimms = useDimms({ pagina, tamanio, orden, filtros })
  const tablas = useTablasDimm()
  const eliminar = useEliminarDimm()
  const [porEliminar, setPorEliminar] = useState<DimmDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")

  // Reactivar no es destructivo: sin confirmación. Puede responder 409 si
  // otro registro activo de la tabla ya usa el código.
  const { mutate: mutarActivar, isPending: activando } = useActivarDimm()
  const activar = useCallback(
    (dimm: DimmDTO) =>
      mutarActivar(dimm.dimmId, {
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
    (dimm: DimmDTO) => (
      <AccionesRegistro
        descripcion={dimm.descri}
        ruta={rutaDimm(dimm.dimmId)}
        activo={dimm.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        onEliminar={() => setPorEliminar(dimm)}
        onActivar={() => activar(dimm)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<DimmDTO>[]>(
    () => [
      {
        id: "tablaRefe",
        accessorKey: "tablaRefe",
        header: "Tabla",
        meta: { clase: "w-32" },
      },
      {
        id: "codigo",
        accessorKey: "codigo",
        header: "Código",
        meta: { clase: "w-28" },
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.codigo}</span>
        ),
      },
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      {
        id: "porcen",
        accessorKey: "porcen",
        header: "Porcentaje",
        meta: { clase: "w-32" },
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatoDecimal(row.original.porcen)}
          </span>
        ),
      },
      {
        id: "factor",
        accessorKey: "factor",
        header: "Factor",
        meta: { clase: "w-32" },
        cell: ({ row }) => (
          <Badge variant="secondary">
            {ETIQUETAS_FACTOR[row.original.factor] ?? row.original.factor}
          </Badge>
        ),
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
    [acciones]
  )

  const confirmarEliminacion = () => {
    if (!porEliminar) {
      return
    }
    eliminar.mutate(porEliminar.dimmId, {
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
        <EncabezadoPagina titulo="DIMM">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVO_DIMM}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosDimms
          key={JSON.stringify(filtros)}
          filtros={filtros}
          tablas={tablas.data ?? []}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de registros DIMM"
        columnas={columnas}
        datos={dimms.data?.datos}
        paginacion={dimms.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={dimms.isPending}
        actualizando={dimms.isPlaceholderData}
        error={dimms.error}
        idFila={(dimm) => String(dimm.dimmId)}
        tarjeta={(dimm) => (
          <TarjetaDimm dimm={dimm} acciones={acciones(dimm)} />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void dimms.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar registro DIMM"
        descripcion={
          <>
            El registro <strong>{porEliminar?.descri}</strong> quedará en estado
            Inactivo y dejará de ofrecerse para seleccionar. ¿Desea continuar?
          </>
        }
        textoConfirmar="Eliminar"
        pendiente={eliminar.isPending}
        onConfirmar={confirmarEliminacion}
      />
    </section>
  )
}
