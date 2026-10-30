const { obras, materiais, statusMaterial, usuariosMock } = require('../mocks/dadosMocados');
const { STATUS_LABEL } = require('../utils/obraStatus');

function getDashboard(req, res) {
  const obrasEmAndamento = obras.filter((obra) => obra.status !== 'planejada');
  const materiaisComAlerta = materiais
    .map((material) => ({ ...material, status: statusMaterial(material) }))
    .filter((material) => material.status !== 'ok');

  const contagemPorStatus = Object.keys(STATUS_LABEL).map((status) => ({
    status,
    rotulo: STATUS_LABEL[status].texto,
    quantidade: obras.filter((obra) => obra.status === status).length,
  }));
  const maiorContagem = Math.max(...contagemPorStatus.map((c) => c.quantidade), 1);

  res.render('dashboard/index', {
    paginaAtiva: 'dashboard',
    kpis: {
      obrasEmAndamento: obrasEmAndamento.length,
      materiaisComAlerta: materiaisComAlerta.length,
      obrasAtrasadas: obras.filter((o) => o.status === 'atrasada').length,
      obrasPlanejadas: obras.filter((o) => o.status === 'planejada').length,
      usuariosCadastrados: usuariosMock.length,
      usuariosBloqueados: usuariosMock.filter((u) => u.situacao === 'bloqueado').length,
    },
    obras: obrasEmAndamento.slice(0, 5),
    materiaisComAlerta: materiaisComAlerta.slice(0, 4),
    contagemPorStatus,
    maiorContagem,
    statusLabel: STATUS_LABEL,
  });
}

module.exports = { getDashboard };
