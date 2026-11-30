import pool from "./database.js";

const CAMPOS = {
  usuarios: {
    ultimo_acesso: "TIMESTAMP NULL DEFAULT NULL",
  },
  motoristas: {
    senha: "VARCHAR(255) DEFAULT NULL",
  },
  cadastro: {
    cpf: "VARCHAR(20) DEFAULT NULL",
    nascimento: "DATE DEFAULT NULL",
    cep: "VARCHAR(12) DEFAULT NULL",
    rua: "VARCHAR(150) DEFAULT NULL",
    numero: "VARCHAR(20) DEFAULT NULL",
    bairro: "VARCHAR(100) DEFAULT NULL",
    cidade: "VARCHAR(100) DEFAULT NULL",
    estado: "VARCHAR(50) DEFAULT NULL",
  },
  entregas: {
    endereco_coleta: "VARCHAR(255) DEFAULT NULL",
    data_coleta: "DATE DEFAULT NULL",
    tipo_servico: "VARCHAR(30) DEFAULT NULL",
    tamanho_pacote: "VARCHAR(20) DEFAULT NULL",
    peso_kg: "DECIMAL(8,2) DEFAULT NULL",
    urgencia: "VARCHAR(20) DEFAULT NULL",
    observacoes: "TEXT DEFAULT NULL",
    valor_frete: "DECIMAL(10,2) DEFAULT NULL",
    distancia_km: "DECIMAL(8,1) DEFAULT NULL",
    forma_pagamento: "VARCHAR(20) DEFAULT NULL",
    pago_em: "DATETIME DEFAULT NULL",
    status_antes_cancelamento: "VARCHAR(20) DEFAULT NULL",
  },
};

async function colunaExiste(tabela, coluna) {
  const [[existente]] = await pool.query(
    `SELECT 1 AS existe FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tabela, coluna],
  );
  return Boolean(existente);
}

export async function migrarPortalCliente() {
  // Bases antigas usavam nomes diferentes. Renomear preserva os registros.
  if (!(await colunaExiste("cadastro", "id")) && await colunaExiste("cadastro", "id_cadastro")) {
    await pool.query("ALTER TABLE cadastro RENAME COLUMN id_cadastro TO id");
  }
  if (!(await colunaExiste("entregas", "codigo_rastreio")) && await colunaExiste("entregas", "codigo")) {
    await pool.query("ALTER TABLE entregas RENAME COLUMN codigo TO codigo_rastreio");
  }
  if (!(await colunaExiste("entregas", "endereco_coleta")) && await colunaExiste("entregas", "endereco_origem")) {
    await pool.query("ALTER TABLE entregas RENAME COLUMN endereco_origem TO endereco_coleta");
  }

  for (const [tabela, campos] of Object.entries(CAMPOS)) {
    for (const [coluna, definicao] of Object.entries(campos)) {
      if (!(await colunaExiste(tabela, coluna))) {
        await pool.query(`ALTER TABLE \`${tabela}\` ADD COLUMN \`${coluna}\` ${definicao}`);
      }
    }
  }

  const [[colunaCategoriaCnh]] = await pool.query(
    "SELECT CHARACTER_MAXIMUM_LENGTH AS tamanho FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'motoristas' AND COLUMN_NAME = 'categoria_cnh'",
  );
  if (colunaCategoriaCnh && Number(colunaCategoriaCnh.tamanho) < 40) {
    await pool.query("ALTER TABLE motoristas MODIFY categoria_cnh VARCHAR(40) DEFAULT NULL");
  }

  const [[statusMotorista]] = await pool.query(
    "SELECT COLUMN_TYPE AS tipo FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'motoristas' AND COLUMN_NAME = 'status'",
  );
  if (statusMotorista && statusMotorista.tipo !== "enum('Disponível','Em rota','Indisponível')") {
    // VARCHAR evita truncamento quando a base contém rótulos de versões anteriores.
    await pool.query("ALTER TABLE motoristas MODIFY status VARCHAR(30) NOT NULL DEFAULT 'Disponível'");
    await pool.query(`UPDATE motoristas SET
      situacao = CASE
        WHEN status IN ('Ativo', 'Inativo') THEN status
        ELSE situacao
      END,
      status = CASE
        WHEN status IN ('Disponível', 'Em rota', 'Indisponível') THEN status
        WHEN status IN ('Em Rota', 'A Caminho') THEN 'Em rota'
        ELSE 'Disponível'
      END`);
    await pool.query("ALTER TABLE motoristas MODIFY status ENUM('Disponível', 'Em rota', 'Indisponível') NOT NULL DEFAULT 'Disponível'");
  }

  const [[statusEntrega]] = await pool.query(
    "SELECT COLUMN_TYPE AS tipo FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'entregas' AND COLUMN_NAME = 'status'",
  );
  if (statusEntrega && (!statusEntrega.tipo.includes("Em Rota") || !statusEntrega.tipo.includes("Saiu para Entrega"))) {
    await pool.query("ALTER TABLE entregas MODIFY status ENUM('Pendente', 'Em Rota', 'Saiu para Entrega', 'A Caminho', 'Entregue', 'Cancelado') NOT NULL DEFAULT 'Pendente'");
  }
  await pool.query("UPDATE entregas SET status = 'Saiu para Entrega' WHERE status = 'A Caminho'");

  for (const [tabela, coluna] of [["cadastro", "id"], ["entregas", "codigo_rastreio"], ["entregas", "id_cliente"], ["entregas", "coordenadas_destino"], ["entregas", "previsao"]]) {
    if (!(await colunaExiste(tabela, coluna))) {
      throw new Error(`Schema incompatível: coluna ${tabela}.${coluna} não encontrada.`);
    }
  }
}
