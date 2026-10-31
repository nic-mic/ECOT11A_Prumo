const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const requireRole = require('../middlewares/requireRole');
const almoxarifadoController = require('../controllers/almoxarifadoController');

const router = express.Router();

// Montado em '/almoxarifado' no app.js — rotas aqui são relativas a esse
// prefixo. Trabalhador não tem acesso a essa tela (só visualiza nada aqui).
router.use(requireAuth, requireRole('administrador', 'almoxarife'));

router.get('/', almoxarifadoController.getAlmoxarifado);
router.post('/', almoxarifadoController.postCriar);
router.post('/:id', almoxarifadoController.postAtualizar);
router.post('/:id/excluir', almoxarifadoController.postExcluir);
router.post('/:id/movimentacoes', almoxarifadoController.postMovimentacao);

module.exports = router;
