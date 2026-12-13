const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const requireRole = require('../middlewares/requireRole');
const usuariosController = require('../controllers/usuariosController');
const validarId = require('../middlewares/validarId');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

// Importante: este router é montado em '/usuarios' no app.js (não em '/').
// Se fosse montado em '/', esse router.use() sem caminho interceptaria
// TODA requisição do app (até '/', '/obras'...), não só as de usuário —
// foi exatamente isso que aconteceu antes dessa correção.
router.use(requireAuth, requireRole('administrador'));
router.param('id', validarId);

router.get('/', capturarErrosAsync(usuariosController.getUsuarios));
router.post('/', capturarErrosAsync(usuariosController.postCriar));
router.get('/:id/editar', capturarErrosAsync(usuariosController.getEditar));
router.post('/:id', capturarErrosAsync(usuariosController.postAtualizar));
router.post('/:id/situacao', capturarErrosAsync(usuariosController.postAlternarSituacao));
router.post('/:id/link-ativacao', capturarErrosAsync(usuariosController.postNovoLink));

module.exports = router;
