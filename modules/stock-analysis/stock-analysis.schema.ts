import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Utilisez une date au format AAAA-MM-JJ.").refine(value => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Date invalide.");

export const availabilityQuerySchema = z.object({ at: z.coerce.date().optional() });
export const rotationQuerySchema = z.union([
  z.object({ mode: z.literal("automatic").optional() }).transform(() => ({ mode: "automatic" as const })),
  z.object({ mode: z.literal("custom"), from: isoDate, to: isoDate })
    .refine(value => value.from < value.to, "La date de début doit précéder la date de fin.")
    .refine(value => value.to <= new Date().toISOString().slice(0, 10), "La période personnalisée doit se terminer au plus tard aujourd'hui."),
]);
export const ruptureQuerySchema = rotationQuerySchema;

export type RotationQuery = z.infer<typeof rotationQuerySchema>;
