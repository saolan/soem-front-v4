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
import {
  useActivarDocumento,
  useCatalogosDocumento,
  useDocumentos,
  useEliminarDocumento,
} from "@/modulos/configuracion/api/documentos"
import {
  RECURSO_CONFIGURACION,
  RUTA_NUEVO_DOCUMENTO,
  rutaDocumento,
} from "@/modulos/configuracion/constantes"
import { FiltrosDocumentos } from "@/modulos/configuracion/componentes/FiltrosDocumentos"
import { TarjetaDocumento } from "@/modulos/configuracion/componentes/TarjetaDocumento"
import {
  CAMPOS_ORDEN_DOCUMENTO,
  ETIQUETAS_FACTOR_DOCUMENTO,
  FILTROS_DOCUMENTO,
  type DocumentoDTO,
} from "@/modulos/configuracion/esquemas/documento"

const configuracionListado = {
  camposOrden: CAMPOS_ORDEN_DOCUMENTO,
  ordenPredeterminado: { ordenarPor: "descri", direccion: "asc" },
  filtros: FILTROS_DOCUMENTO,
} as const

// Documento heredado sin especialización (V18 solo lo informa).
const SIN_MODULO = "Sin módulo"

/** Descripción del parámetro del módulo, tal como la devuelve el API. */
const etiquetaModulo = ({ moduloDescri }: DocumentoDTO) =>
  moduloDescri ?? SIN_MODULO

export function PaginaDocumentos() {
  const { search } = useLocation()
  const listado = useParametrosListado(configuracionListado)
  const { pagina, tamanio, orden, filtros } = listado
  const documentos = useDocumentos({ pagina, tamanio, orden, filtros })
  const catalogos = useCatalogosDocumento()
  const eliminar = useEliminarDocumento()
  const [porEliminar, setPorEliminar] = useState<DocumentoDTO | null>(null)

  const puedeCrear = useTienePermiso(RECURSO_CONFIGURACION, "crear")
  const puedeModificar = useTienePermiso(RECURSO_CONFIGURACION, "modificar")
  const puedeEliminar = useTienePermiso(RECURSO_CONFIGURACION, "eliminar")

  // Reactivar no es destructivo: sin confirmación.
  const { mutate: mutarActivar, isPending: activando } = useActivarDocumento()
  const activar = useCallback(
    (documento: DocumentoDTO) =>
      mutarActivar(documento.documentoId, {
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
    (documento: DocumentoDTO) => (
      <AccionesRegistro
        descripcion={documento.descri}
        ruta={rutaDocumento(documento.documentoId)}
        activo={documento.estado}
        puedeModificar={puedeModificar}
        puedeEliminar={puedeEliminar}
        onEliminar={() => setPorEliminar(documento)}
        onActivar={() => activar(documento)}
        activando={activando}
      />
    ),
    [puedeModificar, puedeEliminar, activar, activando]
  )

  const columnas = useMemo<ColumnaTabla<DocumentoDTO>[]>(
    () => [
      { id: "descri", accessorKey: "descri", header: "Descripción" },
      {
        id: "moduloDescri",
        header: "Módulo",
        meta: { clase: "w-48" },
        enableSorting: false,
        cell: ({ row }) => etiquetaModulo(row.original),
      },
      {
        id: "numero",
        accessorKey: "numero",
        header: "Número",
        meta: { clase: "w-28" },
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.numero}</span>
        ),
      },
      {
        id: "factor",
        accessorKey: "factor",
        header: "Factor",
        meta: { clase: "w-32" },
        cell: ({ row }) => (
          <Badge variant="secondary">
            {ETIQUETAS_FACTOR_DOCUMENTO[row.original.factor] ??
              row.original.factor}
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
    eliminar.mutate(porEliminar.documentoId, {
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
        <EncabezadoPagina titulo="Documentos">
          {puedeCrear && (
            <Link
              to={RUTA_NUEVO_DOCUMENTO}
              state={estadoRetorno(search)}
              className={buttonVariants({ className: "w-24" })}
            >
              <PlusIcon aria-hidden="true" />
              Nuevo
            </Link>
          )}
        </EncabezadoPagina>
        <Separator />
        <FiltrosDocumentos
          key={JSON.stringify(filtros)}
          filtros={filtros}
          modulos={catalogos.data?.modulos ?? []}
          onAplicar={listado.cambiarFiltros}
        />
      </div>

      <TablaPaginada
        titulo="Listado de documentos"
        columnas={columnas}
        datos={documentos.data?.datos}
        paginacion={documentos.data?.paginacion}
        tamanio={tamanio}
        orden={orden}
        cargando={documentos.isPending}
        actualizando={documentos.isPlaceholderData}
        error={documentos.error}
        idFila={(documento) => String(documento.documentoId)}
        tarjeta={(documento) => (
          <TarjetaDocumento
            documento={documento}
            etiquetaModulo={etiquetaModulo(documento)}
            acciones={acciones(documento)}
          />
        )}
        onOrden={listado.cambiarOrden}
        onPagina={listado.cambiarPagina}
        onTamanio={listado.cambiarTamanio}
        onReintentar={() => void documentos.refetch()}
      />

      <DialogoConfirmacion
        abierto={porEliminar !== null}
        onAbiertoChange={(abierto) => {
          if (!abierto) {
            setPorEliminar(null)
          }
        }}
        titulo="Eliminar documento"
        descripcion={
          <>
            El documento <strong>{porEliminar?.descri}</strong> quedará en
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
