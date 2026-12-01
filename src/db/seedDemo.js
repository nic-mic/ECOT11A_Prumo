// Dados de demonstração: popula o banco com obras, etapas, materiais,
// movimentações e funcionários fictícios, cobrindo todos os estados que o
// sistema exibe (os 4 status de obra, estoque ok/baixo/zerado, usuário
// inativo). Serve para apresentar o MVP e tirar prints sem cadastrar tudo à
// mão. Só roda em banco sem obras nem materiais — nunca duplica nem mistura
// com dados reais. Datas são relativas ao dia da execução, para que prazos e
// atrasos continuem coerentes.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./pool');

const SENHA_DEMO = process.env.SEED_DEMO_SENHA || 'prumo2026';

const FUNCIONARIOS = [
  { chave: 'carla', nome: 'Carla Mendes', email: 'carla@prumo.local', perfil: 'almoxarife', admissao: -900 },
  { chave: 'joao', nome: 'João Batista', email: 'joao@prumo.local', perfil: 'trabalhador', admissao: -1500 },
  { chave: 'marcos', nome: 'Marcos Lima', email: 'marcos@prumo.local', perfil: 'trabalhador', admissao: -400 },
  { chave: 'ana', nome: 'Ana Ribeiro', email: 'ana@prumo.local', perfil: 'trabalhador', admissao: -210 },
  { chave: 'pedro', nome: 'Pedro Alves', email: 'pedro@prumo.local', perfil: 'trabalhador', admissao: -700, ativo: false },
];

// inicio/fim em dias relativos a hoje. Etapas: [nome, peso %, status, responsável].
const OBRAS = [
  {
    chave: 'acacias',
    nome: 'Residencial Jardim das Acácias',
    endereco: 'Rua das Acácias, 120',
    cidade: 'Itajubá',
    estado: 'MG',
    status: 'andamento',
    inicio: -150,
    fim: 120,
    anotacoes: 'Condomínio com 12 casas. Entrega prevista em duas fases.',
    etapas: [
      ['Fundação', 20, 'concluida', 'joao'],
      ['Estrutura', 30, 'concluida', 'marcos'],
      ['Alvenaria', 25, 'andamento', 'joao'],
      ['Acabamento', 25, 'pendente', 'ana'],
    ],
  },
  {
    chave: 'galpao',
    nome: 'Galpão Logístico BR-459',
    endereco: 'Rodovia BR-459, km 112',
    cidade: 'Itajubá',
    estado: 'MG',
    status: 'atrasada',
    inicio: -240,
    fim: -20,
    anotacoes: 'Atraso na entrega da estrutura metálica pelo fornecedor.',
    etapas: [
      ['Terraplenagem', 15, 'concluida', 'marcos'],
      ['Fundação', 25, 'andamento', 'marcos'],
      ['Estrutura metálica', 40, 'pendente', null],
      ['Cobertura', 20, 'pendente', null],
    ],
  },
  {
    chave: 'escola',
    nome: 'Reforma Escola Municipal Sete de Setembro',
    endereco: 'Av. Sete de Setembro, 455',
    cidade: 'Piranguinho',
    estado: 'MG',
    status: 'concluida',
    inicio: -300,
    fim: -45,
    anotacoes: 'Reforma de telhado, elétrica e pintura. Obra entregue.',
    etapas: [
      ['Demolição', 10, 'concluida', 'joao'],
      ['Telhado', 35, 'concluida', 'marcos'],
      ['Instalações elétricas', 30, 'concluida', 'ana'],
      ['Pintura', 25, 'concluida', 'ana'],
    ],
  },
  {
    chave: 'clinica',
    nome: 'Clínica Bem-Estar',
    endereco: 'Rua Coronel Rennó, 870',
    cidade: 'Itajubá',
    estado: 'MG',
    status: 'andamento',
    inicio: -60,
    fim: 200,
    anotacoes: null,
    etapas: [
      ['Fundação', 30, 'andamento', 'joao'],
      ['Estrutura', 40, 'pendente', 'marcos'],
      ['Acabamento', 30, 'pendente', 'ana'],
    ],
  },
  {
    chave: 'centro',
    nome: 'Edifício Comercial Centro',
    endereco: 'Praça Theodomiro Santiago, 30',
    cidade: 'Pouso Alegre',
    estado: 'MG',
    status: 'planejada',
    inicio: 30,
    fim: 540,
    anotacoes: 'Aguardando aprovação do projeto na prefeitura.',
    etapas: [],
  },
];

// quantidade x mínimo define o status: ok, estoque baixo (abaixo do mínimo) ou sem estoque.
const MATERIAIS = [
  { chave: 'cimento', codigo: 'CIM-001', nome: 'Cimento CP-II 50kg', categoria: 'Básicos', unidade: 'saco', quantidade: 180, minimo: 60 },
  { chave: 'areia', codigo: 'ARE-001', nome: 'Areia média', categoria: 'Agregados', unidade: 'm³', quantidade: 12, minimo: 15 },
  { chave: 'brita', codigo: 'BRI-001', nome: 'Brita 1', categoria: 'Agregados', unidade: 'm³', quantidade: 25, minimo: 10 },
  { chave: 'tijolo', codigo: 'TIJ-001', nome: 'Tijolo cerâmico 9 furos', categoria: 'Alvenaria', unidade: 'milheiro', quantidade: 8, minimo: 5 },
  { chave: 'vergalhao', codigo: 'VER-010', nome: 'Vergalhão CA-50 10mm', categoria: 'Aço', unidade: 'barra', quantidade: 0, minimo: 40 },
  { chave: 'arame', codigo: 'ARA-001', nome: 'Arame recozido 18', categoria: 'Aço', unidade: 'kg', quantidade: 35, minimo: 20 },
  { chave: 'telha', codigo: 'TEL-001', nome: 'Telha de fibrocimento 2,44m', categoria: 'Cobertura', unidade: 'unidade', quantidade: 14, minimo: 30 },
  { chave: 'cabo', codigo: 'ELE-025', nome: 'Cabo flexível 2,5mm²', categoria: 'Elétrica', unidade: 'rolo', quantidade: 22, minimo: 8 },
  { chave: 'tinta', codigo: 'TIN-001', nome: 'Tinta acrílica branca 18L', categoria: 'Acabamento', unidade: 'lata', quantidade: 0, minimo: 6 },
  { chave: 'argamassa', codigo: 'ARG-001', nome: 'Argamassa AC-II 20kg', categoria: 'Acabamento', unidade: 'saco', quantidade: 64, minimo: 25 },
];

// [material, tipo, quantidade, obra (só saída), dias atrás]
const MOVIMENTACOES = [
  ['cimento', 'entrada', 200, null, 40],
  ['cimento', 'saida', 45, 'acacias', 32],
  ['areia', 'entrada', 30, null, 38],
  ['areia', 'saida', 18, 'acacias', 25],
  ['vergalhao', 'entrada', 120, null, 60],
  ['vergalhao', 'saida', 70, 'galpao', 50],
  ['vergalhao', 'saida', 50, 'acacias', 21],
  ['tinta', 'entrada', 20, null, 90],
  ['tinta', 'saida', 20, 'escola', 55],
  ['telha', 'saida', 26, 'escola', 70],
  ['cabo', 'saida', 6, 'clinica', 9],
  ['argamassa', 'entrada', 40, null, 6],
  ['tijolo', 'saida', 4, 'acacias', 3],
];

// 'YYYY-MM-DD' no calendário local (toISOString converteria para UTC e, à
// noite no Brasil, já cairia no dia seguinte).
function diasAPartirDeHoje(dias) {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  const doisDigitos = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

async function bancoJaTemDados(cliente) {
  const { rows } = await cliente.query(
    'SELECT (SELECT COUNT(*) FROM obras) + (SELECT COUNT(*) FROM materiais) AS total'
  );
  return Number(rows[0].total) > 0;
}

async function inserirFuncionarios(cliente) {
  const senhaHash = await bcrypt.hash(SENHA_DEMO, 10);
  const ids = {};

  for (const f of FUNCIONARIOS) {
    const { rows } = await cliente.query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil, ativo, data_admissao)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
      [f.nome, f.email, senhaHash, f.perfil, f.ativo !== false, diasAPartirDeHoje(f.admissao)]
    );
    ids[f.chave] = rows[0].id;
  }
  return ids;
}

async function inserirObras(cliente, idsFuncionarios) {
  const ids = {};

  for (const o of OBRAS) {
    const { rows } = await cliente.query(
      `INSERT INTO obras (nome, endereco, cidade, estado, anotacoes, status, data_inicio, data_fim)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [o.nome, o.endereco, o.cidade, o.estado, o.anotacoes, o.status, diasAPartirDeHoje(o.inicio), diasAPartirDeHoje(o.fim)]
    );
    ids[o.chave] = rows[0].id;

    for (const [nome, percentual, status, responsavel] of o.etapas) {
      await cliente.query(
        'INSERT INTO etapas (obra_id, nome, percentual, status, responsavel_id) VALUES ($1, $2, $3, $4, $5)',
        [ids[o.chave], nome, percentual, status, responsavel ? idsFuncionarios[responsavel] : null]
      );
    }
  }
  return ids;
}

async function inserirMateriais(cliente) {
  const ids = {};

  for (const m of MATERIAIS) {
    const { rows } = await cliente.query(
      `INSERT INTO materiais (codigo, nome, categoria, unidade, quantidade, quantidade_minima)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [m.codigo, m.nome, m.categoria, m.unidade, m.quantidade, m.minimo]
    );
    ids[m.chave] = rows[0].id;
  }
  return ids;
}

async function inserirMovimentacoes(cliente, { materiais, obras, almoxarifeId }) {
  for (const [material, tipo, quantidade, obra, diasAtras] of MOVIMENTACOES) {
    await cliente.query(
      `INSERT INTO movimentacoes_estoque (material_id, usuario_id, obra_id, tipo, quantidade, criado_em)
       VALUES ($1, $2, $3, $4, $5, now() - make_interval(days => $6))`,
      [materiais[material], almoxarifeId, obra ? obras[obra] : null, tipo, quantidade, diasAtras]
    );
  }
}

async function seedDemo() {
  const cliente = await pool.connect();

  try {
    if (await bancoJaTemDados(cliente)) {
      console.log('O banco já tem obras ou materiais cadastrados — dados de demonstração não foram inseridos.');
      return;
    }

    await cliente.query('BEGIN');
    const funcionarios = await inserirFuncionarios(cliente);
    const obras = await inserirObras(cliente, funcionarios);
    const materiais = await inserirMateriais(cliente);
    await inserirMovimentacoes(cliente, { materiais, obras, almoxarifeId: funcionarios.carla });
    await cliente.query('COMMIT');

    console.log(
      `Dados de demonstração inseridos: ${FUNCIONARIOS.length} funcionários, ${OBRAS.length} obras, ` +
        `${MATERIAIS.length} materiais e ${MOVIMENTACOES.length} movimentações.`
    );
    console.log(`Senha de todos os funcionários de demonstração: ${SENHA_DEMO}`);
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
    await pool.end();
  }
}

seedDemo().catch((erro) => {
  console.error('Erro ao inserir dados de demonstração:', erro);
  process.exitCode = 1;
});
