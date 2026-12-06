import type { Request, Response } from "express";
import analysis from "./stock-analysis.service";
import { availabilityQuerySchema, rotationQuerySchema, ruptureQuerySchema } from "./stock-analysis.schema";

function handleError(res: Response, error: unknown, fallback: string): void {
  if (error instanceof Error && error.message === "PRODUCT_NOT_FOUND") { res.status(404).json({ message: "Produit introuvable." }); return; }
  console.error(error); res.status(500).json({ message: fallback });
}
class StockAnalysisController {
  async availability(req: Request, res: Response): Promise<void> {
    const parsed = availabilityQuerySchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ message: "Date cible invalide.", errors: parsed.error.issues }); return; }
    try { res.status(200).json(await analysis.availability(String(req.params.idProduct), parsed.data.at)); }
    catch (error) { handleError(res, error, "Impossible de calculer la disponibilité."); }
  }
  async rotation(req: Request, res: Response): Promise<void> {
    const parsed = rotationQuerySchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ message: "Paramètres de rotation invalides.", errors: parsed.error.issues }); return; }
    try { res.status(200).json(await analysis.rotation(String(req.params.idProduct), parsed.data)); }
    catch (error) { handleError(res, error, "Impossible d'analyser la rotation."); }
  }
  async rupture(req: Request, res: Response): Promise<void> {
    const parsed = ruptureQuerySchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ message: "Paramètres d'analyse invalides.", errors: parsed.error.issues }); return; }
    try { res.status(200).json(await analysis.rupture(String(req.params.idProduct), parsed.data)); }
    catch (error) { handleError(res, error, "Impossible d'analyser le risque de rupture."); }
  }
}
export default new StockAnalysisController();
