const express = require('express');
const authController = require('../controllers/authController');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

router.get('/login', capturarErrosAsync(authController.getLogin));
router.post('/login', capturarErrosAsync(authController.postLogin));
router.get('/cadastro', (req, res) => res.redirect('/login?modo=cadastro'));
router.post('/cadastro', capturarErrosAsync(authController.postCadastro));
router.post('/logout', capturarErrosAsync(authController.postLogout));

module.exports = router;
