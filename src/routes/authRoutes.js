const express = require('express');
const authController = require('../controllers/authController');

const router = express.Router();

router.get('/login', authController.getLogin);
router.post('/login', authController.postLogin);
router.get('/cadastro', (req, res) => res.redirect('/login?modo=cadastro'));
router.post('/cadastro', authController.postCadastro);
router.post('/logout', authController.postLogout);

module.exports = router;
