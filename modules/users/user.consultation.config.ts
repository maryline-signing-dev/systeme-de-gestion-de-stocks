import type { ConsultationConfig } from "../common/consultation/consultation.types";


export const userConsultationConfig: ConsultationConfig = {
    searchableFields: ["userName", "email"],
    sortableFields: ["userName", "email", "idUser"],
    filterableFields: ["isActive", "roleId"],
    groupableFields: ["isActive"],
    defaultSortBy: "userName",
    stableSortBy: ["idUser"],
    filterExpressions: {
        roleId: value => typeof value === "string" && value.trim() !== ""
            ? { userRoles: { some: { roleId: value.trim() } } }
            : undefined,
    },
}
