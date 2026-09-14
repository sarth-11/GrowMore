const Campaign = require('../models/campaign.model');
const Startup = require('../models/startup.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isLive, liveCampaignFilter } = require('../utils/liveCampaign');

const PROFILE_FIELDS = ['name', 'tagline', 'description', 'industry', 'location'];
const STARTUP_FIELDS = 'name tagline';

const createStartup = asyncHandler(async (req, res) => {
  const { name, tagline, description, industry, location } = req.body;

  const startup = await Startup.create({
    name,
    tagline,
    description,
    industry,
    location,
    members: [{ user: req.user._id, role: 'owner' }],
  });

  return res.status(201).json({
    success: true,
    message: 'Startup registered successfully',
    data: { startup },
  });
});

const listMyStartups = asyncHandler(async (req, res) => {
  const startups = await Startup.find({ 'members.user': req.user._id })
    .sort({ createdAt: -1 })
    .select(STARTUP_FIELDS);

  return res.status(200).json({
    success: true,
    message: 'Startups retrieved successfully',
    data: { startups },
  });
});

const getStartup = asyncHandler(async (req, res) => {
  const { startup } = req;

  const campaigns = await Campaign.find({ startup: startup._id })
    .sort({ createdAt: -1 })
    .populate('startup', STARTUP_FIELDS);

  const now = new Date();

  return res.status(200).json({
    success: true,
    message: 'Startup retrieved successfully',
    data: {
      startup,
      liveCampaign: campaigns.find((campaign) => isLive(campaign, now)) || null,
      pastCampaigns: campaigns.filter((campaign) => !isLive(campaign, now)),
      viewer: { isOwner: startup.hasMember(req.user._id, 'owner') },
    },
  });
});

const updateStartup = asyncHandler(async (req, res) => {
  const { startup } = req;
  const provided = PROFILE_FIELDS.filter((field) => typeof req.body[field] === 'string');

  if (provided.length === 0) {
    throw ApiError.badRequest('No updatable fields were provided');
  }

  provided.forEach((field) => {
    startup[field] = req.body[field];
  });

  await startup.save({ validateModifiedOnly: true });

  return res.status(200).json({
    success: true,
    message: 'Startup updated successfully',
    data: { startup },
  });
});

const createStartupCampaign = asyncHandler(async (req, res) => {
  const { startup } = req;

  const hasLiveCampaign = await Campaign.exists(liveCampaignFilter({ startup: startup._id }));

  if (hasLiveCampaign) {
    throw ApiError.conflict(
      'This startup already has a live campaign. You can launch a new one once it ends or is cancelled.'
    );
  }

  const { title, description, targetAmount, minimumPledge, deadline, coverImageUrl } = req.body;

  const campaign = await Campaign.create({
    title,
    description,
    targetAmount,
    minimumPledge,
    deadline,
    coverImageUrl: coverImageUrl || '',
    startup: startup._id,
    createdBy: req.user._id,
  });

  await campaign.populate('startup', STARTUP_FIELDS);

  return res.status(201).json({
    success: true,
    message: 'Campaign launched successfully',
    data: { campaign },
  });
});

module.exports = { createStartup, listMyStartups, getStartup, updateStartup, createStartupCampaign };
