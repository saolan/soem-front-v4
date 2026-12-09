import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { z } from "zod"

import { clienteHttp, type RespuestaHttp } from "@/compartido/api/clienteHttp"
import type { OrdenListado } from "@/compartido/hooks/useParametrosListado"
import {
  aCuerpoBodega,
  esquemaBodegaDTO,
  type BodegaDTO,
  type BodegaFormulario,
  type CampoOrdenBodega,
  type FiltroBodega,
} from "@/modulos/configuracion/esquemas/bodega"

export interface ParametrosBodegas {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenBodega>
  filtros: Partial<Record<FiltroBodega, string>>
}

export const clavesBodegas = {
  todos: ["bodegas"] as const,
  lista: (parametros: ParametrosBodegas) =>
    ["bodegas", "lista", parametros] as const,
  detalle: (id: number) => ["bodegas", "detalle", id] as const,
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso (listados, combo) se invalida sin esperar, para liberar
 * el formulario en cuanto responde el guardado.
 */
function actualizarCacheBodega(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<BodegaDTO>
) {
  const { bodegaId } = respuesta.datos
  queryClient.setQueryData(clavesBodegas.detalle(bodegaId), respuesta)
  void queryClient.invalidateQueries({
    queryKey: clavesBodegas.todos,
    predicate: ({ queryKey }) =>
      !(queryKey[1] === "detalle" && queryKey[2] === bodegaId),
  })
}

export function buscarBodegas({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosBodegas) {
  return clienteHttp("/bodegas", {
    esquema: z.array(esquemaBodegaDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useBodegas(parametros: ParametrosBodegas) {
  return useQuery({
    queryKey: clavesBodegas.lista(parametros),
    queryFn: () => buscarBodegas(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useBodega(id: number | null) {
  return useQuery({
    queryKey: clavesBodegas.detalle(id ?? 0),
    queryFn: () => clienteHttp(`/bodegas/${id}`, { esquema: esquemaBodegaDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

export function useCrearBodega() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: BodegaFormulario) =>
      clienteHttp("/bodegas", {
        metodo: "POST",
        cuerpo: aCuerpoBodega(valores),
        esquema: esquemaBodegaDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheBodega(queryClient, respuesta),
  })
}

/** El PUT ignora `estado`: se cambia con DELETE o PUT /activar. */
export function useModificarBodega(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: BodegaFormulario) =>
      clienteHttp(`/bodegas/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoBodega(valores),
        esquema: esquemaBodegaDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheBodega(queryClient, respuesta),
  })
}

/**
 * Revierte el borrado lógico (PUT /bodegas/{id}/activar, mismo permiso que
 * eliminar): restablece el acceso de los roles a la bodega (ROL_BODE). La
 * respuesta es la bodega activa: actualiza el detalle sin otro GET.
 */
export function useActivarBodega() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/bodegas/${id}/activar`, {
        metodo: "PUT",
        esquema: esquemaBodegaDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheBodega(queryClient, respuesta),
  })
}

/**
 * Borrado lógico sin restricción: el back-end deja la bodega con
 * `estado = false` y les quita a los roles el acceso a ella (ROL_BODE).
 */
export function useEliminarBodega() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/bodegas/${id}`, { metodo: "DELETE", esquema: z.null() }),
    // El detalle se marca inactivo en caché en lugar de volver a pedirlo.
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<BodegaDTO>>(
        clavesBodegas.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      void queryClient.invalidateQueries({
        queryKey: clavesBodegas.todos,
        predicate: ({ queryKey }) =>
          !(queryKey[1] === "detalle" && queryKey[2] === id),
      })
    },
  })
}
