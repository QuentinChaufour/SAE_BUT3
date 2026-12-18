import UserRole from '~~/shared/types/role'
import type { H3Event } from 'h3'
import type { UserSessionRequired } from '#auth-utils'
import { checkDepartmentAccess } from '~~/server/utils/department-access'

/**
 * Demande à l'utilisateur de s'authentifier et vérifie si son rôle est autorisé.
 * @param event L'événement de la requête.
 * @param allowedRoles Les rôles autorisés pour accéder à la ressource. Si non fourni, tous les rôles sont autorisés.
 * @returns Une promesse avec la session de l'utilisateur si l'authentification est réussie et que le rôle est autorisé.
 */
export async function checkAuth(event: H3Event, allowedRoles?: UserRole[]): Promise<UserSessionRequired> {
  const session = await requireUserSession(event)
  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    throw createError({
      statusCode: 403,
      message: 'Forbidden'
    })
  }

  return session
}

/**
 * Vérifie si l'utilisateur est authentifié et si son rôle est autorisé. Si l'utilisateur est un étudiant, il ne peut accéder qu'à ses propres données.
 * @param event L'événement de la requête.
 * @param numEtu Le numéro étudiant de l'étudiant dont les données sont demandées.
 * @param allowedRoles Les rôles autorisés pour accéder à la ressource. Si non fourni, tous les rôles sont autorisés.
 * @returns Une promesse avec la session de l'utilisateur si l'authentification est réussie et que le rôle est autorisé.
 */
export async function checkAuthWithOnlySelfStudentData(event: H3Event, numEtu: string, allowedRoles?: UserRole[]): Promise<UserSessionRequired> {
  const session = await checkAuth(event, allowedRoles)
  if (session.user.role === UserRole.Student && session.user.numId !== numEtu) {
    throw createError({
      statusCode: 403,
      message: 'Forbidden'
    })
  }

  return session
}

/**
 * Vérifie si l'utilisateur est authentifié, si son rôle est autorisé et s'il a accès au département spécifié.
 * @param event L'événement de la requête.
 * @param idDepartement L'identifiant du département pour lequel l'accès est vérifié.
 * @param allowedRoles Les rôles autorisés pour accéder à la ressource. Si non fourni, tous les rôles sont autorisés.
 * @returns Une promesse avec la session de l'utilisateur si l'authentification est réussie, que le rôle est autorisé et que l'accès au département est accordé.
 */
export async function checkAuthWithDepartmentsCheck(event: H3Event, idDepartement: number, allowedRoles?: UserRole[]): Promise<UserSessionRequired> {
  const session = await checkAuth(event, allowedRoles)
  await checkDepartmentAccess(session, idDepartement)
  return session
}

/**
 * Vérifie si l'utilisateur est authentifié et si son rôle est autorisé. Assure à l'utilisateur de ne pouvoir accéder qu'à ses propres données.
 * @param event L'événement de la requête.
 * @param numTarget Le numéro d'identification de la personne dont les données sont demandées.
 * @param allowedRoles Les rôles autorisés pour accéder à la ressource. Si non fourni, tous les rôles sont autorisés.
 * @returns Une promesse avec la session de l'utilisateur si l'authentification est réussie et que le rôle est autorisé.
 */
export async function checkAuthWithOnlySelfData(event: H3Event, numTarget: string, allowedRoles?: UserRole[]): Promise<UserSessionRequired> {
  const session = await checkAuth(event, allowedRoles)
  if (session.user.numId !== numTarget) {
    throw createError({
      statusCode: 403,
      message: 'Forbidden'
    })
  }

  return session
}
