import type { Permission } from "../../generated/prisma/client";
import { ConsultationConfig } from "../common/consultation/consultation.types";

/**
 * Hypothèse (élément absent des fichiers fournis) : le modèle
 * `Permission` n'existe pas encore dans schema.prisma (les fichiers
 * du module `permissions/` fournis étaient vides). La forme proposée
 * ci-dessous (`libelle`, `description`) reprend celle déjà établie
 * pour ce projet dans les échanges précédents sur le modèle de
 * données. À ajuster si le schema.prisma réel diffère.
 */
export const permissionConsultationConfig: ConsultationConfig<Permission> = {
    searchableFields: ["libelle", "descriptionPerm"],
    sortableFields: ["libelle"],
    filterableFields: [],
    groupableFields: [],
    defaultSortBy: "libelle",
};
