const { materiais, statusMaterial } = require('../mocks/dadosMocados');

const STATUS_LABEL = {
  ok: { texto: 'Estoque ok', classe: 'etiqueta-sucesso' },
  'estoque-baixo': { texto: 'Estoque baixo', classe: 'etiqueta-atencao' },
  'sem-estoque': { texto: 'Sem estoque', classe: 'etiqueta-erro' },
};

function getAlmoxarifado(req, res) {
  const materiaisComStatus = materiais.map((material) => ({ ...material, status: statusMaterial(material) }));

  res.render('almoxarifado/index', {
    paginaAtiva: 'almoxarifado',
    materiais: materiaisComStatus,
    statusLabel: STATUS_LABEL,
    totais: {
      cadastrados: materiais.length,
      estoqueBaixo: materiaisComStatus.filter((m) => m.status === 'estoque-baixo').length,
      semEstoque: materiaisComStatus.filter((m) => m.status === 'sem-estoque').length,
    },
  });
}

module.exports = { getAlmoxarifado };
