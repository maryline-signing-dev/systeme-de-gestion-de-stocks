import prisma from "../../config/database";
import type { Prisma } from "../../generated/prisma/client";
import type { StockFlowStatus } from "../../generated/prisma/client";
import type { z } from "zod";
import { createProductSchema, productListSchema, updateProductSchema } from "./product.schema";

type NewProduct = z.infer<typeof createProductSchema>;
type ProductUpdate = z.infer<typeof updateProductSchema>;
type ProductList = z.infer<typeof productListSchema>;
const activeFlow: Prisma.StockFlowWhereInput = { status: { in: ["PLANNED", "IN_PROGRESS"] satisfies StockFlowStatus[] } };

class ProductService {
  async create(data: NewProduct) {
    const { confirmSimilarDesignation, ...productData } = data;
    const similar = await prisma.product.findFirst({ where: { designation: { contains: productData.designation } }, select: { idProduct: true, designation: true } });
    if (similar && !confirmSimilarDesignation) { const error = new Error("SIMILAR_PRODUCT_EXISTS"); Object.assign(error, { similar }); throw error; }
    return prisma.product.create({ data: productData });
  }
  async list(q: ProductList) {
    const where: Prisma.ProductWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.search ? { OR: [{ designation: { contains: q.search } }, { description: { contains: q.search } }] } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.product.findMany({ where, orderBy: { [q.sortBy]: q.sortOrder }, skip: (q.page - 1) * q.limit, take: q.limit }),
      prisma.product.count({ where }),
    ]);
    return { data, pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } };
  }
  get(id: string) { return prisma.product.findUnique({ where: { idProduct: id }, include: { _count: { select: { flows: true } } } }); }
  async update(id: string, data: ProductUpdate) {
    const { confirmSimilarDesignation, ...updateData } = data;
    const current = await prisma.product.findUnique({ where: { idProduct: id }, select: { idProduct: true, status: true } });
    if (!current) throw new Error("PRODUCT_NOT_FOUND");
    if (current.status === "ARCHIVED") throw new Error("PRODUCT_ARCHIVED");
    if (updateData.designation) {
      const similar = await prisma.product.findFirst({ where: { idProduct: { not: id }, designation: { contains: updateData.designation } }, select: { idProduct: true, designation: true } });
      if (similar && !confirmSimilarDesignation) { const error = new Error("SIMILAR_PRODUCT_EXISTS"); Object.assign(error, { similar }); throw error; }
    }
    return prisma.product.update({ where: { idProduct: id }, data: updateData });
  }
  async setStatus(id: string, status: "ACTIVE" | "INACTIVE" | "ARCHIVED") {
    return prisma.$transaction(async tx => {
      const product = await tx.product.findUnique({ where: { idProduct: id } });
      if (!product) throw new Error("PRODUCT_NOT_FOUND");
      if (product.status === "ARCHIVED" && status !== "ACTIVE") throw new Error("PRODUCT_ARCHIVED");
      if (status === "INACTIVE") {
        const pending = await tx.stockFlow.count({ where: { productId: id, ...activeFlow } });
        if (pending) throw new Error("PRODUCT_HAS_OPEN_FLOWS");
      }
      if (status === "ARCHIVED") {
        const pending = await tx.stockFlow.count({ where: { productId: id, ...activeFlow } });
        if (pending) throw new Error("PRODUCT_HAS_OPEN_FLOWS");
      }
      return tx.product.update({ where: { idProduct: id }, data: { status } });
    });
  }
}
export default new ProductService();
