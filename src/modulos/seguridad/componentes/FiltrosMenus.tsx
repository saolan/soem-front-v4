import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import {
  CampoFiltroSeleccion,
  CampoFiltroTexto,
  OPCION_FILTRO_TODO,
} from "@/compartido/componentes/CampoFiltro"
import { OPCIONES_FILTRO_ESTADO } from "@/compartido/componentes/EtiquetaEstado"
import { PanelFiltros } from "@/compartido/componentes/PanelFiltros"
import { Button } from "@/compartido/componentes/ui/button"
import type { FiltroMenu } from "@/modulos/seguridad/esquemas/menu"
import {
  etiquetaGrupoMenu,
  type GrupoMenu,
} from "@/modulos/seguridad/utilidades/jerarquiaMenu"

type Filtros = Partial<Record<FiltroMenu, string>>

// En xl los campos se reparten la línea y los botones van al final.
const CLASE_CAMPO = "xl:min-w-0 xl:flex-1"

/**
 * Filtros del listado de menús. Se aplican al enviar el formulario; el
 * componente se monta de nuevo cuando cambian los filtros de la URL.
 */
export function FiltrosMenus({
  filtros,
  grupos,
  onAplicar,
}: {
  filtros: Filtros
  /** Grupos del árbol para filtrar por menú superior. */
  grupos: GrupoMenu[]
  onAplicar: (filtros: Filtros) => void
}) {
  const [valores, setValores] = useState<Filtros>(filtros)
  const cambiar = (nombre: FiltroMenu, valor: string) =>
    setValores((previos) => ({ ...previos, [nombre]: valor }))

  const opcionesSuperior = [
    OPCION_FILTRO_TODO,
    ...grupos.map((grupo) => ({
      value: String(grupo.menuId),
      label: etiquetaGrupoMenu(grupo),
    })),
  ]

  return (
    <PanelFiltros
      etiqueta="Filtros de menús"
      activos={Object.values(filtros).filter(Boolean).length}
    >
      <form
        className="grid gap-4 pt-2 sm:grid-cols-2 xl:flex xl:items-end"
        onSubmit={(evento) => {
          evento.preventDefault()
          onAplicar(valores)
        }}
      >
        <CampoFiltroTexto
          etiqueta="Descripción"
          className={CLASE_CAMPO}
          valor={valores.descri ?? ""}
          onCambio={(valor) => cambiar("descri", valor)}
        />
        <CampoFiltroSeleccion
          className={CLASE_CAMPO}
          etiqueta="Menú superior"
          opciones={opcionesSuperior}
          valor={valores.menuSupeId ?? ""}
          onCambio={(valor) => cambiar("menuSupeId", valor)}
        />
        <CampoFiltroSeleccion
          className={CLASE_CAMPO}
          etiqueta="Estado"
          opciones={OPCIONES_FILTRO_ESTADO}
          valor={valores.estado ?? ""}
          onCambio={(valor) => cambiar("estado", valor)}
        />
        <div className="flex gap-2 sm:col-span-2 xl:shrink-0">
          {/* Mismo ancho que el botón Nuevo (w-24) */}
          <Button type="submit" className="w-24">
            <SearchIcon aria-hidden="true" />
            Buscar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-24"
            onClick={() => onAplicar({})}
          >
            <XIcon aria-hidden="true" />
            Limpiar
          </Button>
        </div>
      </form>
    </PanelFiltros>
  )
}
