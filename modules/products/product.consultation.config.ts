import type { ConsultationConfig } from "../common/consultation/consultation.types";

export const productConsultationConfig: ConsultationConfig = {
  searchableFields: ["designation", "description", "unit"],
  sortableFields: ["designation", "createdAt", "referenceDate", "referenceQuantity", "status"],
  filterableFields: ["status", "allowIncoming", "allowOutgoing", "unit"],
  groupableFields: ["status", "allowIncoming", "allowOutgoing", "unit"],
  defaultSortBy: "designation",
  stableSortBy: ["idProduct"],
};
