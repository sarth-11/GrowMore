const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./auth.routes');
const campaignRoutes = require('./campaign.routes');
const startupRoutes = require('./startup.routes');
const insightsRoutes = require('./insights.routes');

const router = express.Router();

router.get('/health', (req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];

  res.status(200).json({
    success: true,
    message: 'GrowMore API is running',
    data: {
      uptime: Math.round(process.uptime()),
      database: states[mongoose.connection.readyState] || 'unknown',
    },
  });
});

router.use('/auth', authRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/startups', startupRoutes);
router.use('/insights', insightsRoutes);

module.exports = router;
