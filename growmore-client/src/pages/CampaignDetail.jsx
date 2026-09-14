import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import StatusPill from '../components/StatusPill';
import './CampaignDetail.css';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const TERMINAL = ['successful', 'failed', 'cancelled'];
const PLEDGE_PRESETS = [500, 1000, 5000];
const RECENT_PLEDGES_LIMIT = 20;

const CampaignDetail = () => {
  const { id } = useParams();

  const [campaign, setCampaign] = useState(null);
  const [viewer, setViewer] = useState({ isOwner: false, hasBacked: false });
  const [pledges, setPledges] = useState([]);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [terminating, setTerminating] = useState(false);

  const [amount, setAmount] = useState('');
  const [pledging, setPledging] = useState(false);
  const [pledgeError, setPledgeError] = useState('');
  const [amountError, setAmountError] = useState('');
  const [thanks, setThanks] = useState('');

  useEffect(() => {
    Promise.all([
      api.getCampaign(id),
      api.listPledges(id).catch(() => ({ pledges: [] })),
    ])
      .then(([campaignData, pledgeData]) => {
        setCampaign(campaignData.campaign);
        setViewer(campaignData.viewer);
        setPledges(pledgeData.pledges);
        setStatus('ready');
      })
      .catch((err) => {
        setError(err.message);
        setStatus('error');
      });
  }, [id]);

  const handleTerminate = async () => {
    setError('');
    setTerminating(true);

    try {
      const data = await api.terminateCampaign(id);
      setCampaign(data.campaign);
      setConfirming(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setTerminating(false);
    }
  };

  const handlePledge = async (event) => {
    event.preventDefault();
    setPledgeError('');
    setAmountError('');
    setThanks('');
    setPledging(true);

    try {
      const data = await api.pledge(id, Number(amount));
      setCampaign(data.campaign);
      setViewer((current) => ({ ...current, hasBacked: true }));
      setPledges((current) => [data.pledge, ...current].slice(0, RECENT_PLEDGES_LIMIT));
      setThanks(`Thank you! You pledged ${currency.format(data.pledge.amount)}.`);
      setAmount('');
    } catch (err) {
      setPledgeError(err.message);
      setAmountError(err.fieldErrors.find((e) => e.field === 'amount')?.message || '');
    } finally {
      setPledging(false);
    }
  };

  if (status === 'loading') {
    return <p className="state">Loading campaign…</p>;
  }

  if (status === 'error') {
    return <p className="state alert">{error}</p>;
  }

  const { isOwner, hasBacked } = viewer;
  const canTerminate = isOwner && !TERMINAL.includes(campaign.status);
  const isOpen = campaign.status === 'active' && new Date(campaign.deadline) > new Date();
  const backers = campaign.backersCount ?? 0;
  const minimumPledge = campaign.minimumPledge || 1;

  // The minimum only applies to a first pledge. Until then, hide preset amounts
  // below it and offer the minimum itself as the first choice.
  const minimum = hasBacked ? 1 : minimumPledge;
  const presets =
    minimum > 1
      ? [minimum, ...PLEDGE_PRESETS.filter((preset) => preset > minimum)]
      : PLEDGE_PRESETS;

  return (
    <article className="detail">
      <Link to="/dashboard" className="back-link">
        ← All campaigns
      </Link>

      <div
        className="detail-cover"
        style={campaign.coverImageUrl ? { backgroundImage: `url(${campaign.coverImageUrl})` } : undefined}
      />

      <StatusPill status={campaign.status} />
      <h1>{campaign.title}</h1>
      <p className="detail-creator">
        by{' '}
        {campaign.startup ? (
          <Link to={`/startups/${campaign.startup._id}`}>{campaign.startup.name}</Link>
        ) : (
          'Unknown startup'
        )}
      </p>

      <div className="progress progress-lg">
        <div className="progress-fill" style={{ width: `${campaign.percentFunded}%` }} />
      </div>

      <div className="stats">
        <div>
          <strong>{currency.format(campaign.raisedAmount)}</strong>
          <span>raised of {currency.format(campaign.targetAmount)}</span>
        </div>
        <div>
          <strong>{campaign.percentFunded}%</strong>
          <span>funded</span>
        </div>
        <div>
          <strong>{backers}</strong>
          <span>{backers === 1 ? 'backer' : 'backers'}</span>
        </div>
        <div>
          <strong>{currency.format(minimumPledge)}</strong>
          <span>minimum first pledge</span>
        </div>
        <div>
          <strong>{campaign.daysLeft}</strong>
          <span>days left</span>
        </div>
        <div>
          <strong>{new Date(campaign.deadline).toLocaleDateString()}</strong>
          <span>end date</span>
        </div>
      </div>

      <p className="detail-description">{campaign.description}</p>

      {!isOwner && (
        <section className="pledge-box">
          <h2>Back this campaign</h2>

          {thanks && <p className="notice">{thanks}</p>}

          {isOpen ? (
            <form onSubmit={handlePledge} className="form">
              {pledgeError && !amountError && <p className="alert">{pledgeError}</p>}

              {hasBacked ? (
                <p className="hint">You already back this campaign, so you can add any amount.</p>
              ) : (
                minimumPledge > 1 && (
                  <p className="hint">
                    Minimum first pledge: {currency.format(minimumPledge)}. After that you can add
                    any amount.
                  </p>
                )
              )}

              <div className="amount-presets">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`btn btn-ghost${Number(amount) === preset ? ' is-selected' : ''}`}
                    onClick={() => setAmount(String(preset))}
                  >
                    {currency.format(preset)}
                  </button>
                ))}
              </div>

              <label className="field">
                <span>Amount (₹)</span>
                <input
                  type="number"
                  min={minimum}
                  step="1"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder={minimum > 1 ? `${currency.format(minimum)} or more` : 'Or enter any amount'}
                  required
                />
                {amountError && <small className="field-error">{amountError}</small>}
              </label>

              <button type="submit" className="btn btn-primary btn-lg" disabled={pledging}>
                {pledging
                  ? 'Pledging…'
                  : `Pledge${Number(amount) > 0 ? ` ${currency.format(Number(amount))}` : ''}`}
              </button>

              <small className="hint">
                This is a prototype. Your pledge is recorded, but no money is charged.
              </small>
            </form>
          ) : (
            <p className="hint">This campaign is no longer accepting pledges.</p>
          )}
        </section>
      )}

      <section className="backers">
        <h2>Recent backers</h2>

        {pledges.length === 0 ? (
          <p className="hint">No pledges yet.</p>
        ) : (
          <ul className="backer-list">
            {pledges.map((pledge) => (
              <li key={pledge._id}>
                <span>{pledge.backer?.name || 'A backer'}</span>
                <span className="backer-meta">
                  <strong>{currency.format(pledge.amount)}</strong> ·{' '}
                  {new Date(pledge.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <p className="alert">{error}</p>}

      {canTerminate && (
        <div className="danger-zone">
          <h2>Terminate this campaign</h2>
          <p>
            Terminating marks the campaign as cancelled. It stays visible to everyone, but it can
            no longer be funded. This cannot be undone.
          </p>

          {confirming ? (
            <div className="confirm-row">
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleTerminate}
                disabled={terminating}
              >
                {terminating ? 'Terminating…' : 'Yes, terminate it'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
                Keep it running
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
              Terminate campaign
            </button>
          )}
        </div>
      )}
    </article>
  );
};

export default CampaignDetail;
