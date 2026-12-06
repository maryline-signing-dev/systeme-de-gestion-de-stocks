import prisma from "../../config/database";
import type { StockFlowStatus, StockFlowType } from "../../generated/prisma/client";
import type { RotationQuery } from "./stock-analysis.schema";

type Flow = { idFlow: string; type: StockFlowType; quantity: { toNumber(): number }; movementAt: Date; status: StockFlowStatus; createdAt: Date };
type ProductData = { idProduct: string; designation: string; unit: string; referenceQuantity: { toNumber(): number }; referenceDate: Date };
type Movement = { flowId: string; type: StockFlowType; quantity: number; at: Date; stockAfter: number };
const DAY_MS = 86_400_000;

function ordered(flows: Flow[]): Flow[] {
  return [...flows].sort((a, b) => a.movementAt.getTime() - b.movementAt.getTime() || a.createdAt.getTime() - b.createdAt.getTime() || a.idFlow.localeCompare(b.idFlow));
}
function apply(stock: number, flow: Flow): number {
  const amount = flow.quantity.toNumber();
  return stock + (flow.type === "INCOMING" ? amount : -amount);
}
function event(flow: Flow, stockAfter: number): Movement {
  return { flowId: flow.idFlow, type: flow.type, quantity: flow.quantity.toNumber(), at: flow.movementAt, stockAfter };
}
function ruptureEvents(initial: number, flows: Flow[]): Movement[] {
  let stock = initial;
  const ruptures: Movement[] = [];
  for (const flow of ordered(flows)) {
    stock = apply(stock, flow);
    if (flow.type === "OUTGOING" && stock < 0) ruptures.push(event(flow, stock));
  }
  return ruptures;
}
function balance(initial: number, flows: Flow[]): number {
  return ordered(flows).reduce(apply, initial);
}
function dayStart(date: Date): Date { return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); }
function parseDay(value: string): Date { return new Date(`${value}T00:00:00.000Z`); }
function rotationWindow(product: ProductData, flows: Flow[], now: Date, query: RotationQuery) {
  const requestedStart = query.mode === "custom" ? parseDay(query.from) : product.referenceDate;
  const start = requestedStart < product.referenceDate ? product.referenceDate : requestedStart;
  const endExclusive = query.mode === "custom" ? new Date(parseDay(query.to).getTime() + DAY_MS) : new Date(dayStart(now).getTime() + DAY_MS);
  const days = Math.max(0, Math.ceil((endExclusive.getTime() - dayStart(start).getTime()) / DAY_MS));
  const end = days > 0 ? (query.mode === "custom" ? new Date(endExclusive.getTime() - 1) : now) : start;
  const history = flows.filter(flow => flow.status === "COMPLETED" && flow.movementAt >= start && flow.movementAt < endExclusive && flow.movementAt <= now);
  const outgoing = history.filter(flow => flow.type === "OUTGOING");
  const incomingQuantity = history.filter(flow => flow.type === "INCOMING").reduce((sum, flow) => sum + flow.quantity.toNumber(), 0);
  const outgoingQuantity = outgoing.reduce((sum, flow) => sum + flow.quantity.toNumber(), 0);
  const dailyNet = new Map<string, number>();
  for (const flow of history) {
    const key = dayStart(flow.movementAt).toISOString().slice(0, 10);
    const delta = flow.quantity.toNumber() * (flow.type === "INCOMING" ? 1 : -1);
    dailyNet.set(key, (dailyNet.get(key) ?? 0) + delta);
  }
  const values = [...dailyNet.values()];
  const meanDailyNetChange = days > 0 ? (incomingQuantity - outgoingQuantity) / days : 0;
  const variance = days > 0 ? values.reduce((sum, value) => sum + (value - meanDailyNetChange) ** 2, 0) / days : 0;
  const standardDeviationDailyNetChange = Math.sqrt(variance);
  const distinctOutgoingDays = new Set(outgoing.map(flow => dayStart(flow.movementAt).toISOString().slice(0, 10))).size;
  const historySufficient = days >= 14 && outgoing.length >= 3 && distinctOutgoingDays >= 2;
  const netDailyConsumption = -meanDailyNetChange;
  return {
    mode: query.mode,
    period: { from: start, to: end, days },
    completedFlowCount: history.length,
    incomingQuantity,
    outgoingQuantity,
    averageDailyIncoming: days > 0 ? incomingQuantity / days : 0,
    averageDailyOutgoing: days > 0 ? outgoingQuantity / days : 0,
    netDailyConsumption,
    meanDailyNetChange,
    standardDeviationDailyNetChange,
    observationDaysWithMovement: dailyNet.size,
    outgoingFlowCount: outgoing.length,
    distinctOutgoingDays,
    historySufficient,
    estimationMethod: "mean_daily_net_consumption",
    limitation: historySufficient ? null : "Historique insuffisant: il faut au moins 14 jours, 3 sorties réalisées et des sorties réparties sur 2 jours distincts.",
  };
}

class StockAnalysisService {
  private async loadProduct(idProduct: string): Promise<{ product: ProductData; flows: Flow[] }> {
    const product = await prisma.product.findUnique({ where: { idProduct }, select: { idProduct: true, designation: true, unit: true, referenceQuantity: true, referenceDate: true } });
    if (!product) throw new Error("PRODUCT_NOT_FOUND");
    const flows = await prisma.stockFlow.findMany({ where: { productId: idProduct }, select: { idFlow: true, type: true, quantity: true, movementAt: true, status: true, createdAt: true } });
    return { product, flows };
  }

  async availability(idProduct: string, target: Date = new Date()) {
    const { product, flows } = await this.loadProduct(idProduct);
    const now = new Date();
    if (target < product.referenceDate) {
      const reversals = ordered(flows.filter(flow => flow.status === "COMPLETED" && flow.movementAt > target && flow.movementAt <= product.referenceDate && flow.movementAt <= now)).reverse();
      let stock = product.referenceQuantity.toNumber();
      for (const flow of reversals) stock += flow.type === "INCOMING" ? -flow.quantity.toNumber() : flow.quantity.toNumber();
      return { productId: product.idProduct, designation: product.designation, unit: product.unit, targetDate: target, referenceDate: product.referenceDate, quantityAvailable: stock, calculation: "reverse_completed_movements", isProjection: false, ruptureDetected: stock < 0, firstRupture: null, appliedFlowCount: reversals.length, inProgressFlowCount: 0 };
    }
    const isProjection = target > now;
    const relevant = flows.filter(flow => flow.movementAt > product.referenceDate && flow.movementAt <= target &&
      (isProjection ? flow.status !== "CANCELLED" : flow.status === "COMPLETED") && flow.movementAt <= (isProjection ? target : now));
    const sorted = ordered(relevant);
    let stock = product.referenceQuantity.toNumber();
    let firstRupture: Movement | null = null;
    for (const flow of sorted) {
      stock = apply(stock, flow);
      if (!firstRupture && flow.type === "OUTGOING" && stock < 0) firstRupture = event(flow, stock);
    }
    return {
      productId: product.idProduct, designation: product.designation, unit: product.unit,
      targetDate: target, referenceDate: product.referenceDate, referenceQuantity: product.referenceQuantity.toNumber(),
      quantityAvailable: stock, calculation: isProjection ? "chronological_known_flows" : "completed_movements_only",
      isProjection, ruptureDetected: firstRupture !== null || stock < 0, firstRupture,
      appliedFlowCount: sorted.length,
      inProgressFlowCount: flows.filter(flow => flow.status === "IN_PROGRESS" && flow.movementAt <= target).length,
    };
  }

  async rotation(idProduct: string, query: RotationQuery) {
    const { product, flows } = await this.loadProduct(idProduct);
    const analysis = rotationWindow(product, flows, new Date(), query);
    const current = await this.availability(idProduct, new Date());
    const estimatedDays = analysis.historySufficient && analysis.netDailyConsumption > 0
      ? Math.max(0, current.quantityAvailable / analysis.netDailyConsumption) : null;
    const estimatedDate = estimatedDays === null ? null : new Date(Date.now() + estimatedDays * DAY_MS);
    return { productId: product.idProduct, designation: product.designation, unit: product.unit, currentQuantity: current.quantityAvailable, ...analysis, estimatedDaysToRupture: estimatedDays, estimatedRuptureDate: estimatedDate };
  }

  async rupture(idProduct: string, query: RotationQuery) {
    const { product, flows } = await this.loadProduct(idProduct);
    const now = new Date();
    const realized = flows.filter(flow => flow.status === "COMPLETED" && flow.movementAt > product.referenceDate && flow.movementAt <= now);
    const historicalRuptures = ruptureEvents(product.referenceQuantity.toNumber(), realized);
    const currentStock = balance(product.referenceQuantity.toNumber(), realized);
    const pending = ordered(flows.filter(flow => (flow.status === "PLANNED" || flow.status === "IN_PROGRESS") && flow.movementAt > product.referenceDate))
      .map(flow => flow.movementAt < now ? { ...flow, movementAt: now } : flow);
    let projectedStock = currentStock;
    let certainFuture: Movement | null = null;
    for (const flow of pending) {
      projectedStock = apply(projectedStock, flow);
      if (!certainFuture && flow.type === "OUTGOING" && projectedStock < 0) certainFuture = event(flow, projectedStock);
    }
    const rotation = rotationWindow(product, flows, now, query);
    const anchor = pending.length ? pending[pending.length - 1].movementAt : now;
    const estimatedDays = rotation.historySufficient && rotation.netDailyConsumption > 0
      ? Math.max(0, projectedStock / rotation.netDailyConsumption) : null;
    const estimatedDate = estimatedDays === null ? null : new Date(anchor.getTime() + estimatedDays * DAY_MS);
    const latestConfirmedRupture = historicalRuptures.length ? historicalRuptures[historicalRuptures.length - 1] : null;
    return {
      productId: product.idProduct, designation: product.designation, unit: product.unit, analyzedAt: now,
      currentQuantity: currentStock, confirmedRupture: latestConfirmedRupture,
      confirmedRuptureCount: historicalRuptures.length, certainFutureRupture: certainFuture,
      estimatedRupture: estimatedDate ? { date: estimatedDate, daysRemaining: estimatedDays, basedOn: rotation.estimationMethod, netDailyConsumption: rotation.netDailyConsumption } : null,
      rotationHistorySufficient: rotation.historySufficient,
      rotationLimitation: rotation.limitation,
      pendingFlowCount: pending.length,
      message: latestConfirmedRupture ? "Une rupture certaine est présente dans l'historique réalisé." : certainFuture ? "Une rupture certaine est prévue par les flux connus." : estimatedDate ? "Une échéance de rupture est estimée à partir de la rotation." : "Aucune rupture identifiable avec les données disponibles.",
    };
  }
}

export default new StockAnalysisService();
