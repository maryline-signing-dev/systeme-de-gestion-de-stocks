import prisma from "../../config/database";
import { consult } from "../common/consultation/consultation.service";
import { ConsultationParams } from "../common/consultation/consultation.types";
import { roleConsultationConfig } from "./role.consultation.config";

/**
 * Comme pour PermissionService, ce service couvre uniquement la
 * gestion de base d'un rôle (créer, consulter, modifier) et sa
 * consultation transversale. L'attribution d'un rôle à un utilisateur
 * et l'association de permissions à un rôle seront ajoutées à l'étape
 * suivante (voir point 4 de la documentation).
 */
class RoleService {

    /**
     * Créer un rôle
     */
    async createRole(data: {
        nomRole: string;
        descriptionRole?: string;
    }) {
        return await prisma.role.create({
            data,
        });
    }

    /**
     * Consulter un rôle par son identifiant
     */
    async getRoleById(idRole: string) {
        return await prisma.role.findUnique({
            where: { idRole },
        });
    }

    /**
     * Consulter la liste des rôles avec recherche, tri, filtrage,
     * groupage et pagination (consultation transversale).
     */
    async listRoles(params: ConsultationParams) {
        return await consult(prisma.role, params, roleConsultationConfig);
    }

    /**
     * Modifier un rôle
     */
    async updateRole(
        idRole: string,
        data: {
            nomRole?: string;
            descriptionRole?: string;
        }
    ) {
        return await prisma.role.update({
            where: { idRole },
            data,
        });
    }

    /**
     * Désactiver un rôle.
     * Si des utilisateurs actifs portent encore ce rôle, un avertissement
     * est renvoyé (sans bloquer l'opération).
     */
    async disableRole(idRole: string) {
        const activeUsersCount = await prisma.userRole.count({
            where: {
                roleId: idRole,
                user: {
                    isActive: true,
                },
            },
        });

        const role = await prisma.role.update({
            where: { idRole },
            data: {
                isActive: false,
            },
        });

        return {
            role,
            warning:
                activeUsersCount > 0
                    ? `${activeUsersCount} utilisateur(s) actif(s) portent encore ce rôle.`
                    : undefined,
        };
    }

    /**
     * Réactiver un rôle
     */
    async enableRole(idRole: string) {
        return await prisma.role.update({
            where: { idRole },
            data: {
                isActive: true,
            },
        });
    }
}

export default new RoleService();
