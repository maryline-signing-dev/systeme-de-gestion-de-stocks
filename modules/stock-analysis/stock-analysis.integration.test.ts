import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import type { Server } from "node:http";
import prisma from "../../config/database";
import authRoutes from "../authentification/auth.routes";
import { availability, rotation, ruptures } from "./stock-analysis.routes";

const DAY = 86_400_000;
const app = express(); app.use(express.json()); app.use("/auth", authRoutes); app.use("/availability", availability); app.use("/rotation", rotation); app.use("/ruptures", ruptures);
let server: Server; let base = ""; let token = ""; let productId = ""; let emptyProductId = "";
const flowIds: string[] = []; const sessionTokens: string[] = [];
let now = new Date();

async function request(path: string, auth = true) {
  const response = await fetch(`${base}${path}`, { headers: auth && token ? { authorization: `Bearer ${token}` } : {} });
  return { response, body: await response.json() as Record<string, unknown> };
}
async function addFlow(type: "INCOMING" | "OUTGOING", quantity: number, daysFromNow: number, status: "COMPLETED" | "PLANNED") {
  const flow = await prisma.stockFlow.create({ data: { productId, type, quantity, movementAt: new Date(now.getTime() + daysFromNow * DAY), status } });
  flowIds.push(flow.idFlow);
}

before(async () => {
  const email = process.env.SPADS_SUPERADMIN_EMAIL; const password = process.env.SPADS_SUPERADMIN_PASSWORD;
  if (!email || !password) throw new Error("Les tests nécessitent SPADS_SUPERADMIN_EMAIL et SPADS_SUPERADMIN_PASSWORD.");
  const ready = new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", () => resolve()); }); await ready;
  const address = server.address(); if (!address || typeof address === "string") throw new Error("Serveur de test indisponible."); base = `http://127.0.0.1:${address.port}`;
  const loginResponse = await fetch(`${base}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  assert.equal(loginResponse.status, 200); const loginBody = await loginResponse.json() as { token: string }; token = loginBody.token; sessionTokens.push(token);
  now = new Date();
  const product = await prisma.product.create({ data: { designation: `Stock analysis ${now.getTime()}`, unit: "pièce", referenceQuantity: 5, referenceDate: new Date(now.getTime() - 45 * DAY) } });
  productId = product.idProduct;
  await addFlow("OUTGOING", 2, -35, "COMPLETED");
  await addFlow("INCOMING", 10, -25, "COMPLETED");
  await addFlow("OUTGOING", 4, -20, "COMPLETED");
  await addFlow("OUTGOING", 12, -10, "COMPLETED");
  await addFlow("INCOMING", 6, -9, "COMPLETED");
  await addFlow("OUTGOING", 5, 2, "PLANNED");
  await addFlow("INCOMING", 10, 3, "PLANNED");
});

after(async () => {
  if (flowIds.length) await prisma.stockFlow.deleteMany({ where: { idFlow: { in: flowIds } } });
  if (productId) await prisma.product.deleteMany({ where: { idProduct: productId } });
  if (emptyProductId) await prisma.product.deleteMany({ where: { idProduct: emptyProductId } });
  if (sessionTokens.length) await prisma.session.deleteMany({ where: { token: { in: sessionTokens } } });
  await new Promise<void>((resolve, reject) => server?.close(error => error ? reject(error) : resolve()));
  await prisma.$disconnect();
});

test("availability calculates realized, historical and future stock in chronological order", async () => {
  assert.equal((await request(`/availability/${productId}`, false)).response.status, 401);
  const current = await request(`/availability/${productId}`);
  assert.equal(current.response.status, 200); assert.equal(current.body.quantityAvailable, 3); assert.equal(current.body.isProjection, false);
  const pastAt = new Date(now.getTime() - 9.5 * DAY).toISOString();
  const past = await request(`/availability/${productId}?at=${encodeURIComponent(pastAt)}`);
  assert.equal(past.response.status, 200); assert.equal(past.body.quantityAvailable, -3); assert.equal(past.body.ruptureDetected, true);
  const futureAt = new Date(now.getTime() + 4 * DAY).toISOString();
  const future = await request(`/availability/${productId}?at=${encodeURIComponent(futureAt)}`);
  assert.equal(future.response.status, 200); assert.equal(future.body.quantityAvailable, 8); assert.equal(future.body.isProjection, true);
  assert.equal((future.body.firstRupture as { stockAfter: number }).stockAfter, -3);
});

test("rupture analysis distinguishes confirmed and scheduled shortages", async () => {
  const result = await request(`/ruptures/${productId}`);
  assert.equal(result.response.status, 200);
  assert.equal(result.body.confirmedRuptureCount, 1);
  assert.equal((result.body.confirmedRupture as { stockAfter: number }).stockAfter, -3);
  assert.equal((result.body.certainFutureRupture as { stockAfter: number }).stockAfter, -2);
  assert.equal(result.body.estimatedRupture !== null, true);
});

test("rotation supports automatic and custom periods and reports insufficient history", async () => {
  const automatic = await request(`/rotation/${productId}`);
  assert.equal(automatic.response.status, 200); assert.equal(automatic.body.historySufficient, true);
  assert.equal(automatic.body.outgoingFlowCount, 3); assert.equal(typeof automatic.body.netDailyConsumption, "number");
  const from = new Date(now.getTime() - 40 * DAY).toISOString().slice(0, 10);
  const to = now.toISOString().slice(0, 10);
  const custom = await request(`/rotation/${productId}?mode=custom&from=${from}&to=${to}`);
  assert.equal(custom.response.status, 200); assert.equal(custom.body.mode, "custom");
  assert.equal((await request(`/rotation/${productId}?mode=custom&from=${to}&to=${from}`)).response.status, 400);
  const missing = await request(`/rotation/00000000-0000-4000-8000-000000000000`);
  assert.equal(missing.response.status, 404);
});

test("a product without movements keeps its reference quantity and does not fabricate a rupture forecast", async () => {
  const emptyProduct = await prisma.product.create({ data: { designation: `No movements ${now.getTime()}`, unit: "sac", referenceQuantity: 42, referenceDate: new Date(now.getTime() - DAY) } });
  emptyProductId = emptyProduct.idProduct;
  const availabilityResult = await request(`/availability/${emptyProductId}`);
  assert.equal(availabilityResult.response.status, 200); assert.equal(availabilityResult.body.quantityAvailable, 42);
  const rotationResult = await request(`/rotation/${emptyProductId}`);
  assert.equal(rotationResult.response.status, 200); assert.equal(rotationResult.body.historySufficient, false); assert.equal(rotationResult.body.estimatedRuptureDate, null);
  const ruptureResult = await request(`/ruptures/${emptyProductId}`);
  assert.equal(ruptureResult.response.status, 200); assert.equal(ruptureResult.body.estimatedRupture, null); assert.equal(ruptureResult.body.confirmedRuptureCount, 0);
});
