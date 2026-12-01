const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const obrasController = require('../controllers/obrasController');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

// Montado em '/obras' no app.js — rotas aqui são relativas a esse prefixo.
router.use(requireAuth);

router.get('/', capturarErrosAsync(obrasController.getObras));
router.post('/', capturarErrosAsync(obrasController.postCriar));
router.get('/:id', capturarErrosAsync(obrasController.getDetalhe));
router.post('/:id', capturarErrosAsync(obrasController.postAtualizar));
router.post('/:id/excluir', capturarErrosAsync(obrasController.postExcluir));
router.post('/:id/etapas', capturarErrosAsync(obrasController.postCriarEtapa));
router.post('/:id/etapas/:etapaId/status', capturarErrosAsync(obrasController.postAtualizarEtapaStatus));
router.post('/:id/etapas/:etapaId/responsavel', capturarErrosAsync(obrasController.postAtualizarEtapaResponsavel));

module.exports = router;
