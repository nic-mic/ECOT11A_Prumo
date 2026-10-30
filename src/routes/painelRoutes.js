const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const requireRole = require('../middlewares/requireRole');
const dashboardController = require('../controllers/dashboardController');
const obrasController = require('../controllers/obrasController');
const almoxarifadoController = require('../controllers/almoxarifadoController');
const usuariosController = require('../controllers/usuariosController');

const router = express.Router();

router.get('/', requireAuth, dashboardController.getDashboard);
router.get('/obras', requireAuth, obrasController.getObras);
router.get('/almoxarifado', requireAuth, requireRole('administrador', 'almoxarife'), almoxarifadoController.getAlmoxarifado);
router.get('/usuarios', requireAuth, requireRole('administrador'), usuariosController.getUsuarios);

// Telas ainda não construídas — só pra sidebar não levar a um 404.
router.get('/perfil', requireAuth, (req, res) => {
  res.render('em-construcao', { paginaAtiva: 'perfil', titulo: 'Perfil' });
});
router.get('/configuracoes', requireAuth, (req, res) => {
  res.render('em-construcao', { paginaAtiva: 'configuracoes', titulo: 'Configurações' });
});

module.exports = router;
