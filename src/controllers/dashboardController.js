const obraRepository = require('../repositories/obraRepository');
const materialRepository = require('../repositories/materialRepository');
const usuarioRepository = require('../repositories/usuarioRepository');
const { STATUS_LABEL } = require('../utils/obraStatus');
const { statusMaterial } = require('../utils/materialStatus');
const { construirFatiasPizza } = require('../utils/graficoPizza');

// "Em andamento" pro dashboard junta andamento + atrasada — as duas
// representam obra em execução (uma só está fora do prazo ou sem
// progresso), diferente da aba "Em andamento" da lista de Obras, que é
// só o status exato.
const STATUS_EM_EXECUCAO = ['andamento', 'atrasada'];

// Sem estoque é mais urgente que estoque baixo — Array.sort é estável, então
// dentro de cada grupo a ordem alfabética (já vem de listarTodos) se mantém.
const PRIORIDADE_ALERTA_ESTOQUE = { 'sem-estoque': 0, 'estoque-baixo': 1 };

async function getDashboard(req, res) {
  const [obras, materiais, usuarios] = await Promise.all([
    obraRepository.listarTodas(),
    materialRepository.listarTodos(),
    usuarioRepository.listarTodos(),
  ]);

  const obrasEmExecucao = obras.filter((obra) => STATUS_EM_EXECUCAO.includes(obra.status));

  const materiaisComAlerta = materiais
    .map((material) => ({ ...material, status: statusMaterial(material) }))
    .filter((material) => material.status !== 'ok')
    .sort((a, b) => PRIORIDADE_ALERTA_ESTOQUE[a.status] - PRIORIDADE_ALERTA_ESTOQUE[b.status]);

  const contagemPorStatus = Object.keys(STATUS_LABEL).map((status) => ({
    status,
    rotulo: STATUS_LABEL[status].texto,
    cor: STATUS_LABEL[status].cor,
    quantidade: obras.filter((obra) => obra.status === status).length,
  }));
  const fatiasPizzaObras = construirFatiasPizza(contagemPorStatus);

  res.render('dashboard/index', {
    paginaAtiva: 'dashboard',
    kpis: {
      obrasEmAndamento: obrasEmExecucao.length,
      materiaisComAlerta: materiaisComAlerta.length,
      funcionariosAtivos: usuarios.filter((u) => u.ativo).length,
    },
    obras: obrasEmExecucao.slice(0, 5),
    materiaisComAlerta: materiaisComAlerta.slice(0, 4),
    contagemPorStatus,
    fatiasPizzaObras,
    statusLabel: STATUS_LABEL,
  });
}

module.exports = { getDashboard };
