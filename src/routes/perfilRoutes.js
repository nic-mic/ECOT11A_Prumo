const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const uploadFoto = require('../middlewares/upload');
const perfilController = require('../controllers/perfilController');

const router = express.Router();

// Montado em '/perfil' no app.js — qualquer perfil autenticado acessa a
// própria conta, sem restrição de papel.
router.use(requireAuth);

router.get('/', perfilController.getPerfil);
router.post('/', perfilController.postAtualizarDados);
router.post('/senha', perfilController.postTrocarSenha);
router.post('/foto', uploadFoto, perfilController.postFoto);

module.exports = router;
