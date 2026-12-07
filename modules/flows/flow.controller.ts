import type { Request, Response } from "express";
import service from "./flow.service";
import { createFlowSchema, flowListSchema, transitionFlowSchema, updateFlowSchema } from "./flow.schema";
import { normalizeConsultationQuery } from "../common/consultation/consultation.schema";
function fail(res: Response, e: unknown, fallback: string) {
  if (e instanceof Error) {
    const map: Record<string, [number, string]> = { PRODUCT_NOT_FOUND: [404, "Produit introuvable."], FLOW_NOT_FOUND: [404, "Flux introuvable."], PRODUCT_INACTIVE: [409, "Un flux exige un produit actif."], FLOW_DIRECTION_DISABLED: [409, "Ce type de flux est désactivé pour le produit."], FLOW_NOT_EDITABLE: [409, "Seul un flux planifié peut être modifié."], FLOW_TRANSITION_INVALID: [409, "Transition d'état impossible."], FLOW_DATE_IN_FUTURE: [409, "Un flux daté dans le futur ne peut pas être marqué comme réalisé."], };
    const x = map[e.message]; if (x) { res.status(x[0]).json({ message: x[1] }); return; }
  }
  console.error(e); res.status(500).json({ message: fallback });
}
class FlowController {
  async create(req: Request, res: Response) { const p = createFlowSchema.safeParse(req.body); if (!p.success) { res.status(400).json({ message: "Données invalides.", errors: p.error.issues }); return; } try { res.status(201).json(await service.create(p.data)); } catch (e) { fail(res, e, "Impossible de créer le flux."); } }
  async list(req: Request, res: Response) { const p = flowListSchema.safeParse(normalizeConsultationQuery(req.query)); if (!p.success) { res.status(400).json({ message: "Paramètres invalides.", errors: p.error.issues }); return; } try { res.json(await service.list(p.data)); } catch (e) { fail(res, e, "Impossible de consulter les flux."); } }
  async get(req: Request, res: Response) { try { const item = await service.get(String(req.params.idFlow)); if (!item) { res.status(404).json({ message: "Flux introuvable." }); return; } res.json(item); } catch (e) { fail(res, e, "Impossible de consulter le flux."); } }
  async update(req: Request, res: Response) { const p = updateFlowSchema.safeParse(req.body); if (!p.success) { res.status(400).json({ message: "Données invalides.", errors: p.error.issues }); return; } try { res.json(await service.update(String(req.params.idFlow), p.data)); } catch (e) { fail(res, e, "Impossible de modifier le flux."); } }
  async transition(req: Request, res: Response) { const p = transitionFlowSchema.safeParse(req.body); if (!p.success) { res.status(400).json({ message: "État invalide.", errors: p.error.issues }); return; } try { res.json(await service.transition(String(req.params.idFlow), p.data.status)); } catch (e) { fail(res, e, "Impossible de modifier l'état du flux."); } }
  async cancel(req: Request, res: Response) { try { res.json(await service.transition(String(req.params.idFlow), "CANCELLED")); } catch (e) { fail(res, e, "Impossible d'annuler le flux."); } }
}
export default new FlowController();
