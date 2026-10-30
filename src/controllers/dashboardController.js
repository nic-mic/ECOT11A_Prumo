const { obras, materiais, statusMaterial } = require('../mocks/dadosMocados');
const { STATUS_LABEL } = require('../utils/obraStatus');
const { construirFatiasPizza } = require('../utils/graficoPizza');
const usuarioRepository = require('../repositories/usuarioRepository');

async function getDashboard(req, res) {
  const obrasEmAndamento = obras.filter((obra) => obra.status !== 'planejada');
  const materiaisComAlerta = materiais
    .map((material) => ({ ...material, status: statusMaterial(material) }))
    .filter((material) => material.status !== 'ok');

  const contagemPorStatus = Object.keys(STATUS_LABEL).map((status) => ({
    status,
    rotulo: STATUS_LABEL[status].texto,
    cor: STATUS_LABEL[status].cor,
    quantidade: obras.filter((obra) => obra.status === status).length,
  }));
  const fatiasPizzaObras = construirFatiasPizza(contagemPorStatus);

  // Obras/estoque ainda são mocados; usuários já vêm do banco de verdade.
  const usuarios = await usuarioRepository.listarTodos();

  res.render('dashboard/index', {
    paginaAtiva: 'dashboard',
    kpis: {
      obrasEmAndamento: obrasEmAndamento.length,
      materiaisComAlerta: materiaisComAlerta.length,
      funcionariosAtivos: usuarios.filter((u) => u.ativo).length,
    },
    obras: obrasEmAndamento.slice(0, 5),
    materiaisComAlerta: materiaisComAlerta.slice(0, 4),
    contagemPorStatus,
    fatiasPizzaObras,
    statusLabel: STATUS_LABEL,
  });
}

module.exports = { getDashboard };
