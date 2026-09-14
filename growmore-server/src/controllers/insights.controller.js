const Campaign = require('../models/campaign.model');
const asyncHandler = require('../utils/asyncHandler');

const TOP_LIMIT = 5;
const UNSPECIFIED = 'Not specified';

// Market insights: one pass over every campaign that still counts (cancelled
// ones don't), grouped by the owning startup's industry and city.
const getInsights = asyncHandler(async (req, res) => {
  const rows = await Campaign.aggregate([
    { $match: { status: { $ne: 'cancelled' } } },
    {
      $lookup: {
        from: 'startups',
        localField: 'startup',
        foreignField: '_id',
        as: 'startup',
      },
    },
    { $unwind: '$startup' },
    {
      $group: {
        _id: {
          industry: { $ifNull: ['$startup.industry', UNSPECIFIED] },
          location: { $ifNull: ['$startup.location', UNSPECIFIED] },
        },
        raised: { $sum: '$raisedAmount' },
        backers: { $sum: '$backersCount' },
        campaigns: { $sum: 1 },
        startups: { $addToSet: '$startup._id' },
      },
    },
  ]);

  const byIndustry = new Map();
  const byLocation = new Map();
  const allStartups = new Set();
  const totals = { raised: 0, backers: 0, campaigns: 0, startups: 0 };

  rows.forEach((row) => {
    const { industry, location } = row._id;
    const startupIds = row.startups.map(String);

    const industryRow = byIndustry.get(industry) || {
      industry,
      raised: 0,
      backers: 0,
      campaigns: 0,
      startups: new Set(),
      locations: new Map(),
    };
    industryRow.raised += row.raised;
    industryRow.backers += row.backers;
    industryRow.campaigns += row.campaigns;
    startupIds.forEach((id) => industryRow.startups.add(id));
    industryRow.locations.set(location, (industryRow.locations.get(location) || 0) + row.raised);
    byIndustry.set(industry, industryRow);

    const locationRow = byLocation.get(location) || {
      location,
      raised: 0,
      campaigns: 0,
      startups: new Set(),
    };
    locationRow.raised += row.raised;
    locationRow.campaigns += row.campaigns;
    startupIds.forEach((id) => locationRow.startups.add(id));
    byLocation.set(location, locationRow);

    totals.raised += row.raised;
    totals.backers += row.backers;
    totals.campaigns += row.campaigns;
    startupIds.forEach((id) => allStartups.add(id));
  });

  totals.startups = allStartups.size;

  const industries = [...byIndustry.values()]
    .map((row) => ({
      industry: row.industry,
      raised: row.raised,
      backers: row.backers,
      campaigns: row.campaigns,
      startups: row.startups.size,
      // The city that raised the most inside this industry.
      topLocation: [...row.locations.entries()].sort((a, b) => b[1] - a[1])[0][0],
    }))
    .sort((a, b) => b.raised - a.raised)
    .slice(0, TOP_LIMIT);

  const locations = [...byLocation.values()]
    .map((row) => ({
      location: row.location,
      raised: row.raised,
      campaigns: row.campaigns,
      startups: row.startups.size,
    }))
    .sort((a, b) => b.raised - a.raised)
    .slice(0, TOP_LIMIT);

  return res.status(200).json({
    success: true,
    message: 'Insights retrieved successfully',
    data: { industries, locations, totals },
  });
});

module.exports = { getInsights };
