const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const requireRole = require('../middlewares/requireRole');
const usuariosController = require('../controllers/usuariosController');

const router = express.Router();

// Importante: este router é montado em '/usuarios' no app.js (não em '/').
// Se fosse montado em '/', esse router.use() sem caminho interceptaria
// TODA requisição do app (até '/', '/obras'...), não só as de usuário —
// foi exatamente isso que aconteceu antes dessa correção.
router.use(requireAuth, requireRole('administrador'));

router.get('/', usuariosController.getUsuarios);
router.post('/', usuariosController.postCriar);
router.get('/:id/editar', usuariosController.getEditar);
router.post('/:id', usuariosController.postAtualizar);
router.post('/:id/situacao', usuariosController.postAlternarSituacao);

module.exports = router;
