const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const obrasController = require('../controllers/obrasController');

const router = express.Router();

// Montado em '/obras' no app.js — rotas aqui são relativas a esse prefixo.
router.use(requireAuth);

router.get('/', obrasController.getObras);
router.post('/', obrasController.postCriar);
router.get('/:id', obrasController.getDetalhe);
router.post('/:id', obrasController.postAtualizar);
router.post('/:id/excluir', obrasController.postExcluir);
router.post('/:id/etapas', obrasController.postCriarEtapa);
router.post('/:id/etapas/:etapaId/status', obrasController.postAtualizarEtapaStatus);
router.post('/:id/etapas/:etapaId/responsavel', obrasController.postAtualizarEtapaResponsavel);

module.exports = router;
