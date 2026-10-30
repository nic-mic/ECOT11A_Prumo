const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.get('/', requireAuth, dashboardController.getDashboard);

// Telas ainda não construídas — só pra sidebar não levar a um 404.
router.get('/perfil', requireAuth, (req, res) => {
  res.render('em-construcao', { paginaAtiva: 'perfil', titulo: 'Perfil' });
});
router.get('/configuracoes', requireAuth, (req, res) => {
  res.render('em-construcao', { paginaAtiva: 'configuracoes', titulo: 'Configurações' });
});

module.exports = router;
