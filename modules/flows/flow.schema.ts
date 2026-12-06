import { z } from "zod";
export const flowTypeSchema = z.enum(["INCOMING", "OUTGOING"]);
export const flowStatusSchema = z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
export const createFlowSchema = z.object({
  productId: z.string().uuid(), type: flowTypeSchema, quantity: z.coerce.number().finite().positive().max(999999999.999),
  movementAt: z.coerce.date(), status: flowStatusSchema.default("PLANNED"),
}).refine(value => value.status !== "COMPLETED" || value.movementAt <= new Date(), {
  message: "Un flux ne peut être enregistré comme réalisé avec une date future.", path: ["movementAt"],
});
export const updateFlowSchema = z.object({
  quantity: z.coerce.number().finite().positive().max(999999999.999).optional(), movementAt: z.coerce.date().optional(),
}).refine(v => Object.keys(v).length > 0, "Au moins un champ est requis.");
export const transitionFlowSchema = z.object({ status: z.enum(["IN_PROGRESS", "COMPLETED", "CANCELLED"]) });
export const flowListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20),
  productId: z.string().uuid().optional(), type: flowTypeSchema.optional(), status: flowStatusSchema.optional(),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(), sortOrder: z.enum(["asc", "desc"]).default("asc"),
}).refine(v => !v.from || !v.to || v.from <= v.to, "La date de début doit précéder la date de fin.");
