import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import { EtiquetaTipoMenu } from "@/modulos/seguridad/componentes/EtiquetaTipoMenu"
import type { MenuDTO } from "@/modulos/seguridad/esquemas/menu"

/** Presentación de un menú en el listado móvil. */
export function TarjetaMenu({
  menu,
  superior,
  acciones,
}: {
  menu: MenuDTO
  /** Camino del menú superior, ya resuelto. */
  superior: string
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{menu.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Menú superior</dt>
          <dd className="break-words">{superior}</dd>
          {menu.paginaRuta && (
            <>
              <dt className="text-muted-foreground">Ruta</dt>
              <dd className="break-all">{menu.paginaRuta}</dd>
            </>
          )}
        </dl>
        <div className="flex gap-2">
          <EtiquetaTipoMenu pagina={menu.detall} />
          <EtiquetaEstado activo={menu.estado} />
        </div>
      </CardContent>
    </Card>
  )
}
