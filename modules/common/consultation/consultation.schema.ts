import { z } from "zod";

export function normalizeConsultationQuery(query: unknown): unknown {
    if (query === null || typeof query !== "object" || Array.isArray(query)) return query;

    const source = query as Record<string, unknown>;
    const filters = source.filters !== null && typeof source.filters === "object" && !Array.isArray(source.filters)
        ? { ...(source.filters as Record<string, unknown>) }
        : {};
    let hasFilters = Object.keys(filters).length > 0;

    for (const [key, value] of Object.entries(source)) {
        const match = /^filters\[([^\]]+)\]$/.exec(key);
        if (!match) continue;
        filters[match[1]] = value;
        hasFilters = true;
    }

    return hasFilters ? { ...source, filters } : source;
}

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
        .default(20),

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
