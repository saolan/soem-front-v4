import type { MenuNodoDTO } from "@/modulos/seguridad/esquemas/menu"

/** Niveles del menú lateral: menú, submenú y página (MenuServicio). */
export const PROFUNDIDAD_MAXIMA_MENU = 3

const SEPARADOR = " › "

/** Grupo del árbol que puede contener submenús. */
export interface GrupoMenu {
  menuId: number
  /** Camino desde la raíz (ej. "Seguridad › Mantenimientos"). */
  etiqueta: string
  estado: boolean
  /** Nivel del grupo: 1 en la raíz. */
  profundidad: number
}

/** Grupos (`detall: false`) del árbol en orden de recorrido. */
export function gruposDelArbol(
  nodos: MenuNodoDTO[],
  camino: string[] = [],
  profundidad = 1
): GrupoMenu[] {
  return nodos.flatMap((nodo) => {
    if (nodo.detall) {
      return []
    }
    const propio = [...camino, nodo.descri]
    return [
      {
        menuId: nodo.menuId,
        etiqueta: propio.join(SEPARADOR),
        estado: nodo.estado,
        profundidad,
      },
      ...gruposDelArbol(nodo.hijos, propio, profundidad + 1),
    ]
  })
}

/** Nodo con `menuId` en el árbol, o `null`. */
export function buscarNodoMenu(
  nodos: MenuNodoDTO[],
  menuId: number
): MenuNodoDTO | null {
  for (const nodo of nodos) {
    if (nodo.menuId === menuId) {
      return nodo
    }
    const encontrado = buscarNodoMenu(nodo.hijos, menuId)
    if (encontrado) {
      return encontrado
    }
  }
  return null
}

/** Niveles del subárbol, incluido el propio nodo. */
export function alturaNodoMenu(nodo: MenuNodoDTO): number {
  return 1 + Math.max(0, ...nodo.hijos.map(alturaNodoMenu))
}

function idsDelSubarbol(nodo: MenuNodoDTO): number[] {
  return [nodo.menuId, ...nodo.hijos.flatMap(idsDelSubarbol)]
}

/**
 * Grupos donde puede ubicarse `menuId` (`null` en el alta): no se ofrece el
 * propio menú ni sus submenús (ciclo), ni un grupo donde el subárbol pasaría
 * de {@link PROFUNDIDAD_MAXIMA_MENU} niveles. Replica
 * MenuServicio#validarJerarquia; la validación definitiva es del back-end.
 */
export function superioresPermitidos(
  nodos: MenuNodoDTO[],
  menuId: number | null
): GrupoMenu[] {
  const nodo = menuId === null ? null : buscarNodoMenu(nodos, menuId)
  const altura = nodo ? alturaNodoMenu(nodo) : 1
  const excluidos = new Set(nodo ? idsDelSubarbol(nodo) : [])
  return gruposDelArbol(nodos).filter(
    (grupo) =>
      !excluidos.has(grupo.menuId) &&
      grupo.profundidad + altura <= PROFUNDIDAD_MAXIMA_MENU
  )
}

/** Etiqueta de un grupo en combos: su camino y, si está inactivo, el aviso. */
export function etiquetaGrupoMenu(grupo: GrupoMenu): string {
  return grupo.estado ? grupo.etiqueta : `${grupo.etiqueta} (inactivo)`
}
