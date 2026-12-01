const express = require('express');

const definicaoSenhaController = require('../controllers/definicaoSenhaController');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

// Público de propósito: quem clica no link ainda não tem conta utilizável.
router.get('/definir-senha/:token', capturarErrosAsync(definicaoSenhaController.getDefinirSenha));
router.post('/definir-senha/:token', capturarErrosAsync(definicaoSenhaController.postDefinirSenha));

module.exports = router;
