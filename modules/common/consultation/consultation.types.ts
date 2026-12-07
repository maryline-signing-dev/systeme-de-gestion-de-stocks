/*
Paramètres internes utilisés par le moteur de consultation transversale.
 */
export interface ConsultationParams {
    page: number;
    limit: number;

    search?: string;

    filters?: Record<string, unknown>;

    sortBy?: string;
    sortOrder: "asc" | "desc";

    groupBy?: string;
}

/*
Configuration propre à chaque entité utilisant le moteur de consultation.
 */
export interface ConsultationConfig {

    searchableFields: string[];    //champs scalaires ou chemins relationnels autorisés
    
    sortableFields: string[];      //champs utilisables pour le tri
    
    filterableFields: string[];   //champs scalaires, relationnels ou alias autorisés

    groupableFields: string[];   //champs scalaires ou chemins relationnels autorisés

    defaultSortBy: string;    //champ de tri appliqué lorsque est absent ou invalide

    stableSortBy?: string[]; //clés secondaires fixes pour stabiliser la pagination

    filterExpressions?: Record<string, (value: unknown) => Record<string, unknown> | undefined>;
}

/*
Informations relatives à la pagination.
 */
export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

/*
Résultat d'un groupe.
 */
export interface GroupedResult<T> {
    group: string;
    count: number;
    data: T[];
}

/*
Réponse standardisée du moteur de consultation.
 */
export interface ConsultationResult<T> {
    data: T[];

    pagination: PaginationMeta;

    groups?: GroupedResult<T>[];
}


/*
Contraintes pour une entite d'exploiter la consultation transversale
*/
export interface ConsultableDelegate<T>{
    findMany(args:{
        where?: Record<string,unknown>;
        orderBy?: Record<string,"asc"| "desc"> | Array<Record<string,"asc"| "desc">>;
        skip?: number;
        take?:number;
    }): Promise<T[]>

    count(args:{where?: Record<string,unknown> }): Promise<number>
}
