import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import CampaignCard from '../components/CampaignCard';
import { INDUSTRIES } from '../constants/industries';
import './StartupPage.css';

const StartupPage = () => {
  const { id } = useParams();
  const { refreshStartups } = useAuth();

  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: '',
    tagline: '',
    description: '',
    industry: '',
    location: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStatus('loading');
    setEditing(false);

    api
      .getStartup(id)
      .then((result) => {
        setData(result);
        setStatus('ready');
      })
      .catch((err) => {
        setError(err.message);
        setStatus('error');
      });
  }, [id]);

  const startEditing = () => {
    const { name, tagline, description, industry, location } = data.startup;
    setForm({
      name,
      tagline,
      description,
      industry: industry || '',
      location: location || '',
    });
    setFieldErrors({});
    setSaveError('');
    setEditing(true);
  };

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaveError('');
    setFieldErrors({});
    setSaving(true);

    try {
      const result = await api.updateStartup(id, form);
      setData((current) => ({ ...current, startup: result.startup }));
      setEditing(false);
      await refreshStartups();
    } catch (err) {
      setSaveError(err.message);
      setFieldErrors(Object.fromEntries(err.fieldErrors.map((e) => [e.field, e.message])));
    } finally {
      setSaving(false);
    }
  };

  if (status === 'loading') {
    return <p className="state">Loading startup…</p>;
  }

  if (status === 'error') {
    return <p className="state alert">{error}</p>;
  }

  const { startup, liveCampaign, pastCampaigns, viewer } = data;

  return (
    <article className="startup-page">
      <Link to="/dashboard" className="back-link">
        ← All campaigns
      </Link>

      {editing ? (
        <form onSubmit={handleSave} className="form startup-edit">
          <h1>Edit profile</h1>

          {saveError && <p className="alert">{saveError}</p>}

          <label className="field">
            <span>Startup name</span>
            <input name="name" value={form.name} onChange={handleChange} maxLength={80} required />
            {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
          </label>

          <label className="field">
            <span>Tagline</span>
            <input
              name="tagline"
              value={form.tagline}
              onChange={handleChange}
              maxLength={140}
              required
            />
            {fieldErrors.tagline && <small className="field-error">{fieldErrors.tagline}</small>}
          </label>

          <div className="field-row">
            <label className="field">
              <span>Industry</span>
              <select name="industry" value={form.industry} onChange={handleChange} required>
                <option value="" disabled>
                  Choose an industry
                </option>
                {INDUSTRIES.map((industry) => (
                  <option key={industry} value={industry}>
                    {industry}
                  </option>
                ))}
              </select>
              {fieldErrors.industry && <small className="field-error">{fieldErrors.industry}</small>}
            </label>

            <label className="field">
              <span>Location (city)</span>
              <input
                name="location"
                value={form.location}
                onChange={handleChange}
                maxLength={60}
                required
              />
              {fieldErrors.location && <small className="field-error">{fieldErrors.location}</small>}
            </label>
          </div>

          <label className="field">
            <span>Description</span>
            <textarea
              name="description"
              rows={6}
              value={form.description}
              onChange={handleChange}
              required
            />
            {fieldErrors.description && (
              <small className="field-error">{fieldErrors.description}</small>
            )}
          </label>

          <div className="confirm-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save profile'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <header className="startup-head">
            <div>
              {viewer.isOwner && <span className="pill pill-active">Your startup</span>}
              <h1>{startup.name}</h1>
              <p className="startup-tagline">{startup.tagline}</p>
              <div className="startup-meta">
                <span className="meta-pill">{startup.industry || 'Industry not set'}</span>
                <span className="meta-pill">{startup.location || 'Location not set'}</span>
              </div>
            </div>
            {viewer.isOwner && (
              <button type="button" className="btn btn-ghost" onClick={startEditing}>
                Edit profile
              </button>
            )}
          </header>

          {viewer.isOwner && (!startup.industry || !startup.location) && (
            <p className="hint">
              Add your industry and city so investors can find you in Market insights.
            </p>
          )}

          <p className="detail-description">{startup.description}</p>
        </>
      )}

      <section className="startup-section">
        <div className="startup-section-head">
          <h2>Live campaign</h2>
          {viewer.isOwner &&
            (liveCampaign ? (
              <button type="button" className="btn btn-primary" disabled>
                Launch a campaign
              </button>
            ) : (
              <Link to={`/startups/${startup._id}/campaigns/new`} className="btn btn-primary">
                Launch a campaign
              </Link>
            ))}
        </div>

        {viewer.isOwner && liveCampaign && (
          <p className="hint">You can launch your next campaign once this one ends or is cancelled.</p>
        )}

        {liveCampaign ? (
          <div className="grid">
            <CampaignCard campaign={liveCampaign} />
          </div>
        ) : (
          <p className="hint">
            {viewer.isOwner
              ? 'No live campaign. Launch one to start raising funds.'
              : 'This startup is not raising funds right now.'}
          </p>
        )}
      </section>

      {pastCampaigns.length > 0 && (
        <section className="startup-section">
          <h2>Past campaigns</h2>
          <div className="grid">
            {pastCampaigns.map((campaign) => (
              <CampaignCard key={campaign._id} campaign={campaign} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
};

export default StartupPage;
