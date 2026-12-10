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
  useActivarFormaPago,
  useFormasPago,
  useEliminarFormaPago,
} from "@/modulos/configuracion/api/formasPago"
import {
  RECURSO_CONFIGURACION,
  RUTA_NUEVA_FORMA_PAGO,
  rutaFormaPago,
} from "@/modulos/configuracion/constantes"
import { FiltrosFormasPago } from "@/modulos/configuracion/componentes/FiltrosFormasPago"
import { TarjetaFormaPago } from "@/modulos/configuracion/componentes/TarjetaFormaPago"
import {
  CAMPOS_ORDEN_FORMA_PAGO,
  FILTROS_FORMA_PAGO,
  type FormPagoDTO,
} from "@/modulos/configuracion/esquemas/formaPago"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_FORMA_PAGO,
  ordenPredeterminado: { ordenarPor: "descri", direccion: "asc" },
  filtros: FILTROS_FORMA_PAGO,
} as const

export function PaginaFormasPago() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const formasPago = useFormasPago({ pagina, tamanio, orden, filtros })
  const eliminar = useEliminarFormaPago()
  const [porEliminar, setPorEliminar] = useState<FormPagoDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")

  // Reactivar no es destructivo: sin confirmación.
  const { mutate: mutarActivar, isPending: activando } = useActivarFormaPago()
  const activar = useCallback(
    (formaPago: FormPagoDTO) =>
      mutarActivar(formaPago.formPagoId, {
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
    (formaPago: FormPagoDTO) => (
      <AccionesRegistro
        descripcion={formaPago.descri}
        ruta={rutaFormaPago(formaPago.formPagoId)}
        activo={formaPago.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        onEliminar={() => setPorEliminar(formaPago)}
        onActivar={() => activar(formaPago)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<FormPagoDTO>[]>(
    () => [
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      {
        id: "modulo",
        accessorKey: "modulo",
        header: "Módulo",
        meta: { clase: "w-36" },
      },
      {
        id: "tipo",
        accessorKey: "tipo",
        header: "Tipo",
        meta: { clase: "w-24" },
      },
      {
        id: "tipo2",
        accessorKey: "tipo2",
        header: "Tipo 2",
        meta: { clase: "w-24" },
      },
      {
        id: "refere",
        accessorKey: "refere",
        header: "Referencia",
        meta: { clase: "w-36" },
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
    eliminar.mutate(porEliminar.formPagoId, {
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
        <EncabezadoPagina titulo="Formas de pago">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVA_FORMA_PAGO}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosFormasPago
          key={JSON.stringify(filtros)}
          filtros={filtros}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de formas de pago"
        columnas={columnas}
        datos={formasPago.data?.datos}
        paginacion={formasPago.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={formasPago.isPending}
        actualizando={formasPago.isPlaceholderData}
        error={formasPago.error}
        idFila={(formaPago) => String(formaPago.formPagoId)}
        tarjeta={(formaPago) => (
          <TarjetaFormaPago
            formaPago={formaPago}
            acciones={acciones(formaPago)}
          />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void formasPago.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar forma de pago"
        descripcion={
          <>
            La forma de pago <strong>{porEliminar?.descri}</strong> quedará en
            estado Inactivo y los roles perderán el acceso a ella. ¿Desea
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
