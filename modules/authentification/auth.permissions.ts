/** Effective access is the union of RBAC grants and direct ABAC grants. */
export function buildEffectivePermissions(
    permissionsFromRoles: string[],
    permissionsDirect: string[],
): string[] {
    return Array.from(new Set([...permissionsFromRoles, ...permissionsDirect]));
}
