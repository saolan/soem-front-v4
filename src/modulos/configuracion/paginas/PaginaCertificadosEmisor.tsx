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
  useActivarCertificadoEmisor,
  useCertificadosEmisor,
  useEliminarCertificadoEmisor,
} from "@/modulos/configuracion/api/certificadosEmisor"
import {
  RECURSO_CONFIGURACION,
  RUTA_NUEVO_CERTIFICADO_EMISOR,
  rutaCertificadoEmisor,
} from "@/modulos/configuracion/constantes"
import { FiltrosCertificadosEmisor } from "@/modulos/configuracion/componentes/FiltrosCertificadosEmisor"
import { TarjetaCertificadoEmisor } from "@/modulos/configuracion/componentes/TarjetaCertificadoEmisor"
import {
  CAMPOS_ORDEN_CERTIFICADO_EMISOR,
  FILTROS_CERTIFICADO_EMISOR,
  type CertEmisDTO,
} from "@/modulos/configuracion/esquemas/certificadoEmisor"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_CERTIFICADO_EMISOR,
  ordenPredeterminado: { ordenarPor: "descri", direccion: "asc" },
  filtros: FILTROS_CERTIFICADO_EMISOR,
} as const

export function PaginaCertificadosEmisor() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const certificados = useCertificadosEmisor({
    pagina,
    tamanio,
    orden,
    filtros,
  })
  const eliminar = useEliminarCertificadoEmisor()
  const [porEliminar, setPorEliminar] = useState<CertEmisDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")
  // Reactivar es el PUT del registro completo (no hay /activar): además de
  // eliminar (quien cambia el estado) exige permiso para modificar.
  const puedeActivar = puedeEliminar && puedeModificar

  // Reactivar no es destructivo: sin confirmación.
  const { mutate: mutarActivar, isPending: activando } =
    useActivarCertificadoEmisor()
  const activar = useCallback(
    (certificado: CertEmisDTO) =>
      mutarActivar(certificado, {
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
    (certificado: CertEmisDTO) => (
      <AccionesRegistro
        descripcion={certificado.descri}
        ruta={rutaCertificadoEmisor(certificado.certEmisId)}
        activo={certificado.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        puedeActivar={puedeActivar}
        onEliminar={() => setPorEliminar(certificado)}
        onActivar={() => activar(certificado)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, puedeActivar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<CertEmisDTO>[]>(
    () => [
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      { id: "certCn", accessorKey: "certCn", header: "Nombre común (CN)" },
      { id: "certO", accessorKey: "certO", header: "Organización (O)" },
      {
        id: "certC",
        accessorKey: "certC",
        header: "País (C)",
        meta: { clase: "w-28" },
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
    eliminar.mutate(porEliminar.certEmisId, {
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
        <EncabezadoPagina titulo="Certificados emisores">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVO_CERTIFICADO_EMISOR}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosCertificadosEmisor
          key={JSON.stringify(filtros)}
          filtros={filtros}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de certificados emisores"
        columnas={columnas}
        datos={certificados.data?.datos}
        paginacion={certificados.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={certificados.isPending}
        actualizando={certificados.isPlaceholderData}
        error={certificados.error}
        idFila={(certificado) => String(certificado.certEmisId)}
        tarjeta={(certificado) => (
          <TarjetaCertificadoEmisor
            certificado={certificado}
            acciones={acciones(certificado)}
          />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void certificados.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar certificado emisor"
        descripcion={
          <>
            El certificado emisor <strong>{porEliminar?.descri}</strong> quedará
            en estado Inactivo y dejará de ofrecerse en el certificado de las
            sucursales. No se puede desactivar si alguna sucursal lo tiene
            asignado. ¿Desea continuar?
          </>
        }
        textoConfirmar="Eliminar"
        pendiente={eliminar.isPending}
        onConfirmar={confirmarEliminacion}
      />
    </section>
  )
}
