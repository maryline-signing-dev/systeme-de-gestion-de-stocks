import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";
import { requirePermission, requireRole, type AuthUser } from "./auth.middleware";
import { buildEffectivePermissions } from "./auth.permissions";

function invokeMiddleware(
    middleware: (req: Request, res: Response, next: NextFunction) => void,
    authUser: AuthUser,
) {
    let statusCode: number | undefined;
    let responseBody: unknown;
    let nextCalled = false;
    const req = { authUser } as Request;
    const res = {
        status(code: number) { statusCode = code; return this; },
        json(body: unknown) { responseBody = body; return this; },
    } as unknown as Response;

    middleware(req, res, (() => { nextCalled = true; }) as NextFunction);
    return { statusCode, responseBody, nextCalled };
}

const superadmin: AuthUser = {
    idUser: "user-1",
    userName: "Admin",
    email: "admin@example.test",
    isActive: true,
    roles: [{ idRole: "role-1", nomRole: "Superadministrateur", isUnique: true, isActive: true }],
    permissions: ["gérer les utilisateurs", "consulter les produits"],
};

test("effective permissions combine RBAC and direct ABAC grants without duplicates", () => {
    assert.deepEqual(
        buildEffectivePermissions(["consulter les produits", "gérer les utilisateurs"], ["gérer les utilisateurs", "consulter les flux"]),
        ["consulter les produits", "gérer les utilisateurs", "consulter les flux"],
    );
});

test("requirePermission accepts permissions present in the effective grants", () => {
    const result = invokeMiddleware(requirePermission("gérer les utilisateurs"), superadmin);
    assert.equal(result.nextCalled, true);
    assert.equal(result.statusCode, undefined);
});

test("requirePermission denies access when no effective permission matches", () => {
    const result = invokeMiddleware(requirePermission("gérer les rôles"), superadmin);
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 403);
});

test("requireRole accepts an active Superadministrateur role", () => {
    const result = invokeMiddleware(requireRole("Superadministrateur"), superadmin);
    assert.equal(result.nextCalled, true);
});

test("requireRole rejects inactive and unrelated roles", () => {
    const inactive = { ...superadmin, roles: [{ ...superadmin.roles[0], isActive: false }] };
    const result = invokeMiddleware(requireRole("Superadministrateur"), inactive);
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 403);
});
