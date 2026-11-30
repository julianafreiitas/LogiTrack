import { Router } from "express";

import {
  atualizarPerfilDoMotorista,
  atualizarStatusDaEntrega,
  exigirMotorista,
  listarEntregasDoMotorista,
  mapaDoMotorista,
  perfilDoMotorista,
  resumoDoMotorista,
} from "../controllers/motoristaPortalController.js";
import { autenticar } from "../middlewares/authMiddleware.js";

const router = Router();

router.use(autenticar);
router.get("/perfil", perfilDoMotorista);
router.put("/perfil", atualizarPerfilDoMotorista);
router.get("/:id/resumo", exigirMotorista, resumoDoMotorista);
router.get("/:id/entregas", exigirMotorista, listarEntregasDoMotorista);
router.get("/:id/mapa", exigirMotorista, mapaDoMotorista);
router.patch("/:id/entregas/:codigo/status", exigirMotorista, atualizarStatusDaEntrega);

export default router;
