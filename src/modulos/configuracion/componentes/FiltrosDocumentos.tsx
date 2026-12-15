import { SearchIcon, XIcon } from "lucide-react"
import { useState } from "react"

import type { ComboDTO } from "@/compartido/api/esquemas"
import {
  CampoFiltroSeleccion,
  CampoFiltroTexto,
  OPCION_FILTRO_TODO,
} from "@/compartido/componentes/CampoFiltro"
import { OPCIONES_FILTRO_ESTADO } from "@/compartido/componentes/EtiquetaEstado"
import { PanelFiltros } from "@/compartido/componentes/PanelFiltros"
import { Button } from "@/compartido/componentes/ui/button"
import type { FiltroDocumento } from "@/modulos/configuracion/esquemas/documento"

type Filtros = Partial<Record<FiltroDocumento, string>>

// En xl los campos se reparten la línea y los botones van al final.
const CLASE_CAMPO = "xl:min-w-0 xl:flex-1"

/**
 * Filtros del listado de documentos. Se aplican al enviar el formulario; el
 * componente se monta de nuevo cuando cambian los filtros de la URL.
 */
export function FiltrosDocumentos({
  filtros,
  modulos,
  onAplicar,
}: {
  filtros: Filtros
  /** Módulos activos de GET /documentos/catalogos (valor = moduloId). */
  modulos: ComboDTO[]
  onAplicar: (filtros: Filtros) => void
}) {
  const [valores, setValores] = useState<Filtros>(filtros)
  const cambiar = (nombre: FiltroDocumento, valor: string) =>
    setValores((previos) => ({ ...previos, [nombre]: valor }))
  const opcionesModulo = [
    OPCION_FILTRO_TODO,
    ...modulos.map(({ valor, etiqueta }) => ({
      value: String(valor),
      label: etiqueta,
    })),
  ]

  return (
    <PanelFiltros
      etiqueta="Filtros de documentos"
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
          etiqueta="Módulo"
          opciones={opcionesModulo}
          valor={valores.moduloId ?? ""}
          onCambio={(valor) => cambiar("moduloId", valor)}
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
