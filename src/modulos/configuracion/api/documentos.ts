import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { z } from "zod"

import { clienteHttp, type RespuestaHttp } from "@/compartido/api/clienteHttp"
import { esquemaComboDTO } from "@/compartido/api/esquemas"
import type { OrdenListado } from "@/compartido/hooks/useParametrosListado"
import {
  aCuerpoDocumento,
  esquemaCatalogosDocumentoDTO,
  esquemaDocumentoDTO,
  type CampoOrdenDocumento,
  type DocumentoDTO,
  type DocumentoValidado,
  type FiltroDocumento,
} from "@/modulos/configuracion/esquemas/documento"

export interface ParametrosDocumentos {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenDocumento>
  filtros: Partial<Record<FiltroDocumento, string>>
}

export const clavesDocumentos = {
  todos: ["documentos"] as const,
  lista: (parametros: ParametrosDocumentos) =>
    ["documentos", "lista", parametros] as const,
  detalle: (id: number) => ["documentos", "detalle", id] as const,
  combo: ["documentos", "combo"] as const,
  catalogos: ["documentos", "catalogos"] as const,
}

/** Invalida todo el recurso (listados, combo) salvo un detalle. */
function invalidarSalvo(queryClient: QueryClient, documentoId: number) {
  void queryClient.invalidateQueries({
    queryKey: clavesDocumentos.todos,
    predicate: ({ queryKey }) =>
      queryKey[1] !== "catalogos" &&
      !(queryKey[1] === "detalle" && queryKey[2] === documentoId),
  })
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso se invalida sin esperar.
 */
function actualizarCacheDocumento(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<DocumentoDTO>
) {
  const { documentoId } = respuesta.datos
  queryClient.setQueryData(clavesDocumentos.detalle(documentoId), respuesta)
  invalidarSalvo(queryClient, documentoId)
}

export function buscarDocumentos({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosDocumentos) {
  return clienteHttp("/documentos", {
    esquema: z.array(esquemaDocumentoDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useDocumentos(parametros: ParametrosDocumentos) {
  return useQuery({
    queryKey: clavesDocumentos.lista(parametros),
    queryFn: () => buscarDocumentos(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useDocumento(id: number | null) {
  return useQuery({
    queryKey: clavesDocumentos.detalle(id ?? 0),
    queryFn: () =>
      clienteHttp(`/documentos/${id}`, { esquema: esquemaDocumentoDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

/** Documentos activos de todos los módulos (documento superior). */
export function useComboDocumentos() {
  return useQuery({
    queryKey: clavesDocumentos.combo,
    queryFn: () =>
      clienteHttp("/documentos/combo", { esquema: z.array(esquemaComboDTO) }),
    select: (respuesta) => respuesta.datos,
  })
}

/** Listas del formulario y del filtro de módulo (GET /documentos/catalogos). */
export function useCatalogosDocumento() {
  return useQuery({
    queryKey: clavesDocumentos.catalogos,
    queryFn: () =>
      clienteHttp("/documentos/catalogos", {
        esquema: esquemaCatalogosDocumentoDTO,
      }),
    select: (respuesta) => respuesta.datos,
  })
}

export function useCrearDocumento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: DocumentoValidado) =>
      clienteHttp("/documentos", {
        metodo: "POST",
        cuerpo: aCuerpoDocumento(valores),
        esquema: esquemaDocumentoDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheDocumento(queryClient, respuesta),
  })
}

/** El PUT ignora `documentoId`, `estado` y `moduloDescri`; `moduloId` debe ser el actual. */
export function useModificarDocumento(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: DocumentoValidado) =>
      clienteHttp(`/documentos/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoDocumento(valores),
        esquema: esquemaDocumentoDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheDocumento(queryClient, respuesta),
  })
}

/** Revierte el borrado lógico (PUT /documentos/{id}/activar). */
export function useActivarDocumento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/documentos/${id}/activar`, {
        metodo: "PUT",
        esquema: esquemaDocumentoDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheDocumento(queryClient, respuesta),
  })
}

/** Borrado lógico sin restricción: deja de ofrecerse en los combos. */
export function useEliminarDocumento() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/documentos/${id}`, { metodo: "DELETE", esquema: z.null() }),
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<DocumentoDTO>>(
        clavesDocumentos.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      invalidarSalvo(queryClient, id)
    },
  })
}
