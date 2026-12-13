const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const requireRole = require('../middlewares/requireRole');
const almoxarifadoController = require('../controllers/almoxarifadoController');
const validarId = require('../middlewares/validarId');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

// Montado em '/almoxarifado' no app.js — rotas aqui são relativas a esse
// prefixo. Trabalhador não tem acesso a essa tela (só visualiza nada aqui).
router.use(requireAuth, requireRole('administrador', 'almoxarife'));
router.param('id', validarId);

router.get('/', capturarErrosAsync(almoxarifadoController.getAlmoxarifado));
router.post('/', capturarErrosAsync(almoxarifadoController.postCriar));
router.post('/:id', capturarErrosAsync(almoxarifadoController.postAtualizar));
router.post('/:id/excluir', capturarErrosAsync(almoxarifadoController.postExcluir));
router.post('/:id/movimentacoes', capturarErrosAsync(almoxarifadoController.postMovimentacao));

module.exports = router;
