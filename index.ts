import express from "express";
import "dotenv/config";

import userRoutes from "./modules/users/user.routes";
import permissionRoutes from "./modules/permissions/permission.routes";
import roleRoutes from "./modules/roles/role.routes";


const app = express();

const PORT = process.env.PORT ;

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
 * Démarrage du serveur
 */
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});