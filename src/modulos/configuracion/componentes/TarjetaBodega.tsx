import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import type { BodegaDTO } from "@/modulos/configuracion/esquemas/bodega"

/** Presentación de una bodega en el listado móvil. */
export function TarjetaBodega({
  bodega,
  acciones,
}: {
  bodega: BodegaDTO
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{bodega.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex gap-2 text-sm">
        <EtiquetaEstado activo={bodega.estado} />
      </CardContent>
    </Card>
  )
}
