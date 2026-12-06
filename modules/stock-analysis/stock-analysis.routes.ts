import { Router } from "express";
import { authenticate, requirePermission } from "../authentification/auth.middleware";
import controller from "./stock-analysis.controller";

const availability = Router();
availability.use(authenticate, requirePermission("consulter la disponibilité"));
availability.get("/:idProduct", controller.availability.bind(controller));

const rotation = Router();
rotation.use(authenticate, requirePermission("analyser la rotation"));
rotation.get("/:idProduct", controller.rotation.bind(controller));

const ruptures = Router();
ruptures.use(authenticate, requirePermission("consulter les ruptures"));
ruptures.get("/:idProduct", controller.rupture.bind(controller));

export { availability, rotation, ruptures };
