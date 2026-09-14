import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import CampaignCard from '../components/CampaignCard';
import './Dashboard.css';

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

const TOP_CITIES = 5;
const VIEWS = ['opportunities', 'insights'];

const EMPTY_INSIGHTS = {
  industries: [],
  locations: [],
  totals: { raised: 0, backers: 0, campaigns: 0, startups: 0 },
};

const Dashboard = () => {
  const { startups } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [campaigns, setCampaigns] = useState([]);
  const [insights, setInsights] = useState(EMPTY_INSIGHTS);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  // The chosen section lives in the address bar, so a refresh (or a shared
  // link) opens the same one.
  const view = searchParams.get('view') === 'insights' ? 'insights' : 'opportunities';

  const selectView = (next) => {
    setSearchParams(next === 'insights' ? { view: 'insights' } : {}, { replace: true });
  };

  const handleTabKeys = (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }

    event.preventDefault();
    selectView(VIEWS[(VIEWS.indexOf(view) + 1) % VIEWS.length]);
  };

  useEffect(() => {
    Promise.all([
      api.listCampaigns({ live: true }),
      // Insights are a nice-to-have: if they fail, the opportunities still show.
      api.getInsights().catch(() => EMPTY_INSIGHTS),
    ])
      .then(([campaignData, insightData]) => {
        setCampaigns(campaignData.campaigns);
        setInsights(insightData);
        setStatus('ready');
      })
      .catch((err) => {
        setError(err.message);
        setStatus('error');
      });
  }, []);

  if (status === 'loading') {
    return <p className="state">Loading campaigns…</p>;
  }

  if (status === 'error') {
    return <p className="state alert">{error}</p>;
  }

  const { industries, locations, totals } = insights;

  return (
    <>
      <div className="view-tabs" role="tablist" aria-label="Dashboard sections" onKeyDown={handleTabKeys}>
        <button
          type="button"
          role="tab"
          id="tab-opportunities"
          aria-selected={view === 'opportunities'}
          aria-controls="panel-opportunities"
          tabIndex={view === 'opportunities' ? 0 : -1}
          onClick={() => selectView('opportunities')}
        >
          <span className="tab-title">
            Investment opportunities
            <span className="tab-count">{campaigns.length}</span>
          </span>
          <span className="tab-sub">{plural(campaigns.length, 'campaign')} raising funds right now</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-insights"
          aria-selected={view === 'insights'}
          aria-controls="panel-insights"
          tabIndex={view === 'insights' ? 0 : -1}
          onClick={() => selectView('insights')}
        >
          <span className="tab-title">Market insights</span>
          <span className="tab-sub">Top industries and cities by money raised</span>
        </button>
      </div>

      {view === 'opportunities' ? (
        <section role="tabpanel" id="panel-opportunities" aria-labelledby="tab-opportunities">
          {/* The tab above already shows this title, so it is only announced to screen readers. */}
          <h1 className="sr-only">Investment opportunities</h1>

          {startups.length === 0 && campaigns.length > 0 && (
            <div className="startup-banner">
              <div>
                <strong>Have a product?</strong>
                <p>Register your startup with this same account, then launch a campaign to raise funds.</p>
              </div>
              <Link to="/startups/new" className="btn btn-primary">
                Register your startup
              </Link>
            </div>
          )}

          {campaigns.length === 0 ? (
            <div className="empty">
              <p>No live campaigns right now. Be the first to launch one.</p>
              <Link to="/startups/new" className="btn btn-primary">
                + Create startup
              </Link>
            </div>
          ) : (
            <div className="grid">
              {campaigns.map((campaign) => (
                <CampaignCard key={campaign._id} campaign={campaign} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section role="tabpanel" id="panel-insights" aria-labelledby="tab-insights">
          <h1 className="sr-only">Market insights</h1>

          {totals.campaigns === 0 ? (
            <div className="empty">
              <p>Insights appear once startups start raising funds.</p>
            </div>
          ) : (
            <div className="insight-panel">
              <div className="mini-totals">
                <div>
                  <strong>{currency.format(totals.raised)}</strong>
                  <span>raised</span>
                </div>
                <div>
                  <strong>{totals.backers}</strong>
                  <span>{totals.backers === 1 ? 'backer' : 'backers'}</span>
                </div>
                <div>
                  <strong>{totals.campaigns}</strong>
                  <span>{totals.campaigns === 1 ? 'campaign' : 'campaigns'}</span>
                </div>
                <div>
                  <strong>{totals.startups}</strong>
                  <span>{totals.startups === 1 ? 'startup' : 'startups'}</span>
                </div>
              </div>

              <div className="insight-columns">
                <div>
                  <h3 className="insight-subhead">Top industries</h3>

                  <ol className="rank-list">
                    {industries.map((row, index) => {
                      const share = totals.raised
                        ? Math.round((row.raised / totals.raised) * 100)
                        : 0;

                      return (
                        <li key={row.industry}>
                          <span className="rank-number">{index + 1}</span>

                          <div className="rank-body">
                            <div className="rank-head">
                              <strong>{row.industry}</strong>
                              <span>{currency.format(row.raised)}</span>
                            </div>

                            <div className="progress">
                              <div className="progress-fill" style={{ width: `${share}%` }} />
                            </div>

                            <span className="row-sub">
                              {row.topLocation} · {plural(row.startups, 'startup')} ·{' '}
                              {plural(row.backers, 'backer')} · {share}% of all funds
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div>
                  <h3 className="insight-subhead">Top cities</h3>

                  <ul className="city-list">
                    {locations.slice(0, TOP_CITIES).map((row) => (
                      <li key={row.location}>
                        <div>
                          <strong>{row.location}</strong>
                          <span className="row-sub">
                            {plural(row.startups, 'startup')} · {plural(row.campaigns, 'campaign')}
                          </span>
                        </div>
                        <span className="city-amount">{currency.format(row.raised)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
};

export default Dashboard;
