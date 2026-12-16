/**
 * Texto de la confirmación al eliminar o desactivar un menú
 * (MenuServicio#eliminar). Lo comparten el listado y la edición.
 */
export function DescripcionEliminacionMenu({ descri }: { descri: string }) {
  return (
    <>
      El menú <strong>{descri}</strong> quedará en estado Inactivo y dejará de
      mostrarse a los usuarios; si es un grupo, también se ocultan sus submenús.
      ¿Desea continuar?
    </>
  )
}
