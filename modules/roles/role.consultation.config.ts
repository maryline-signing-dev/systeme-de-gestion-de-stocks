import type { Role } from "../../generated/prisma/client";
import { ConsultationConfig } from "../common/consultation/consultation.types";

/**
 * Hypothèse (élément absent des fichiers fournis) : le modèle `Role`
 * n'existe pas encore dans le projet fourni (aucun dossier `roles/`
 * n'était présent). La forme proposée ci-dessous (`nom`, `description`)
 * reprend celle déjà établie pour ce projet dans les échanges
 * précédents sur le modèle de données. À ajuster si le schema.prisma
 * réel diffère.
 */
export const roleConsultationConfig: ConsultationConfig<Role> = {
    searchableFields: ["nomRole", "descriptionRole"],
    sortableFields: ["nomRole"],
    filterableFields: [],
    groupableFields: [],
    defaultSortBy: "nomRole",
};
