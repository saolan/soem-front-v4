import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import {
  etiquetaAccion,
  type PermisoDTO,
} from "@/modulos/seguridad/esquemas/permiso"

/** Presentación de un permiso en el listado móvil. */
export function TarjetaPermiso({
  permiso,
  acciones,
}: {
  permiso: PermisoDTO
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{permiso.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Recurso</dt>
          <dd className="break-all">{permiso.recurso}</dd>
          <dt className="text-muted-foreground">Acción</dt>
          <dd>{etiquetaAccion(permiso.accion)}</dd>
        </dl>
      </CardContent>
    </Card>
  )
}
