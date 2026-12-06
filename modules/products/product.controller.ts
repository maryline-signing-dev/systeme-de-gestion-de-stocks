import type { Request, Response } from "express";
import service from "./product.service";
import { changeProductStatusSchema, createProductSchema, productListSchema, updateProductSchema } from "./product.schema";

function error(res: Response, e: unknown, fallback: string): void {
  if (e instanceof Error) {
    const responses: Record<string, [number, string]> = {
      PRODUCT_NOT_FOUND: [404, "Produit introuvable."], PRODUCT_ARCHIVED: [409, "Un produit archivé ne peut pas être réactivé."],
      PRODUCT_HAS_OPEN_FLOWS: [409, "Le produit comporte des flux planifiés ou en cours."],
      SIMILAR_PRODUCT_EXISTS: [409, "Une désignation similaire existe. Confirmez la création si les deux produits sont distincts."],
    };
    const mapped = responses[e.message]; if (mapped) { res.status(mapped[0]).json({ message: mapped[1] }); return; }
  }
  if (e instanceof Error && e.message === "SIMILAR_PRODUCT_EXISTS") { res.status(409).json({ message: "Une désignation similaire existe. Confirmez la création si les deux produits sont distincts.", similar: (e as Error & { similar?: unknown }).similar }); return; }
  console.error(e); res.status(500).json({ message: fallback });
}
class ProductController {
  async create(req: Request, res: Response) { const p = createProductSchema.safeParse(req.body); if (!p.success) { res.status(400).json({ message: "Données invalides.", errors: p.error.issues }); return; } try { res.status(201).json(await service.create(p.data)); } catch (e) { error(res, e, "Impossible de créer le produit."); } }
  async list(req: Request, res: Response) { const p = productListSchema.safeParse(req.query); if (!p.success) { res.status(400).json({ message: "Paramètres invalides.", errors: p.error.issues }); return; } try { res.json(await service.list(p.data)); } catch (e) { error(res, e, "Impossible de consulter les produits."); } }
  async get(req: Request, res: Response) { try { const item = await service.get(String(req.params.idProduct)); if (!item) { res.status(404).json({ message: "Produit introuvable." }); return; } res.json(item); } catch (e) { error(res, e, "Impossible de consulter le produit."); } }
  async update(req: Request, res: Response) { const p = updateProductSchema.safeParse(req.body); if (!p.success) { res.status(400).json({ message: "Données invalides.", errors: p.error.issues }); return; } try { res.json(await service.update(String(req.params.idProduct), p.data)); } catch (e) { error(res, e, "Impossible de modifier le produit."); } }
  async status(req: Request, res: Response) { const p = changeProductStatusSchema.safeParse(req.body); if (!p.success) { res.status(400).json({ message: "État invalide.", errors: p.error.issues }); return; } try { res.json(await service.setStatus(String(req.params.idProduct), p.data.status)); } catch (e) { error(res, e, "Impossible de modifier l'état du produit."); } }
  async archive(req: Request, res: Response) { try { res.json(await service.setStatus(String(req.params.idProduct), "ARCHIVED")); } catch (e) { error(res, e, "Impossible d'archiver le produit."); } }
  async restore(req: Request, res: Response) { try { res.json(await service.setStatus(String(req.params.idProduct), "ACTIVE")); } catch (e) { error(res, e, "Impossible de réactiver le produit."); } }
}
export default new ProductController();
