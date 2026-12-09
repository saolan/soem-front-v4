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
  aCuerpoParametro,
  esquemaParametroDTO,
  type CampoOrdenParametro,
  type FiltroParametro,
  type ParametroDTO,
  type ParametroFormulario,
} from "@/modulos/configuracion/esquemas/parametro"

export interface ParametrosParametros {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenParametro>
  filtros: Partial<Record<FiltroParametro, string>>
}

export const clavesParametros = {
  todos: ["parametros"] as const,
  lista: (parametros: ParametrosParametros) =>
    ["parametros", "lista", parametros] as const,
  detalle: (id: number) => ["parametros", "detalle", id] as const,
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso (listados, combo) se invalida sin esperar, para liberar
 * el formulario en cuanto responde el guardado.
 */
function actualizarCacheParametro(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<ParametroDTO>
) {
  const { parametroId } = respuesta.datos
  queryClient.setQueryData(clavesParametros.detalle(parametroId), respuesta)
  void queryClient.invalidateQueries({
    queryKey: clavesParametros.todos,
    predicate: ({ queryKey }) =>
      !(queryKey[1] === "detalle" && queryKey[2] === parametroId),
  })
}

export function buscarParametros({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosParametros) {
  return clienteHttp("/parametros", {
    esquema: z.array(esquemaParametroDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useParametros(parametros: ParametrosParametros) {
  return useQuery({
    queryKey: clavesParametros.lista(parametros),
    queryFn: () => buscarParametros(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useParametro(id: number | null) {
  return useQuery({
    queryKey: clavesParametros.detalle(id ?? 0),
    queryFn: () =>
      clienteHttp(`/parametros/${id}`, { esquema: esquemaParametroDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

export function useCrearParametro() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: ParametroFormulario) =>
      clienteHttp("/parametros", {
        metodo: "POST",
        cuerpo: aCuerpoParametro(valores),
        esquema: esquemaParametroDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheParametro(queryClient, respuesta),
  })
}

/** El PUT ignora `estado`: se cambia con DELETE o PUT /activar. */
export function useModificarParametro(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: ParametroFormulario) =>
      clienteHttp(`/parametros/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoParametro(valores),
        esquema: esquemaParametroDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheParametro(queryClient, respuesta),
  })
}

/**
 * Revierte el borrado lógico (PUT /parametros/{id}/activar, mismo permiso que
 * eliminar). La respuesta es el parámetro activo: actualiza el detalle sin
 * otro GET.
 */
export function useActivarParametro() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/parametros/${id}/activar`, {
        metodo: "PUT",
        esquema: esquemaParametroDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheParametro(queryClient, respuesta),
  })
}

/**
 * Borrado lógico sin restricción: el back-end deja el parámetro con
 * `estado = false` y deja de ofrecerlo en el combo; no toca las asignaciones
 * por persona ni por sucursal (PERS_PARA, SUCU_PARA).
 */
export function useEliminarParametro() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/parametros/${id}`, { metodo: "DELETE", esquema: z.null() }),
    // El detalle se marca inactivo en caché en lugar de volver a pedirlo.
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<ParametroDTO>>(
        clavesParametros.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      void queryClient.invalidateQueries({
        queryKey: clavesParametros.todos,
        predicate: ({ queryKey }) =>
          !(queryKey[1] === "detalle" && queryKey[2] === id),
      })
    },
  })
}
