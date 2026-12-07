import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import prisma from "../../config/database";
import authRoutes from "../authentification/auth.routes";
import productRoutes from "../products/product.routes";
import flowRoutes from "./flow.routes";

const app = express(); app.use(express.json()); app.use("/auth", authRoutes); app.use("/products", productRoutes); app.use("/flows", flowRoutes);
let server: Server; let base = ""; let token = ""; let productId = ""; let flowId = ""; const sessionTokens: string[] = []; const productIds: string[] = [];
const suffix = randomUUID();
async function request(path: string, method = "GET", body?: unknown, auth = true) {
  const response = await fetch(`${base}${path}`, { method, headers: { ...(auth && token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { response, body: await response.json() as Record<string, unknown> };
}
before(async () => {
  const email = process.env.SPADS_SUPERADMIN_EMAIL; const password = process.env.SPADS_SUPERADMIN_PASSWORD;
  if (!email || !password) throw new Error("Les tests d'intégration nécessitent SPADS_SUPERADMIN_EMAIL et SPADS_SUPERADMIN_PASSWORD.");
  const serverReady = new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", () => resolve()); }); await serverReady;
  const address = server.address(); if (!address || typeof address === "string") throw new Error("Serveur de test indisponible."); base = `http://127.0.0.1:${address.port}`;
  const login = await request("/auth/login", "POST", { email, password }, false); assert.equal(login.response.status, 200); token = String(login.body.token); sessionTokens.push(token);
});
after(async () => {
  if (flowId) await prisma.stockFlow.deleteMany({ where: { idFlow: flowId } });
  if (productIds.length) await prisma.product.deleteMany({ where: { idProduct: { in: productIds } } });
  if (sessionTokens.length) await prisma.session.deleteMany({ where: { token: { in: sessionTokens } } });
  await new Promise<void>((resolve, reject) => server?.close(e => e ? reject(e) : resolve())); await prisma.$disconnect();
});

test("routes Produits et Flux appliquent authentification, validations et règles de transition", async () => {
  assert.equal((await request("/products", "GET", undefined, false)).response.status, 401);
  assert.equal((await request("/products", "POST", { designation: "", unit: "kg", referenceQuantity: -2, referenceDate: new Date().toISOString() })).response.status, 400);
  const created = await request("/products", "POST", { designation: `Test phase2 ${suffix}`, unit: "kg", referenceQuantity: 10, referenceDate: new Date().toISOString() });
  assert.equal(created.response.status, 201); productId = String(created.body.idProduct); productIds.push(productId);
  assert.equal((await request("/products", "POST", { designation: `Test phase2 ${suffix}`, unit: "kg", referenceQuantity: 1, referenceDate: new Date().toISOString() })).response.status, 409);
  const duplicate = await request("/products", "POST", { designation: `Test phase2 ${suffix}`, unit: "kg", referenceQuantity: 1, referenceDate: new Date().toISOString(), confirmSimilarDesignation: true });
  assert.equal(duplicate.response.status, 201); productIds.push(String(duplicate.body.idProduct));
  const listed = await request(`/products?search=${encodeURIComponent(suffix)}&filters%5BallowIncoming%5D=true&groupBy=status&sortBy=createdAt&sortOrder=desc`);
  assert.equal(listed.response.status, 200); assert.equal((listed.body.pagination as { total: number }).total, 2);
  assert.equal((listed.body.groups as Array<{ count: number }>)[0].count, 2);
  const invalidFlow = await request("/flows", "POST", { productId, type: "OUTGOING", quantity: 0, movementAt: new Date().toISOString() }); assert.equal(invalidFlow.response.status, 400);
  const futureCompleted = await request("/flows", "POST", { productId, type: "INCOMING", quantity: 1, movementAt: new Date(Date.now() + 86_400_000).toISOString(), status: "COMPLETED" }); assert.equal(futureCompleted.response.status, 400);
  assert.equal((await request(`/products/${productId}`, "PUT", { allowOutgoing: false })).response.status, 200);
  assert.equal((await request("/flows", "POST", { productId, type: "OUTGOING", quantity: 2, movementAt: new Date().toISOString() })).response.status, 409);
  assert.equal((await request(`/products/${productId}`, "PUT", { allowOutgoing: true })).response.status, 200);
  const createdFlow = await request("/flows", "POST", { productId, type: "OUTGOING", quantity: 2, movementAt: new Date().toISOString(), status: "PLANNED" });
  assert.equal(createdFlow.response.status, 201); flowId = String(createdFlow.body.idFlow);
  assert.equal((await request(`/flows/${flowId}`, "PUT", { quantity: 3 })).response.status, 200);
  assert.equal((await request(`/flows/${flowId}/status`, "PATCH", { status: "IN_PROGRESS" })).response.status, 200);
  assert.equal((await request(`/flows/${flowId}`, "PUT", { quantity: 4 })).response.status, 409);
  assert.equal((await request(`/products/${productId}/archive`, "PATCH")).response.status, 409);
  assert.equal((await request(`/products/${productId}/status`, "PATCH", { status: "INACTIVE" })).response.status, 409);
  assert.equal((await request(`/flows/${flowId}/cancel`, "PATCH")).response.status, 200);
  const flowList = await request(`/flows?search=${encodeURIComponent(suffix)}&status=CANCELLED&groupBy=status&sortBy=movementAt&sortOrder=desc`);
  assert.equal(flowList.response.status, 200); assert.equal((flowList.body.pagination as { total: number }).total, 1);
  assert.equal((flowList.body.data as Array<{ product?: { designation?: string } }>)[0].product?.designation, `Test phase2 ${suffix}`);
  assert.equal((flowList.body.groups as Array<{ group: string }>)[0].group, "CANCELLED");
  assert.equal((await request(`/flows/${flowId}/status`, "PATCH", { status: "COMPLETED" })).response.status, 409);
  assert.equal((await request(`/products/${productId}/archive`, "PATCH")).response.status, 200);
  assert.equal((await request(`/products/${productId}/restore`, "PATCH")).response.status, 200);
});
