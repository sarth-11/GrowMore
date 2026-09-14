const express = require('express');
const {
  createStartup,
  listMyStartups,
  getStartup,
  updateStartup,
  createStartupCampaign,
} = require('../controllers/startup.controller');
const { protect } = require('../middleware/auth.middleware');
const { loadStartup, requireStartupRole } = require('../middleware/startup.middleware');
const validate = require('../middleware/validate.middleware');
const { createStartupRules, updateStartupRules } = require('../validators/startup.validator');
const { createCampaignRules } = require('../validators/campaign.validator');

const router = express.Router();

router.use(protect);

router.post('/', validate(createStartupRules), createStartup);
router.get('/mine', listMyStartups);
router.get('/:id', loadStartup, getStartup);
router.patch('/:id', loadStartup, requireStartupRole('owner'), validate(updateStartupRules), updateStartup);
router.post(
  '/:id/campaigns',
  loadStartup,
  requireStartupRole('owner'),
  validate(createCampaignRules),
  createStartupCampaign
);

module.exports = router;
