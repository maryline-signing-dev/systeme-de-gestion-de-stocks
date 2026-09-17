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
export interface ConsultationConfig<T> {

    searchableFields: (keyof T)[];    //champs pour recherche textuelle autorisée
    
    sortableFields: (keyof T)[];      //champs utilisables pour le tri
    
    filterableFields: (keyof T)[];   //champs utilisables comme filtres

    groupableFields: (keyof T)[];   //champs utilisables pour le groupage

    defaultSortBy: keyof T;    //champ de tri appliqué lorsque est absent ou invalide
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
        orderBy?: Record<string,"asc"| "desc">;
        skip?: number;
        take?:number;
    }): Promise<T[]>

    count(args:{where?: Record<string,unknown> }): Promise<number>
}