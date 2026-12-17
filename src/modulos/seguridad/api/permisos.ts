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
  aCuerpoPermiso,
  esquemaPermisoDTO,
  type CampoOrdenPermiso,
  type FiltroPermiso,
  type PermisoDTO,
  type PermisoValidado,
} from "@/modulos/seguridad/esquemas/permiso"

export interface ParametrosPermisos {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenPermiso>
  filtros: Partial<Record<FiltroPermiso, string>>
}

export const clavesPermisos = {
  todos: ["permisos"] as const,
  lista: (parametros: ParametrosPermisos) =>
    ["permisos", "lista", parametros] as const,
  detalle: (id: number) => ["permisos", "detalle", id] as const,
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso (listados, combo) se invalida sin esperar, para
 * liberar el formulario en cuanto responde el guardado.
 */
function actualizarCachePermiso(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<PermisoDTO>
) {
  const { permisoId } = respuesta.datos
  queryClient.setQueryData(clavesPermisos.detalle(permisoId), respuesta)
  void queryClient.invalidateQueries({
    queryKey: clavesPermisos.todos,
    predicate: ({ queryKey }) =>
      !(queryKey[1] === "detalle" && queryKey[2] === permisoId),
  })
}

export function buscarPermisos({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosPermisos) {
  return clienteHttp("/permisos", {
    esquema: z.array(esquemaPermisoDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function usePermisos(parametros: ParametrosPermisos) {
  return useQuery({
    queryKey: clavesPermisos.lista(parametros),
    queryFn: () => buscarPermisos(parametros),
    placeholderData: keepPreviousData,
  })
}

export function usePermiso(id: number | null) {
  return useQuery({
    queryKey: clavesPermisos.detalle(id ?? 0),
    queryFn: () =>
      clienteHttp(`/permisos/${id}`, { esquema: esquemaPermisoDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

export function useCrearPermiso() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: PermisoValidado) =>
      clienteHttp("/permisos", {
        metodo: "POST",
        cuerpo: aCuerpoPermiso(valores),
        esquema: esquemaPermisoDTO,
      }),
    onSuccess: (respuesta) => actualizarCachePermiso(queryClient, respuesta),
  })
}

export interface ModificacionPermiso {
  valores: PermisoValidado
  /** `valor` guardado (campo heredado): se reenvía sin cambios. */
  valor: string | null
}

/**
 * PUT de reemplazo con el registro completo. Solo cambia `descri`;
 * `recurso`, `accion` y `valor` se reenvían sin cambios. No hay DELETE.
 */
export function useModificarPermiso(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ valores, valor }: ModificacionPermiso) =>
      clienteHttp(`/permisos/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoPermiso(valores, valor),
        esquema: esquemaPermisoDTO,
      }),
    onSuccess: (respuesta) => actualizarCachePermiso(queryClient, respuesta),
  })
}
