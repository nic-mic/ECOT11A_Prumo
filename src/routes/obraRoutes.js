const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const requireRole = require('../middlewares/requireRole');
const { PERMISSOES } = require('../utils/permissoes');
const obrasController = require('../controllers/obrasController');
const validarId = require('../middlewares/validarId');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

// Montado em '/obras' no app.js — rotas aqui são relativas a esse prefixo.
// Consultar é para todos os perfis; alterar segue utils/permissoes.js.
const gerenciar = requireRole(...PERMISSOES.gerenciarObras);
const atualizarStatusEtapa = requireRole(...PERMISSOES.atualizarStatusEtapa);

router.use(requireAuth);
router.param('id', validarId);
router.param('etapaId', validarId);

router.get('/', capturarErrosAsync(obrasController.getObras));
router.get('/:id', capturarErrosAsync(obrasController.getDetalhe));

router.post('/', gerenciar, capturarErrosAsync(obrasController.postCriar));
router.post('/:id', gerenciar, capturarErrosAsync(obrasController.postAtualizar));
router.post('/:id/excluir', gerenciar, capturarErrosAsync(obrasController.postExcluir));
router.post('/:id/etapas', gerenciar, capturarErrosAsync(obrasController.postCriarEtapa));
router.post('/:id/etapas/:etapaId', gerenciar, capturarErrosAsync(obrasController.postEditarEtapa));
router.post('/:id/etapas/:etapaId/excluir', gerenciar, capturarErrosAsync(obrasController.postExcluirEtapa));
router.post('/:id/etapas/:etapaId/responsavel', gerenciar, capturarErrosAsync(obrasController.postAtualizarEtapaResponsavel));
router.post('/:id/etapas/:etapaId/status', atualizarStatusEtapa, capturarErrosAsync(obrasController.postAtualizarEtapaStatus));

module.exports = router;
