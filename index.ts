import express from "express";
import "dotenv/config";

import userRoutes from "./modules/users/user.routes";
import permissionRoutes from "./modules/permissions/permission.routes";
import roleRoutes from "./modules/roles/role.routes";
import authRoutes from "./modules/authentification/auth.routes";
import productRoutes from "./modules/products/product.routes";
import flowRoutes from "./modules/flows/flow.routes";
import { availability, rotation, ruptures } from "./modules/stock-analysis/stock-analysis.routes";

const app = express();

const PORT = process.env.PORT || 3000;

/**
 * Middleware permettant à Express de comprendre les requêtes contenant du JSON.
 */
app.use(express.json());

/**
 * Routes du module User
 */
app.use("/users", userRoutes);

/**
 * Routes du module Permission
 */
app.use("/permissions", permissionRoutes);

/**
 * Routes du module Role
 */
app.use("/roles", roleRoutes);

/**
 * Routes du module Authentification
 */
app.use("/auth", authRoutes);
app.use("/products", productRoutes);
app.use("/flows", flowRoutes);
app.use("/availability", availability);
app.use("/rotation", rotation);
app.use("/ruptures", ruptures);

/**
 * Démarrage du serveur
 */
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
