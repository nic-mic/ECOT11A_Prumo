const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const uploadFoto = require('../middlewares/upload');
const perfilController = require('../controllers/perfilController');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

// Montado em '/perfil' no app.js — qualquer perfil autenticado acessa a
// própria conta, sem restrição de papel.
router.use(requireAuth);

router.get('/', capturarErrosAsync(perfilController.getPerfil));
router.post('/', capturarErrosAsync(perfilController.postAtualizarDados));
router.post('/senha', capturarErrosAsync(perfilController.postTrocarSenha));
router.post('/foto', uploadFoto, capturarErrosAsync(perfilController.postFoto));

module.exports = router;
