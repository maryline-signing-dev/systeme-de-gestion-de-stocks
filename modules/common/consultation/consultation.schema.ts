import { z } from "zod";

export const consultationSchema = z.object({

    page: z.coerce
        .number()
        .int()
        .min(1)
        .default(1),

    limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .default(5),

    search: z
        .string()
        .trim()
        .optional(),

    sortBy: z
        .string()
        .trim()
        .optional(),

    sortOrder: z
        .enum(["asc", "desc"])
        .default("asc"),

    groupBy: z
        .string()
        .trim()
        .optional(),

    filters: z
        .record(z.string(), z.unknown())
        .optional()
});

export type ConsultationQuery =
    z.infer<typeof consultationSchema>;