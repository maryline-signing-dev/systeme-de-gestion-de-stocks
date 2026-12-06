import { z } from "zod";

const nonEmpty = z.string().trim().min(1);
const nonNegative = z.coerce.number().finite().min(0).max(999999999.999);
export const createProductSchema = z.object({
  designation: nonEmpty.max(180), description: z.string().trim().max(5000).optional(),
  unit: nonEmpty.max(40), referenceQuantity: nonNegative,
  referenceDate: z.coerce.date(), price: z.coerce.number().finite().min(0).max(999999999999.99).optional(),
  allowIncoming: z.boolean().optional(), allowOutgoing: z.boolean().optional(), confirmSimilarDesignation: z.boolean().optional(),
});
export const updateProductSchema = createProductSchema.omit({ confirmSimilarDesignation: true }).partial().extend({ confirmSimilarDesignation: z.boolean().optional() }).refine(v => Object.keys(v).some(key => key !== "confirmSimilarDesignation"), "Au moins un champ à modifier est requis.");
export const productListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(), status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
  sortBy: z.enum(["designation", "createdAt", "referenceDate", "status"]).default("designation"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});
export const changeProductStatusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });
