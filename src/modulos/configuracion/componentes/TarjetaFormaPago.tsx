import { EtiquetaEstado } from "@/compartido/componentes/EtiquetaEstado"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card"
import type { FormPagoDTO } from "@/modulos/configuracion/esquemas/formaPago"

/** Presentación de una forma de pago en el listado móvil. */
export function TarjetaFormaPago({
  formaPago,
  acciones,
}: {
  formaPago: FormPagoDTO
  acciones: React.ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{formaPago.descri}</CardTitle>
        <CardAction>{acciones}</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Módulo</dt>
          <dd>{formaPago.modulo}</dd>
          <dt className="text-muted-foreground">Tipo</dt>
          <dd>{formaPago.tipo}</dd>
          <dt className="text-muted-foreground">Tipo 2</dt>
          <dd>{formaPago.tipo2}</dd>
          {formaPago.refere && (
            <>
              <dt className="text-muted-foreground">Referencia</dt>
              <dd>{formaPago.refere}</dd>
            </>
          )}
        </dl>
        <div className="flex gap-2">
          <EtiquetaEstado activo={formaPago.estado} />
        </div>
      </CardContent>
    </Card>
  )
}
