import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { z } from "zod"

import { clienteHttp, type RespuestaHttp } from "@/compartido/api/clienteHttp"
import { esquemaComboDTO } from "@/compartido/api/esquemas"
import type { OrdenListado } from "@/compartido/hooks/useParametrosListado"
import {
  aCuerpoFormaPago,
  esquemaFormPagoDTO,
  type CampoOrdenFormaPago,
  type FiltroFormaPago,
  type FormPagoDTO,
  type FormPagoValidado,
} from "@/modulos/configuracion/esquemas/formaPago"

export interface ParametrosFormasPago {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenFormaPago>
  filtros: Partial<Record<FiltroFormaPago, string>>
}

export const clavesFormasPago = {
  todos: ["formas-pago"] as const,
  lista: (parametros: ParametrosFormasPago) =>
    ["formas-pago", "lista", parametros] as const,
  detalle: (id: number) => ["formas-pago", "detalle", id] as const,
  comboSri: ["formas-pago", "combo-sri"] as const,
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso (listados, combo) se invalida sin esperar, para liberar
 * el formulario en cuanto responde el guardado. El combo del SRI no depende
 * de las formas de pago: se conserva.
 */
function actualizarCacheFormaPago(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<FormPagoDTO>
) {
  const { formPagoId } = respuesta.datos
  queryClient.setQueryData(clavesFormasPago.detalle(formPagoId), respuesta)
  invalidarSalvo(queryClient, formPagoId)
}

function invalidarSalvo(queryClient: QueryClient, formPagoId: number) {
  void queryClient.invalidateQueries({
    queryKey: clavesFormasPago.todos,
    predicate: ({ queryKey }) =>
      queryKey[1] !== "combo-sri" &&
      !(queryKey[1] === "detalle" && queryKey[2] === formPagoId),
  })
}

export function buscarFormasPago({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosFormasPago) {
  return clienteHttp("/formas-pago", {
    esquema: z.array(esquemaFormPagoDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useFormasPago(parametros: ParametrosFormasPago) {
  return useQuery({
    queryKey: clavesFormasPago.lista(parametros),
    queryFn: () => buscarFormasPago(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useFormaPago(id: number | null) {
  return useQuery({
    queryKey: clavesFormasPago.detalle(id ?? 0),
    queryFn: () =>
      clienteHttp(`/formas-pago/${id}`, { esquema: esquemaFormPagoDTO }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

/**
 * Formas de pago del SRI activas (DIMM de la Tabla13) para el campo `dimmId`
 * (GET /formas-pago/combo-sri).
 */
export function useComboFormasPagoSri() {
  return useQuery({
    queryKey: clavesFormasPago.comboSri,
    queryFn: () =>
      clienteHttp("/formas-pago/combo-sri", {
        esquema: z.array(esquemaComboDTO),
      }),
    select: (respuesta) => respuesta.datos,
  })
}

export function useCrearFormaPago() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: FormPagoValidado) =>
      clienteHttp("/formas-pago", {
        metodo: "POST",
        cuerpo: aCuerpoFormaPago(valores),
        esquema: esquemaFormPagoDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheFormaPago(queryClient, respuesta),
  })
}

/** El PUT ignora `estado`: se cambia con DELETE o PUT /activar. */
export function useModificarFormaPago(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: FormPagoValidado) =>
      clienteHttp(`/formas-pago/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoFormaPago(valores),
        esquema: esquemaFormPagoDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheFormaPago(queryClient, respuesta),
  })
}

/**
 * Revierte el borrado lógico (PUT /formas-pago/{id}/activar, mismo permiso
 * que eliminar): restablece el acceso de los roles (ROL_FORM_PAGO). La
 * respuesta es la forma de pago activa: actualiza el detalle sin otro GET.
 */
export function useActivarFormaPago() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/formas-pago/${id}/activar`, {
        metodo: "PUT",
        esquema: esquemaFormPagoDTO,
      }),
    onSuccess: (respuesta) => actualizarCacheFormaPago(queryClient, respuesta),
  })
}

/**
 * Borrado lógico sin restricción: el back-end deja la forma de pago con
 * `estado = false` y les quita a los roles el acceso a ella (ROL_FORM_PAGO).
 */
export function useEliminarFormaPago() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/formas-pago/${id}`, {
        metodo: "DELETE",
        esquema: z.null(),
      }),
    // El detalle se marca inactivo en caché en lugar de volver a pedirlo.
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<FormPagoDTO>>(
        clavesFormasPago.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      invalidarSalvo(queryClient, id)
    },
  })
}
