import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { z } from "zod"

import { clienteHttp, type RespuestaHttp } from "@/compartido/api/clienteHttp"
import type { OrdenListado } from "@/compartido/hooks/useParametrosListado"
import {
  aCuerpoCertificadoEmisor,
  aFormularioCertificadoEmisor,
  esquemaCertEmisDTO,
  type CampoOrdenCertificadoEmisor,
  type CertEmisDTO,
  type CertificadoEmisorFormulario,
  type FiltroCertificadoEmisor,
} from "@/modulos/configuracion/esquemas/certificadoEmisor"

export interface ParametrosCertificadosEmisor {
  pagina: number
  tamanio: number
  orden: OrdenListado<CampoOrdenCertificadoEmisor>
  filtros: Partial<Record<FiltroCertificadoEmisor, string>>
}

// Comparte la raíz con el combo de la pantalla de sucursal
// (`useComboCertificadosEmisor` en api/sucursales.ts): toda mutación también
// lo invalida.
export const clavesCertificadosEmisor = {
  todos: ["certificados-emisor"] as const,
  lista: (parametros: ParametrosCertificadosEmisor) =>
    ["certificados-emisor", "lista", parametros] as const,
  detalle: (id: number) => ["certificados-emisor", "detalle", id] as const,
}

/**
 * Tras crear o modificar: el detalle se toma de la respuesta (evita un GET) y
 * el resto del recurso (listados, combo) se invalida sin esperar, para liberar
 * el formulario en cuanto responde el guardado.
 */
function actualizarCacheCertificadoEmisor(
  queryClient: QueryClient,
  respuesta: RespuestaHttp<CertEmisDTO>
) {
  const { certEmisId } = respuesta.datos
  queryClient.setQueryData(
    clavesCertificadosEmisor.detalle(certEmisId),
    respuesta
  )
  void queryClient.invalidateQueries({
    queryKey: clavesCertificadosEmisor.todos,
    predicate: ({ queryKey }) =>
      !(queryKey[1] === "detalle" && queryKey[2] === certEmisId),
  })
}

export function buscarCertificadosEmisor({
  pagina,
  tamanio,
  orden,
  filtros,
}: ParametrosCertificadosEmisor) {
  return clienteHttp("/certificados-emisor", {
    esquema: z.array(esquemaCertEmisDTO),
    parametros: { pagina, tamanio, ...orden, ...filtros },
  })
}

export function useCertificadosEmisor(
  parametros: ParametrosCertificadosEmisor
) {
  return useQuery({
    queryKey: clavesCertificadosEmisor.lista(parametros),
    queryFn: () => buscarCertificadosEmisor(parametros),
    placeholderData: keepPreviousData,
  })
}

export function useCertificadoEmisor(id: number | null) {
  return useQuery({
    queryKey: clavesCertificadosEmisor.detalle(id ?? 0),
    queryFn: () =>
      clienteHttp(`/certificados-emisor/${id}`, {
        esquema: esquemaCertEmisDTO,
      }),
    select: (respuesta) => respuesta.datos,
    enabled: id !== null,
  })
}

export function useCrearCertificadoEmisor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: CertificadoEmisorFormulario) =>
      clienteHttp("/certificados-emisor", {
        metodo: "POST",
        cuerpo: aCuerpoCertificadoEmisor(valores),
        esquema: esquemaCertEmisDTO,
      }),
    onSuccess: (respuesta) =>
      actualizarCacheCertificadoEmisor(queryClient, respuesta),
  })
}

/**
 * PUT de reemplazo con el registro completo, `estado` incluido: desactivar
 * por esta vía responde 409 (error en `estado`) si el emisor está asignado a
 * alguna sucursal (CertEmisServicio#modificar).
 */
export function useModificarCertificadoEmisor(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (valores: CertificadoEmisorFormulario) =>
      clienteHttp(`/certificados-emisor/${id}`, {
        metodo: "PUT",
        cuerpo: aCuerpoCertificadoEmisor(valores),
        esquema: esquemaCertEmisDTO,
      }),
    onSuccess: (respuesta) =>
      actualizarCacheCertificadoEmisor(queryClient, respuesta),
  })
}

/**
 * Revierte el borrado lógico desde el listado. No hay PUT /activar: es el PUT
 * del registro completo de la fila con `estado = true`, por lo que requiere
 * permiso para modificar.
 */
export function useActivarCertificadoEmisor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (certificado: CertEmisDTO) =>
      clienteHttp(`/certificados-emisor/${certificado.certEmisId}`, {
        metodo: "PUT",
        cuerpo: aCuerpoCertificadoEmisor({
          ...aFormularioCertificadoEmisor(certificado),
          estado: true,
        }),
        esquema: esquemaCertEmisDTO,
      }),
    onSuccess: (respuesta) =>
      actualizarCacheCertificadoEmisor(queryClient, respuesta),
  })
}

/**
 * Borrado lógico: el back-end deja el emisor con `estado = false`; responde
 * 409 si está asignado a alguna sucursal (CertEmisServicio#eliminar).
 */
export function useEliminarCertificadoEmisor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      clienteHttp(`/certificados-emisor/${id}`, {
        metodo: "DELETE",
        esquema: z.null(),
      }),
    // El detalle se marca inactivo en caché en lugar de volver a pedirlo.
    onSuccess: (_respuesta, id) => {
      queryClient.setQueryData<RespuestaHttp<CertEmisDTO>>(
        clavesCertificadosEmisor.detalle(id),
        (previa) =>
          previa && { ...previa, datos: { ...previa.datos, estado: false } }
      )
      void queryClient.invalidateQueries({
        queryKey: clavesCertificadosEmisor.todos,
        predicate: ({ queryKey }) =>
          !(queryKey[1] === "detalle" && queryKey[2] === id),
      })
    },
  })
}
