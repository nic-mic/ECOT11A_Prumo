const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const dashboardController = require('../controllers/dashboardController');
const { capturarErrosAsync } = require('../middlewares/tratarErros');

const router = express.Router();

router.get('/', requireAuth, capturarErrosAsync(dashboardController.getDashboard));

module.exports = router;
