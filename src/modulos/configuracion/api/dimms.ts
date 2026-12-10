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
  aCuerpoDimm,
  esquemaDimmDTO,
  esquemaTablaDimmDTO,
  type CampoOrdenDimm,
  type DimmDTO,
  type DimmValidado,
  type FiltroDimm,
} from "@/modulos/configuracion/esquemas/dimm"

export interface ParametrosDimms {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenDimm>
  filtros: Partial<Record<FiltroDimm, string>>
}

export const clavesDimms = {
  todos: ["dimms"] as const,
  lista: (parametros: ParametrosDimms) =>
    ["dimms", "lista", parametros] as const,
  detalle: (id: number) => ["dimms", "detalle", id] as const,
  tablas: ["dimms", "tablas"] as const,
  combo: (tablaRefe: string) => ["dimms", "combo", tablaRefe] as const,
}

/** Invalida todo el recurso (listados, tablas, combos) salvo un detalle. */
function invalidarSalvo(queryClient: QueryClient, dimmId: number) {
  void queryClient.invalidateQueries({
    queryKey: clavesDimms.todos,
    predicate: ({ queryKey }) =>
      !(queryKey[1] === "detalle" && queryKey[2] === dimmId),
  })
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso se invalida sin esperar, para liberar el formulario en
 * cuanto responde el guardado.
 */
function actualizarCacheDimm(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<DimmDTO>
) {
  const { dimmId } = respuesta.datos
  queryClient.setQueryData(clavesDimms.detalle(dimmId), respuesta)
  invalidarSalvo(queryClient, dimmId)
}

export function buscarDimms({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosDimms) {
  return clienteHttp("/dimms", {
    esquema: z.array(esquemaDimmDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useDimms(parametros: ParametrosDimms) {
  return useQuery({
    queryKey: clavesDimms.lista(parametros),
    queryFn: () => buscarDimms(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useDimm(id: number | null) {
  return useQuery({
    queryKey: clavesDimms.detalle(id ?? 0),
    queryFn: () => clienteHttp(`/dimms/${id}`, { esquema: esquemaDimmDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

/** Tablas de referencia distintas (GET /dimms/tablas). */
export function useTablasDimm() {
  return useQuery({
    queryKey: clavesDimms.tablas,
    queryFn: () =>
      clienteHttp("/dimms/tablas", { esquema: z.array(esquemaTablaDimmDTO) }),
    select: (respuesta) => respuesta.datos,
  })
}

/**
 * Registros activos de una tabla (GET /dimms/combo?tablaRefe=...). Sin tabla
 * no se consulta: el back-end la exige.
 */
export function useComboDimm(tablaRefe: string) {
  return useQuery({
    queryKey: clavesDimms.combo(tablaRefe),
    queryFn: () =>
      clienteHttp("/dimms/combo", {
        esquema: z.array(esquemaComboDTO),
        parametros: { tablaRefe },
      }),
    select: (respuesta) => respuesta.datos,
    enabled: tablaRefe !== "",
  })
}

export function useCrearDimm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: DimmValidado) =>
      clienteHttp("/dimms", {
        metodo: "POST",
        cuerpo: aCuerpoDimm(valores),
        esquema: esquemaDimmDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheDimm(queryClient, respuesta),
  })
}

/** El PUT ignora `dimmId`, `tablaRefe` y `estado`. */
export function useModificarDimm(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: DimmValidado) =>
      clienteHttp(`/dimms/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoDimm(valores),
        esquema: esquemaDimmDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheDimm(queryClient, respuesta),
  })
}

/**
 * Revierte el borrado lógico (PUT /dimms/{id}/activar, mismo permiso que
 * eliminar). Responde 409 si otro registro activo de la tabla ya usa el
 * código.
 */
export function useActivarDimm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/dimms/${id}/activar`, {
        metodo: "PUT",
        esquema: esquemaDimmDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheDimm(queryClient, respuesta),
  })
}

/**
 * Borrado lógico sin restricción: el registro deja de ofrecerse en los
 * combos, sin efectos sobre las tablas que lo referencian.
 */
export function useEliminarDimm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/dimms/${id}`, { metodo: "DELETE", esquema: z.null() }),
    // El detalle se marca inactivo en caché en lugar de volver a pedirlo.
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<DimmDTO>>(
        clavesDimms.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      invalidarSalvo(queryClient, id)
    },
  })
}
