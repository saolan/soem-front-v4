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
import { claveMenuSesion } from "@/modulos/seguridad/api/menu"
import {
  aCuerpoMenu,
  aFormularioMenu,
  esquemaMenuDTO,
  esquemaMenuNodoDTO,
  type CampoOrdenMenu,
  type FiltroMenu,
  type MenuDTO,
  type MenuFormulario,
} from "@/modulos/seguridad/esquemas/menu"

export interface ParametrosMenus {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenMenu>
  filtros: Partial<Record<FiltroMenu, string>>
}

export const clavesMenus = {
  todos: ["menus"] as const,
  lista: (parametros: ParametrosMenus) =>
    ["menus", "lista", parametros] as const,
  detalle: (id: number) => ["menus", "detalle", id] as const,
  arbol: ["menus", "arbol"] as const,
}

/**
 * Invalida el recurso (listados, árbol, combo) salvo el detalle `menuId`, y
 * el menú lateral de la sesión: el cambio puede agregar, quitar o renombrar
 * opciones del propio usuario.
 */
function invalidarMenus(queryClient: QueryClient, menuId: number) {
  void queryClient.invalidateQueries({
    queryKey: clavesMenus.todos,
    predicate: ({ queryKey }) =>
      !(queryKey[1] === "detalle" && queryKey[2] === menuId),
  })
  void queryClient.invalidateQueries({ queryKey: claveMenuSesion })
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto se invalida sin esperar, para liberar el formulario en cuanto
 * responde el guardado.
 */
function actualizarCacheMenu(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<MenuDTO>
) {
  const { menuId } = respuesta.datos
  queryClient.setQueryData(clavesMenus.detalle(menuId), respuesta)
  invalidarMenus(queryClient, menuId)
}

export function buscarMenus({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosMenus) {
  return clienteHttp("/menus", {
    esquema: z.array(esquemaMenuDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useMenus(parametros: ParametrosMenus) {
  return useQuery({
    queryKey: clavesMenus.lista(parametros),
    queryFn: () => buscarMenus(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useMenu(id: number | null) {
  return useQuery({
    queryKey: clavesMenus.detalle(id ?? 0),
    queryFn: () => clienteHttp(`/menus/${id}`, { esquema: esquemaMenuDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

/**
 * Árbol completo, incluidos los inactivos (GET /menus/arbol): da las
 * opciones de "Menú superior", el camino de cada grupo en el listado y si un
 * menú tiene submenús.
 */
export function useArbolMenus() {
  return useQuery({
    queryKey: clavesMenus.arbol,
    queryFn: () =>
      clienteHttp("/menus/arbol", { esquema: z.array(esquemaMenuNodoDTO) }),
    select: (respuesta) => respuesta.datos,
  })
}

export function useCrearMenu() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: MenuFormulario) =>
      clienteHttp("/menus", {
        metodo: "POST",
        cuerpo: aCuerpoMenu(valores),
        esquema: esquemaMenuDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheMenu(queryClient, respuesta),
  })
}

/** PUT de reemplazo con el registro completo, `estado` incluido. */
export function useModificarMenu(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: MenuFormulario) =>
      clienteHttp(`/menus/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoMenu(valores),
        esquema: esquemaMenuDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheMenu(queryClient, respuesta),
  })
}

/**
 * Revierte el borrado lógico desde el listado. No hay PUT /activar: es el PUT
 * del registro completo de la fila con `estado = true`, por lo que requiere
 * permiso para modificar.
 */
export function useActivarMenu() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (menu: MenuDTO) =>
      clienteHttp(`/menus/${menu.menuId}`, {
        metodo: "PUT",
        cuerpo: aCuerpoMenu({ ...aFormularioMenu(menu), estado: true }),
        esquema: esquemaMenuDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheMenu(queryClient, respuesta),
  })
}

/**
 * Borrado lógico (MenuServicio#eliminar): los submenús no cambian, pero el
 * menú de la sesión oculta todo nodo con un ancestro inactivo.
 */
export function useEliminarMenu() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/menus/${id}`, { metodo: "DELETE", esquema: z.null() }),
    // El detalle se marca inactivo en caché en lugar de volver a pedirlo.
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<MenuDTO>>(
        clavesMenus.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      invalidarMenus(queryClient, id)
    },
  })
}
