const Campaign = require('../models/campaign.model');
const Startup = require('../models/startup.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { liveCampaignFilter } = require('../utils/liveCampaign');

const TERMINAL_STATUSES = ['successful', 'failed', 'cancelled'];
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const STARTUP_FIELDS = 'name tagline';

// $elemMatch makes the user and the role match the same member entry.
const isStartupOwner = (startupId, userId) =>
  Startup.exists({ _id: startupId, members: { $elemMatch: { user: userId, role: 'owner' } } });

const listCampaigns = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(req.query.limit) || DEFAULT_LIMIT));

  // ?live=true is what the investor dashboard asks for: still active and still
  // before its deadline.
  let filter = {};

  if (req.query.live === 'true') {
    filter = liveCampaignFilter();
  } else if (req.query.status) {
    filter = { status: req.query.status };
  }

  const [campaigns, total] = await Promise.all([
    Campaign.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('startup', STARTUP_FIELDS),
    Campaign.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    message: 'Campaigns retrieved successfully',
    data: {
      campaigns,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      total,
    },
  });
});

const getCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);

  if (!campaign) {
    throw ApiError.notFound('Campaign not found');
  }

  const isOwner = await isStartupOwner(campaign.startup, req.user._id);
  await campaign.populate('startup', STARTUP_FIELDS);

  return res.status(200).json({
    success: true,
    message: 'Campaign retrieved successfully',
    data: {
      campaign,
      viewer: {
        isOwner: Boolean(isOwner),
        hasBacked: req.user.backedCampaigns.some((id) => id.equals(campaign._id)),
      },
    },
  });
});

const terminateCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);

  if (!campaign) {
    throw ApiError.notFound('Campaign not found');
  }

  if (!(await isStartupOwner(campaign.startup, req.user._id))) {
    throw ApiError.forbidden('Only the startup owner can terminate this campaign');
  }

  if (TERMINAL_STATUSES.includes(campaign.status)) {
    throw ApiError.badRequest(`This campaign is already ${campaign.status}`);
  }

  campaign.status = 'cancelled';
  await campaign.save({ validateModifiedOnly: true });
  await campaign.populate('startup', STARTUP_FIELDS);

  return res.status(200).json({
    success: true,
    message: 'Campaign terminated successfully',
    data: { campaign },
  });
});

module.exports = { listCampaigns, getCampaign, terminateCampaign };
