import type { Role } from "../../generated/prisma/client";
import { ConsultationConfig } from "../common/consultation/consultation.types";

export const roleConsultationConfig: ConsultationConfig<Role> = {
    searchableFields: ["nomRole", "descriptionRole"],
    sortableFields: ["nomRole", "isActive"],
    filterableFields: ["isActive"],
    groupableFields: ["isActive"],
    defaultSortBy: "nomRole",
};