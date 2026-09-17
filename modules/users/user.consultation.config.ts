import type { User } from "../../generated/prisma/client";
import { ConsultationConfig } from "../common/consultation/consultation.types";


export const userConsultationConfig: ConsultationConfig<User> = {
    searchableFields: ["userName", "email"],
    sortableFields: ["userName", "email", "idUser"],
    filterableFields: ["isActive"],
    groupableFields: ["isActive"],
    defaultSortBy: "userName",
}