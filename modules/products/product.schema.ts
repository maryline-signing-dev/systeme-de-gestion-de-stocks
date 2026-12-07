import { z } from "zod";
import { consultationSchema } from "../common/consultation/consultation.schema";

const nonEmpty = z.string().trim().min(1);
const nonNegative = z.coerce.number().finite().min(0).max(999999999.999);
export const createProductSchema = z.object({
  designation: nonEmpty.max(180), description: z.string().trim().max(5000).optional(),
  unit: nonEmpty.max(40), referenceQuantity: nonNegative,
  referenceDate: z.coerce.date(), price: z.coerce.number().finite().min(0).max(999999999999.99).optional(),
  allowIncoming: z.boolean().optional(), allowOutgoing: z.boolean().optional(), confirmSimilarDesignation: z.boolean().optional(),
});
export const updateProductSchema = createProductSchema.omit({ confirmSimilarDesignation: true }).partial().extend({ confirmSimilarDesignation: z.boolean().optional() }).refine(v => Object.keys(v).some(key => key !== "confirmSimilarDesignation"), "Au moins un champ à modifier est requis.");
export const productListSchema = consultationSchema.extend({
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
}).transform(({ status, ...query }) => {
  const filters = { ...query.filters, ...(status ? { status } : {}) };
  return { ...query, filters: Object.keys(filters).length ? filters : undefined };
});
export const changeProductStatusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });
