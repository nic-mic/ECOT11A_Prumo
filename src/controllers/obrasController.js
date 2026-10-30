const { obras } = require('../mocks/dadosMocados');
const { STATUS_LABEL } = require('../utils/obraStatus');

function getObras(req, res) {
  res.render('obras/index', {
    paginaAtiva: 'obras',
    obras,
    statusLabel: STATUS_LABEL,
    totais: {
      todas: obras.length,
      andamento: obras.filter((o) => ['andamento', 'atencao', 'atrasada'].includes(o.status)).length,
      planejadas: obras.filter((o) => o.status === 'planejada').length,
      atrasadas: obras.filter((o) => o.status === 'atrasada').length,
    },
  });
}

module.exports = { getObras };
