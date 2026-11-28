import { Router } from "express";
import {
  criarAdministrador,
  excluirAdministrador,
  listarAdministradores,
  listarClientes,
  obterResumo,
  obterSolicitacaoCliente,
} from "../controllers/usuariosController.js";
import { autenticar } from "../middlewares/authMiddleware.js";

const router = Router();

router.get("/resumo", obterResumo);

router.get("/clientes", listarClientes);
router.get("/clientes/:id/solicitacao", obterSolicitacaoCliente);

router.get("/administradores", listarAdministradores);
router.post("/administradores", criarAdministrador);
router.delete("/administradores/:id", autenticar, excluirAdministrador);

export default router;
