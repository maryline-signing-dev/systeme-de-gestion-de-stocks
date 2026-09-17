import prisma from "../../config/database";
import { consult } from "../common/consultation/consultation.service";
import { ConsultationParams } from "../common/consultation/consultation.types";
import { permissionConsultationConfig } from "./permission.consultation.config";

/**
 * Ce service couvre uniquement la gestion de base d'une permission
 * (créer, consulter, modifier) et sa consultation transversale.
 *
 * Il ne contient volontairement AUCUNE logique d'habilitation
 * (association à un rôle, association directe à un utilisateur pour
 * l'approche ABAC) : cette logique métier sera ajoutée à l'étape
 * suivante du projet, une fois les relations elles-mêmes en place
 * (voir schema.prisma proposé et le point 4 de la documentation).
 */
class PermissionService {

    /**
     * Créer une permission
     */
    async createPermission(data: {
        libelle: string;
        descriptionPerm?: string;
    }) {
        return await prisma.permission.create({
            data,
        });
    }

    /**
     * Consulter une permission par son identifiant
     */
    async getPermissionById(idPerm: string) {
        return await prisma.permission.findUnique({
            where: { idPerm },
        });
    }

    /**
     * Consulter la liste des permissions avec recherche, tri,
     * filtrage, groupage et pagination (consultation transversale).
     */
    async listPermissions(params: ConsultationParams) {
        return await consult(prisma.permission, params, permissionConsultationConfig);
    }

    /**
     * Modifier une permission
     */
    async updatePermission(
        idPerm: string,
        data: {
            libelle?: string;
            descriptionPerm?: string;
        }
    ) {
        return await prisma.permission.update({
            where: { idPerm },
            data,
        });
    }
}

export default new PermissionService();
