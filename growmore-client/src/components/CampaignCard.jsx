import { Link } from 'react-router-dom';
import StatusPill from './StatusPill';
import './CampaignCard.css';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const CampaignCard = ({ campaign }) => (
  <Link to={`/campaigns/${campaign._id}`} className="card">
    <div
      className="card-cover"
      style={campaign.coverImageUrl ? { backgroundImage: `url(${campaign.coverImageUrl})` } : undefined}
    />

    <div className="card-body">
      <StatusPill status={campaign.status} />
      <h3 className="card-title">{campaign.title}</h3>
      <p className="card-creator">by {campaign.startup?.name || 'Unknown startup'}</p>

      <div className="progress">
        <div className="progress-fill" style={{ width: `${campaign.percentFunded}%` }} />
      </div>

      <div className="card-meta">
        <span>
          <strong>{currency.format(campaign.raisedAmount)}</strong> of{' '}
          {currency.format(campaign.targetAmount)}
        </span>
        <span>{campaign.daysLeft} days left</span>
      </div>
    </div>
  </Link>
);

export default CampaignCard;
