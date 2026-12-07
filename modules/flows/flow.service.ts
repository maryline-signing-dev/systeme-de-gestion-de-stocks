import prisma from "../../config/database";
import { Prisma, type Product, type StockFlow } from "../../generated/prisma/client";
import type { z } from "zod";
import { consult } from "../common/consultation/consultation.service";
import type { ConsultableDelegate, ConsultationParams } from "../common/consultation/consultation.types";
import { flowConsultationConfig } from "./flow.consultation.config";
import { createFlowSchema, updateFlowSchema } from "./flow.schema";
type NewFlow = z.infer<typeof createFlowSchema>;
type FlowUpdate = z.infer<typeof updateFlowSchema>;
type FlowListItem = StockFlow & { product: Pick<Product, "idProduct" | "designation" | "unit"> };
const flowConsultationDelegate: ConsultableDelegate<FlowListItem> = {
  findMany: args => prisma.stockFlow.findMany({
    where: args.where as Prisma.StockFlowWhereInput | undefined,
    orderBy: args.orderBy as Prisma.StockFlowOrderByWithRelationInput | Prisma.StockFlowOrderByWithRelationInput[] | undefined,
    skip: args.skip,
    take: args.take,
    include: { product: { select: { idProduct: true, designation: true, unit: true } } },
  }),
  count: args => prisma.stockFlow.count({ where: args.where as Prisma.StockFlowWhereInput | undefined }),
};
class FlowService {
  async create(data: NewFlow) {
    return prisma.$transaction(async tx => {
      const product = await tx.product.findUnique({ where: { idProduct: data.productId } });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");
      if (product.status !== "ACTIVE") throw new Error("PRODUCT_INACTIVE");
      if (data.type === "INCOMING" ? !product.allowIncoming : !product.allowOutgoing) throw new Error("FLOW_DIRECTION_DISABLED");
      return tx.stockFlow.create({ data });
    }, { isolationLevel: "Serializable" });
  }
  async list(params: ConsultationParams) {
    return consult(flowConsultationDelegate, params, flowConsultationConfig);
  }
  get(id: string) { return prisma.stockFlow.findUnique({ where: { idFlow: id }, include: { product: { select: { idProduct: true, designation: true, unit: true } } } }); }
  async update(id: string, data: FlowUpdate) {
    return prisma.$transaction(async tx => {
      const flow = await tx.stockFlow.findUnique({ where: { idFlow: id } });
      if (!flow) throw new Error("FLOW_NOT_FOUND");
      if (flow.status !== "PLANNED") throw new Error("FLOW_NOT_EDITABLE");
      return tx.stockFlow.update({ where: { idFlow: id }, data });
    }, { isolationLevel: "Serializable" });
  }
  async transition(id: string, status: "IN_PROGRESS" | "COMPLETED" | "CANCELLED") {
    return prisma.$transaction(async tx => {
      const flow = await tx.stockFlow.findUnique({ where: { idFlow: id } });
      if (!flow) throw new Error("FLOW_NOT_FOUND");
      const allowed: Record<string, string[]> = { PLANNED: ["IN_PROGRESS", "COMPLETED", "CANCELLED"], IN_PROGRESS: ["COMPLETED", "CANCELLED"] };
      if (!allowed[flow.status]?.includes(status)) throw new Error("FLOW_TRANSITION_INVALID");
      if (status === "COMPLETED" && flow.movementAt > new Date()) throw new Error("FLOW_DATE_IN_FUTURE");
      if (flow.status === "PLANNED" && status === "IN_PROGRESS") {
        const product = await tx.product.findUnique({ where: { idProduct: flow.productId } });
        if (!product || product.status !== "ACTIVE") throw new Error("PRODUCT_INACTIVE");
        if (flow.type === "INCOMING" ? !product.allowIncoming : !product.allowOutgoing) throw new Error("FLOW_DIRECTION_DISABLED");
      }
      return tx.stockFlow.update({ where: { idFlow: id }, data: { status } });
    }, { isolationLevel: "Serializable" });
  }
}
export default new FlowService();
