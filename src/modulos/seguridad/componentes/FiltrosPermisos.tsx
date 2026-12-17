import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import {
  CampoFiltroSeleccion,
  CampoFiltroTexto,
  OPCION_FILTRO_TODO,
} from "@/compartido/componentes/CampoFiltro"
import { PanelFiltros } from "@/compartido/componentes/PanelFiltros"
import { Button } from "@/compartido/componentes/ui/button"
import {
  OPCIONES_ACCION,
  type FiltroPermiso,
} from "@/modulos/seguridad/esquemas/permiso"

type Filtros = Partial<Record<FiltroPermiso, string>>

// En xl los campos se reparten la línea y los botones van al final.
const CLASE_CAMPO = "xl:min-w-0 xl:flex-1"

const OPCIONES_FILTRO_ACCION = [
  OPCION_FILTRO_TODO,
  ...OPCIONES_ACCION.map(({ valor, etiqueta }) => ({
    value: valor,
    label: etiqueta,
  })),
]

/**
 * Filtros del listado de permisos. Se aplican al enviar el formulario; el
 * componente se monta de nuevo cuando cambian los filtros de la URL.
 */
export function FiltrosPermisos({
  filtros,
  onAplicar,
}: {
  filtros: Filtros
  onAplicar: (filtros: Filtros) => void
}) {
  const [valores, setValores] = useState<Filtros>(filtros)
  const cambiar = (nombre: FiltroPermiso, valor: string) =>
    setValores((previos) => ({ ...previos, [nombre]: valor }))

  return (
    <PanelFiltros
      etiqueta="Filtros de permisos"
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
        <CampoFiltroTexto
          etiqueta="Recurso"
          className={CLASE_CAMPO}
          valor={valores.recurso ?? ""}
          onCambio={(valor) => cambiar("recurso", valor)}
        />
        <CampoFiltroSeleccion
          className={CLASE_CAMPO}
          etiqueta="Acción"
          opciones={OPCIONES_FILTRO_ACCION}
          valor={valores.accion ?? ""}
          onCambio={(valor) => cambiar("accion", valor)}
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
