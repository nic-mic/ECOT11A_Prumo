const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const dashboardController = require('../controllers/dashboardController');
const configuracoesController = require('../controllers/configuracoesController');

const router = express.Router();

router.get('/', requireAuth, dashboardController.getDashboard);
router.get('/configuracoes', requireAuth, configuracoesController.getConfiguracoes);

module.exports = router;
