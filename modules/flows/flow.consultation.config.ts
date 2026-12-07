import type { ConsultationConfig } from "../common/consultation/consultation.types";

export const flowConsultationConfig: ConsultationConfig = {
  searchableFields: ["product.designation", "product.unit"],
  sortableFields: ["movementAt", "createdAt", "type", "status", "quantity"],
  filterableFields: ["productId", "type", "status", "movementAt"],
  groupableFields: ["productId", "type", "status"],
  defaultSortBy: "movementAt",
  stableSortBy: ["createdAt", "idFlow"],
};
