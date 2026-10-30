const express = require('express');

const definicaoSenhaController = require('../controllers/definicaoSenhaController');

const router = express.Router();

// Público de propósito: quem clica no link ainda não tem conta utilizável.
router.get('/definir-senha/:token', definicaoSenhaController.getDefinirSenha);
router.post('/definir-senha/:token', definicaoSenhaController.postDefinirSenha);

module.exports = router;
