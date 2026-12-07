import type { Permission } from "../../generated/prisma/client";
import { ConsultationConfig } from "../common/consultation/consultation.types";

export const permissionConsultationConfig: ConsultationConfig = {
    searchableFields: ["libelle", "descriptionPerm"],
    sortableFields: ["libelle"],
    filterableFields: [],
    groupableFields: [],
    defaultSortBy: "libelle",
    stableSortBy: ["idPerm"],
};
