import type { ConsultableDelegate, ConsultationConfig, ConsultationParams, ConsultationResult } from "./consultation.types";
import { buildOrderBy, buildWhereClause, calculatePagination, calculateTotalPages, groupResults } from "./consultation.utils";

/*
Moteur générique de consultation transversale.
*/
export async function consult<T>(
    delegate: ConsultableDelegate<T>,
    params: ConsultationParams,
    config: ConsultationConfig,
): Promise<ConsultationResult<T>> {

    const where = buildWhereClause(params, config);
    const orderBy = buildOrderBy(params, config);
    const { skip, take } = calculatePagination(params.page, params.limit);

    const [data, total] = await Promise.all([
        delegate.findMany({ where, orderBy, skip, take }),
        delegate.count({ where }),
    ]);

    const result: ConsultationResult<T> = {
        data,
        pagination: {
            page: params.page,
            limit: params.limit,
            total,
            totalPages: calculateTotalPages(total, params.limit),
        },
    };

    const groupBy = params.groupBy;
    const canGroup =
        groupBy !== undefined &&
        config.groupableFields.includes(groupBy);

    if (canGroup) {
        result.groups = groupResults(data, groupBy as string);
    }

    return result;
}
