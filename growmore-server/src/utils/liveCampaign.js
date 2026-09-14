// Campaigns never close themselves when their deadline passes, so "live" always
// has to check the date as well as the status. Both the database filter and the
// in-memory check live here so the two can never drift apart.

const liveCampaignFilter = (extra = {}) => ({
  status: 'active',
  deadline: { $gt: new Date() },
  ...extra,
});

const isLive = (campaign, now = new Date()) =>
  campaign.status === 'active' && campaign.deadline > now;

module.exports = { liveCampaignFilter, isLive };
