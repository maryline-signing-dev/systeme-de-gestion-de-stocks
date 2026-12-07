import type { ConsultationConfig, ConsultationParams, GroupedResult } from "./consultation.types";

/*
Calcule les paramètres nécessaires à la pagination Prisma.
 */
export function calculatePagination(
    page: number,
    limit: number
): {
    skip: number;
    take: number;
} {
    return {
        skip: (page - 1) * limit,
        take: limit
    };
}

/*
Calcule le nombre total de pages.
 */
export function calculateTotalPages(
    total: number,
    limit: number
): number {
    return Math.ceil(total / limit);
}

/*
Nettoie une valeur de recherche.
 */
export function normalizeSearch(
    search?: string
): string | undefined {

    if (!search) {
        return undefined;
    }

    const normalized = search.trim();

    return normalized === ""
        ? undefined
        : normalized;
}

/*
Conversion des valeurs de filtres reçues en string vers leur équivalent booléen réel
*/
export function coerceFilterValue(value: unknown): unknown {
    if (typeof value !== "string") return value;
    if (value === "true") return true;
    if (value === "false") return false;
    return value;
}






/*
Construit la clause `where` Prisma à partir de la recherche textuelle et des filtres, en ne retenant que les champs
explicitement autorisés par la configuration de l'entité.
 */
function atPath(path: string, value: unknown): Record<string, unknown> {
    let nested = value;
    for (const key of path.split(".").reverse()) nested = { [key]: nested };
    return nested as Record<string, unknown>;
}

export function buildWhereClause(
    params: ConsultationParams,
    config: ConsultationConfig
): Record<string, unknown> {
    const clauses: Record<string, unknown>[] = [];
    const search = normalizeSearch(params.search);
    if (search && config.searchableFields.length > 0) {
        clauses.push({
            OR: config.searchableFields.map(field => atPath(field, { contains: search })),
        });
    }

    if (params.filters) {
        for (const [key, value] of Object.entries(params.filters)) {
            if (!config.filterableFields.includes(key) || value === undefined) continue;
            const normalized = coerceFilterValue(value);
            const customExpression = config.filterExpressions?.[key];
            const expression = customExpression ? customExpression(normalized) : atPath(key, normalized);
            if (expression) clauses.push(expression);
        }
    }

    if (clauses.length === 0) return {};
    return clauses.length === 1 ? clauses[0] : { AND: clauses };
}
 
/*
Construit la clause `orderBy` Prisma. 
Si le champ demandé n'est pas autorisé (ou absent), retombe sur `defaultSortBy` afin de garantir
un ordre stable entre deux pages consultées successivement.
 */
export function buildOrderBy(
    params: ConsultationParams,
    config: ConsultationConfig
): Array<Record<string, "asc" | "desc">> {
    const requested = params.sortBy;
    const field = requested && config.sortableFields.includes(requested) ? requested : config.defaultSortBy;
    return [
        { [field]: params.sortOrder },
        ...(config.stableSortBy ?? []).filter(tieBreaker => tieBreaker !== field).map(tieBreaker => ({ [tieBreaker]: "asc" as const })),
    ];
}
 
/*
Regroupe, en mémoire, les lignes déjà récupérées (la page courante)
selon la valeur d'un champ.
 */
export function groupResults<T>(
    data: T[],
    groupBy: string
): GroupedResult<T>[] {
 
    const groups = new Map<string, T[]>();
 
    for (const item of data) {
        const rawValue = groupBy.split(".").reduce<unknown>((value, key) =>
            value !== null && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined, item);

        const key =
            rawValue === null || rawValue === undefined
                ? "Non renseigné"
                : String(rawValue);

        const existing = groups.get(key);

        if (existing) {
            existing.push(item);
        } else {
            groups.set(key, [item]);
        }
    }

    return Array.from(groups.entries()).map(([group, items]) => ({
        group,
        count: items.length,
        data: items,
    }));
}
