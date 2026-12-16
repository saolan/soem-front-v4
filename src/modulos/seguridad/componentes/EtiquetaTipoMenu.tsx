import { Badge } from "@/compartido/componentes/ui/badge"

/** Tipo de opción del menú según `detall`: página o grupo. */
export function EtiquetaTipoMenu({ pagina }: { pagina: boolean }) {
  return pagina ? (
    <Badge variant="secondary">Página</Badge>
  ) : (
    <Badge variant="outline">Grupo</Badge>
  )
}
