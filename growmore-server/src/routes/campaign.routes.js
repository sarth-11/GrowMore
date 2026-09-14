const express = require('express');
const { listCampaigns, getCampaign, terminateCampaign } = require('../controllers/campaign.controller');
const { createPledge, listPledges } = require('../controllers/pledge.controller');
const { protect } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { createPledgeRules } = require('../validators/pledge.validator');

const router = express.Router();

router.use(protect);

// Campaigns are created under their startup: POST /startups/:id/campaigns
router.get('/', listCampaigns);
router.get('/:id', getCampaign);
router.patch('/:id/terminate', terminateCampaign);
router.get('/:id/pledges', listPledges);
router.post('/:id/pledges', validate(createPledgeRules), createPledge);

module.exports = router;
