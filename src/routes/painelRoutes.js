const express = require('express');

const requireAuth = require('../middlewares/requireAuth');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.get('/', requireAuth, dashboardController.getDashboard);

module.exports = router;
