import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import bcrypt from "bcrypt";
import express from "express";
import type { Server } from "node:http";
import prisma from "../../config/database";
import authRoutes from "./auth.routes";
import userRoutes from "../users/user.routes";
import roleRoutes from "../roles/role.routes";
import permissionRoutes from "../permissions/permission.routes";

type ApiResult = { response: Response; body: Record<string, unknown> };
type FixtureUser = { idUser: string; email: string };

const suffix = randomUUID();
const app = express();
app.use(express.json());
app.use("/auth", authRoutes);
app.use("/users", userRoutes);
app.use("/roles", roleRoutes);
app.use("/permissions", permissionRoutes);

let server: Server;
let baseUrl = "";
let superadminUser: FixtureUser | undefined;
let regularUser: FixtureUser | undefined;
let superadminPassword = "IntegrationPass9!";
let superadminRoleId: string | undefined;
let administratorRoleId: string | undefined;
let visitorRoleId: string | undefined;
const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];
const createdPermissionIds: string[] = [];
const createdBasePermissionIds: string[] = [];
const attachedBaseRolePermissionIds: string[] = [];

async function request(
    path: string,
    options: { method?: string; token?: string; body?: unknown } = {},
): Promise<ApiResult> {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers["content-type"] = "application/json";
    if (options.token) headers.authorization = `Bearer ${options.token}`;
    const response = await fetch(`${baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    });
    const body: unknown = await response.json();
    assert.ok(body && typeof body === "object");
    return { response, body: body as Record<string, unknown> };
}

function getString(record: Record<string, unknown>, key: string): string {
    const value = record[key];
    if (typeof value !== "string") throw new Error(`Expected '${key}' in API response`);
    return value;
}

function requireFixture<T>(value: T | undefined, name: string): T {
    if (value === undefined) throw new Error(`Missing test fixture: ${name}`);
    return value;
}

async function login(email: string, password: string): Promise<string> {
    const result = await request("/auth/login", { method: "POST", body: { email, password } });
    assert.equal(result.response.status, 200);
    const token = getString(result.body, "token");
    assert.match(token, /^[a-f0-9]{64}$/);
    return token;
}

before(async () => {
    const [superadminRole, administratorRole] = await Promise.all([
        prisma.role.findFirst({ where: { nomRole: "SuperAdministrateur" } }),
        prisma.role.findFirst({ where: { nomRole: "administrateur" } }),
    ]);
    if (!superadminRole?.isActive || !administratorRole?.isActive) {
        throw new Error("Les rôles système actifs sont nécessaires pour les tests d'intégration.");
    }
    if (await prisma.userRole.count({ where: { roleId: administratorRole.idRole } })) {
        throw new Error("Le rôle Administrateur est déjà attribué; le test d'unicité s'arrête pour préserver les données existantes.");
    }

    superadminRoleId = superadminRole.idRole;
    administratorRoleId = administratorRole.idRole;
    const existingVisitorRole = await prisma.role.findUnique({ where: { nomRole: "visiteur" } });
    const visitorRole = existingVisitorRole ?? await prisma.role.create({ data: { nomRole: "visiteur" } });
    if (!visitorRole.isActive) throw new Error("Le rôle visiteur doit être actif pour les tests d'intégration.");
    visitorRoleId = visitorRole.idRole;
    if (!existingVisitorRole) createdRoleIds.push(visitorRole.idRole);

    const basePermissionNames = ["gérer les utilisateurs", "gérer les rôles", "gérer les permissions"];
    for (const libelle of basePermissionNames) {
        const existing = await prisma.permission.findUnique({ where: { libelle } });
        const permission = existing ?? await prisma.permission.create({ data: { libelle } });
        if (!existing) createdBasePermissionIds.push(permission.idPerm);
        const association = await prisma.rolePermission.findUnique({
            where: { roleId_permissionId: { roleId: superadminRole.idRole, permissionId: permission.idPerm } },
        });
        if (!association) {
            await prisma.rolePermission.create({ data: { roleId: superadminRole.idRole, permissionId: permission.idPerm } });
            attachedBaseRolePermissionIds.push(permission.idPerm);
        }
    }

    const existingSuperadmin = await prisma.userRole.findFirst({
        where: { roleId: superadminRole.idRole },
        include: { user: { select: { idUser: true, email: true } } },
    });
    if (existingSuperadmin) {
        const configuredEmail = process.env.SPADS_SUPERADMIN_EMAIL ?? process.env.BOOTSTRAP_SUPERADMIN_EMAIL;
        const configuredPassword = process.env.SPADS_SUPERADMIN_PASSWORD ?? process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;
        if (!configuredEmail || !configuredPassword || configuredEmail.toLowerCase() !== existingSuperadmin.user.email.toLowerCase()) {
            throw new Error("Un Superadministrateur existe déjà. Définis SPADS_SUPERADMIN_EMAIL et SPADS_SUPERADMIN_PASSWORD pour les tests, ou conserve les variables de bootstrap.");
        }
        superadminUser = { idUser: existingSuperadmin.user.idUser, email: existingSuperadmin.user.email };
        superadminPassword = configuredPassword;
    } else {
        const passwordHash = await bcrypt.hash(superadminPassword, 4);
        const admin = await prisma.user.create({
            data: { userName: `SPADS Integration ${suffix.slice(0, 8)}`, email: `spads-it-admin-${suffix}@example.test`, passwordHash,
                userRoles: { create: { roleId: superadminRole.idRole } } },
            select: { idUser: true, email: true },
        });
        superadminUser = admin;
        createdUserIds.push(admin.idUser);
    }

    const passwordHash = await bcrypt.hash("IntegrationPass9!", 4);

    const regular = await prisma.user.create({
        data: { userName: `SPADS Test User ${suffix.slice(0, 8)}`, email: `spads-it-user-${suffix}@example.test`, passwordHash,
            userRoles: { create: { roleId: visitorRole.idRole } } },
        select: { idUser: true, email: true },
    });
    regularUser = regular;
    createdUserIds.push(regular.idUser);

    server = app.listen(0);
    await new Promise<void>((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address === "object");
    baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
    if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await prisma.$transaction(async (tx) => {
        if (createdUserIds.length) {
            await tx.session.deleteMany({ where: { userId: { in: createdUserIds } } });
            await tx.userPermission.deleteMany({ where: { userId: { in: createdUserIds } } });
            await tx.userRole.deleteMany({ where: { userId: { in: createdUserIds } } });
            await tx.user.deleteMany({ where: { idUser: { in: createdUserIds } } });
        }
        if (superadminRoleId && attachedBaseRolePermissionIds.length) {
            await tx.rolePermission.deleteMany({ where: { roleId: superadminRoleId, permissionId: { in: attachedBaseRolePermissionIds } } });
        }
        if (createdRoleIds.length) {
            await tx.rolePermission.deleteMany({ where: { roleId: { in: createdRoleIds } } });
            await tx.role.deleteMany({ where: { idRole: { in: createdRoleIds } } });
        }
        const deletablePermissions = [...createdPermissionIds, ...createdBasePermissionIds];
        if (deletablePermissions.length) {
            await tx.userPermission.deleteMany({ where: { permissionId: { in: deletablePermissions } } });
            await tx.rolePermission.deleteMany({ where: { permissionId: { in: deletablePermissions } } });
            await tx.permission.deleteMany({ where: { idPerm: { in: deletablePermissions } } });
        }
    });
    await prisma.$disconnect();
});

test("Phase 1 routes return the expected results against the configured database", async (t) => {
    const adminFixture = requireFixture(superadminUser, "Superadministrateur");
    const regularFixture = requireFixture(regularUser, "regular user");
    const visitorId = requireFixture(visitorRoleId, "visitor role");
    const adminRoleId = requireFixture(administratorRoleId, "Administrateur role");
    const superadminId = requireFixture(superadminRoleId, "Superadministrateur role");

    await t.test("authentication, protected routes and effective permissions", async () => {
        assert.equal((await request("/users")).response.status, 401);
        assert.equal((await request("/roles")).response.status, 401);
        assert.equal((await request("/permissions")).response.status, 401);
        assert.equal((await request("/auth/login", { method: "POST", body: {} })).response.status, 400);
        assert.equal((await request("/auth/login", { method: "POST", body: { email: regularFixture.email, password: "wrong" } })).response.status, 401);

        const adminToken = await login(adminFixture.email, superadminPassword);
        const me = await request("/auth/me", { token: adminToken });
        assert.equal(me.response.status, 200);
        const meUser = me.body.user as Record<string, unknown>;
        assert.ok(Array.isArray(meUser.permissions));
        assert.ok((meUser.permissions as string[]).includes("gérer les utilisateurs"));
        assert.equal(JSON.stringify(me.body).includes("passwordHash"), false);

        const regularToken = await login(regularFixture.email, "IntegrationPass9!");
        assert.equal((await request("/users", { token: regularToken })).response.status, 403);
        const directPermission = await prisma.permission.findUniqueOrThrow({ where: { libelle: "gérer les utilisateurs" } });
        const direct = await request(`/users/${regularFixture.idUser}/permissions`, {
            method: "POST", token: adminToken, body: { permissionId: directPermission.idPerm },
        });
        assert.equal(direct.response.status, 201);
        assert.equal((await request(`/users/${regularFixture.idUser}/permissions`, {
            method: "POST", token: adminToken, body: { permissionId: directPermission.idPerm },
        })).response.status, 409);
        assert.equal((await request("/users", { token: regularToken })).response.status, 403, "a direct permission must not bypass the Superadministrateur role gate");
        assert.equal((await request(`/users/${regularFixture.idUser}/permissions/${directPermission.idPerm}`, { method: "DELETE", token: adminToken })).response.status, 200);

        const listing = await request("/users?page=1&limit=100", { token: adminToken });
        assert.equal(listing.response.status, 200);
        assert.equal(JSON.stringify(listing.body).includes("passwordHash"), false);
        const byRole = await request(`/users?filters%5BroleId%5D=${visitorId}&limit=100`, { token: adminToken });
        assert.equal(byRole.response.status, 200);
        const byRoleMeta = byRole.body.pagination as Record<string, unknown>;
        const visitorUsersCount = await prisma.userRole.count({ where: { roleId: visitorId } });
        assert.equal(byRoleMeta.total, visitorUsersCount, "the roleId consultation filter returns the matching users");
        const logout = await request("/auth/logout", { method: "POST", token: adminToken });
        assert.equal(logout.response.status, 200);
        assert.equal((await request("/auth/me", { token: adminToken })).response.status, 401);
    });

    await t.test("user CRUD, role assignment, direct permission and account revocation", async () => {
        const adminToken = await login(adminFixture.email, superadminPassword);
        const createInvalid = await request("/users", { method: "POST", token: adminToken, body: { userName: "x" } });
        assert.equal(createInvalid.response.status, 400);
        const created = await request("/users", {
            method: "POST", token: adminToken,
            body: { userName: "Route Test User", email: `spads-it-created-${suffix}@example.test`, password: "IntegrationPass9!" },
        });
        assert.equal(created.response.status, 201);
        const idUser = getString(created.body, "idUser");
        const assignedRoles = created.body.userRoles;
        assert.ok(Array.isArray(assignedRoles));
        assert.ok(assignedRoles.some((assignment) =>
            Boolean(assignment) && typeof assignment === "object" &&
            (assignment as { role?: { idRole?: string } }).role?.idRole === visitorId,
        ), "new users without an explicit role receive the active 'visiteur' role");
        createdUserIds.push(idUser);
        assert.equal((await request(`/users/${idUser}`, { token: adminToken })).response.status, 200);
        assert.equal((await request(`/users/search?name=Route%20Test`, { token: adminToken })).response.status, 200);
        assert.equal((await request(`/users/${idUser}`, { method: "PUT", token: adminToken, body: { email: "invalid" } })).response.status, 400);
        assert.equal((await request(`/users/${idUser}`, { method: "PUT", token: adminToken, body: { userName: "Updated Route User" } })).response.status, 200);

        const extraRole = await prisma.role.create({ data: { nomRole: `it-extra-${suffix}` } });
        createdRoleIds.push(extraRole.idRole);
        assert.equal((await request(`/users/${idUser}/roles`, { method: "POST", token: adminToken, body: { roleId: extraRole.idRole } })).response.status, 201);
        assert.equal((await request(`/users/${idUser}/roles/${extraRole.idRole}`, { method: "DELETE", token: adminToken })).response.status, 200);
        assert.equal((await request(`/users/${idUser}/roles/${visitorId}`, { method: "DELETE", token: adminToken })).response.status, 409);

        const adminRoleAssignment = await request(`/users/${idUser}/roles`, { method: "POST", token: adminToken, body: { roleId: adminRoleId } });
        assert.equal(adminRoleAssignment.response.status, 201);
        const otherUser = await prisma.user.create({
            data: { userName: "Second Route User", email: `spads-it-second-${suffix}@example.test`, passwordHash: await bcrypt.hash("IntegrationPass9!", 4), userRoles: { create: { roleId: visitorId } } },
            select: { idUser: true },
        });
        createdUserIds.push(otherUser.idUser);
        assert.equal((await request(`/users/${otherUser.idUser}/roles`, { method: "POST", token: adminToken, body: { roleId: adminRoleId } })).response.status, 409);
        assert.equal((await request(`/users/${otherUser.idUser}/roles`, { method: "POST", token: adminToken, body: { roleId: superadminId } })).response.status, 409);
        assert.equal((await request(`/users/${idUser}/roles/${adminRoleId}`, { method: "DELETE", token: adminToken })).response.status, 200);

        const loginToken = await login(`spads-it-created-${suffix}@example.test`, "IntegrationPass9!");
        assert.equal((await request(`/users/${idUser}/disable`, { method: "PATCH", token: adminToken })).response.status, 200);
        assert.equal(await prisma.session.count({ where: { userId: idUser } }), 0);
        assert.equal((await request("/auth/me", { token: loginToken })).response.status, 401);
        assert.equal((await request("/auth/login", { method: "POST", body: { email: `spads-it-created-${suffix}@example.test`, password: "IntegrationPass9!" } })).response.status, 403);
        assert.equal((await request(`/users/${idUser}/enable`, { method: "PATCH", token: adminToken })).response.status, 200);
    });

    await t.test("role and permission CRUD and associations", async () => {
        const adminToken = await login(adminFixture.email, superadminPassword);
        assert.equal((await request("/roles", { method: "POST", token: adminToken, body: {} })).response.status, 400);
        const roleCreate = await request("/roles", { method: "POST", token: adminToken, body: { nomRole: `it-api-role-${suffix}`, descriptionRole: "route integration" } });
        assert.equal(roleCreate.response.status, 201);
        const roleId = getString(roleCreate.body, "idRole");
        createdRoleIds.push(roleId);
        assert.equal((await request(`/roles/${roleId}`, { token: adminToken })).response.status, 200);
        assert.equal((await request("/roles?page=1", { token: adminToken })).response.status, 200);
        assert.equal((await request(`/roles/${roleId}`, { method: "PUT", token: adminToken, body: { nomRole: `it-api-role-updated-${suffix}` } })).response.status, 200);

        const permissionCreate = await request("/permissions", { method: "POST", token: adminToken, body: { libelle: `it-permission-${suffix}`, descriptionPerm: "route integration" } });
        assert.equal(permissionCreate.response.status, 201);
        const permissionId = getString(permissionCreate.body, "idPerm");
        createdPermissionIds.push(permissionId);
        assert.equal((await request("/permissions", { token: adminToken })).response.status, 200);
        assert.equal((await request(`/permissions/${permissionId}`, { token: adminToken })).response.status, 200);
        assert.equal((await request(`/permissions/${permissionId}`, { method: "PUT", token: adminToken, body: { descriptionPerm: "updated" } })).response.status, 200);
        assert.equal((await request("/permissions", { method: "POST", token: adminToken, body: { libelle: `it-permission-${suffix}` } })).response.status, 409);

        assert.equal((await request(`/roles/${roleId}/permissions`, { method: "POST", token: adminToken, body: { permissionId } })).response.status, 201);
        assert.equal((await request(`/roles/${roleId}/permissions`, { method: "POST", token: adminToken, body: { permissionId } })).response.status, 409);
        assert.equal((await request(`/roles/${roleId}/permissions/${permissionId}`, { method: "DELETE", token: adminToken })).response.status, 200);

        const assignee = await prisma.user.create({
            data: { userName: "Role Warning User", email: `spads-it-role-${suffix}@example.test`, passwordHash: await bcrypt.hash("IntegrationPass9!", 4), userRoles: { create: { roleId: visitorId } } },
            select: { idUser: true },
        });
        createdUserIds.push(assignee.idUser);
        assert.equal((await request(`/users/${assignee.idUser}/roles`, { method: "POST", token: adminToken, body: { roleId } })).response.status, 201);
        const disabled = await request(`/roles/${roleId}/disable`, { method: "PATCH", token: adminToken });
        assert.equal(disabled.response.status, 200);
        assert.equal(typeof disabled.body.warning, "string");
        assert.equal((await request(`/roles/${roleId}/enable`, { method: "PATCH", token: adminToken })).response.status, 200);
        assert.equal((await request(`/roles/${roleId}/disable`, { method: "PATCH", token: adminToken })).response.status, 200);
        assert.equal((await request(`/roles/${roleId}/enable`, { method: "PATCH", token: adminToken })).response.status, 200);
        assert.equal((await request(`/roles/${superadminId}`, { method: "PUT", token: adminToken, body: { nomRole: "Renamed Superadmin" } })).response.status, 409);
        assert.equal((await request(`/roles/${superadminId}/disable`, { method: "PATCH", token: adminToken })).response.status, 409);
    });

    await t.test("inactive sessions are expired and deleted", async () => {
        const token = await login(adminFixture.email, superadminPassword);
        await prisma.session.update({ where: { token }, data: { lastActivityAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } });
        assert.equal((await request("/auth/me", { token })).response.status, 401);
        assert.equal(await prisma.session.count({ where: { token } }), 0);

        const absoluteExpiryToken = await login(adminFixture.email, superadminPassword);
        await prisma.session.update({ where: { token: absoluteExpiryToken }, data: { expiresAt: new Date(Date.now() - 1000) } });
        assert.equal((await request("/auth/me", { token: absoluteExpiryToken })).response.status, 401);
        assert.equal(await prisma.session.count({ where: { token: absoluteExpiryToken } }), 0);
    });
});
