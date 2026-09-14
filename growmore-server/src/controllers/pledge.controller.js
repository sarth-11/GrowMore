const Campaign = require('../models/campaign.model');
const Pledge = require('../models/pledge.model');
const Startup = require('../models/startup.model');
const User = require('../models/user.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const RECENT_PLEDGES_LIMIT = 20;

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const createPledge = asyncHandler(async (req, res) => {
  const { amount } = req.body;
  const campaignId = req.params.id;

  const campaign = await Campaign.findById(campaignId).select('startup minimumPledge').lean();

  if (!campaign) {
    throw ApiError.notFound('Campaign not found');
  }

  const isTeamMember = await Startup.exists({ _id: campaign.startup, 'members.user': req.user._id });

  if (isTeamMember) {
    throw ApiError.forbidden('You cannot back a campaign run by your own startup');
  }

  // The minimum only applies to a backer's first pledge; after that they can
  // top up with any amount.
  const hasBacked = req.user.backedCampaigns.some((id) => id.equals(campaign._id));
  const minimum = campaign.minimumPledge || 1;

  if (!hasBacked && amount < minimum) {
    throw ApiError.badRequest('Validation failed', [
      {
        field: 'amount',
        message: `The minimum first pledge for this campaign is ${rupees.format(minimum)}`,
      },
    ]);
  }

  // MongoDB runs standalone here, so there are no multi-document transactions.
  // Putting the status and deadline checks inside the update filter makes
  // "is it still open?" and "add the money" one atomic step. If recording the
  // pledge then fails, the increment is reversed.
  const opened = await Campaign.findOneAndUpdate(
    { _id: campaignId, status: 'active', deadline: { $gt: new Date() } },
    { $inc: { raisedAmount: amount } },
    { new: true }
  );

  if (!opened) {
    throw ApiError.badRequest('This campaign is no longer accepting pledges');
  }

  let pledge;

  try {
    pledge = await Pledge.create({ campaign: campaignId, backer: req.user._id, amount });
  } catch (error) {
    await Campaign.updateOne({ _id: campaignId }, { $inc: { raisedAmount: -amount } });
    throw error;
  }

  // The $ne filter only matches a backer's first pledge to this campaign, so
  // repeat pledges from the same person don't inflate the backer count.
  const firstPledge = await User.updateOne(
    { _id: req.user._id, backedCampaigns: { $ne: opened._id } },
    { $push: { backedCampaigns: opened._id } }
  );

  if (firstPledge.modifiedCount === 1) {
    await Campaign.updateOne({ _id: campaignId }, { $inc: { backersCount: 1 } });
  }

  const [updatedCampaign] = await Promise.all([
    Campaign.findById(campaignId).populate('startup', 'name tagline'),
    pledge.populate('backer', 'name avatarUrl'),
  ]);

  return res.status(201).json({
    success: true,
    message: 'Pledge recorded successfully',
    data: { pledge, campaign: updatedCampaign },
  });
});

const listPledges = asyncHandler(async (req, res) => {
  const exists = await Campaign.exists({ _id: req.params.id });

  if (!exists) {
    throw ApiError.notFound('Campaign not found');
  }

  const pledges = await Pledge.find({ campaign: req.params.id })
    .sort({ createdAt: -1 })
    .limit(RECENT_PLEDGES_LIMIT)
    .populate('backer', 'name avatarUrl');

  return res.status(200).json({
    success: true,
    message: 'Pledges retrieved successfully',
    data: { pledges },
  });
});

module.exports = { createPledge, listPledges };
