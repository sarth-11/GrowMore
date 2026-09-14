const express = require('express');
const { getInsights } = require('../controllers/insights.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/', getInsights);

module.exports = router;
