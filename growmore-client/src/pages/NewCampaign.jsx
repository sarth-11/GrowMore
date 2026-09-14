import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import './NewCampaign.css';

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const NewCampaign = () => {
  const { startupId } = useParams();
  const [searchParams] = useSearchParams();
  const onboarding = searchParams.get('onboarding') === '1';
  const navigate = useNavigate();

  const [startup, setStartup] = useState(null);
  const [liveCampaign, setLiveCampaign] = useState(null);
  const [status, setStatus] = useState('loading');
  const [form, setForm] = useState({
    title: '',
    description: '',
    targetAmount: '',
    minimumPledge: '',
    deadline: '',
    coverImageUrl: '',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .getStartup(startupId)
      .then((data) => {
        if (!data.viewer.isOwner) {
          navigate(`/startups/${startupId}`, { replace: true });
          return;
        }

        setStartup(data.startup);
        setLiveCampaign(data.liveCampaign);

        // Straight after registering, start the campaign pitch from the startup
        // profile so the owner only has to adjust it.
        if (onboarding) {
          setForm((current) => ({
            ...current,
            title: current.title || data.startup.name,
            description: current.description || data.startup.description,
          }));
        }

        setStatus('ready');
      })
      .catch((err) => {
        setError(err.message);
        setStatus('error');
      });
  }, [startupId, onboarding, navigate]);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const data = await api.createStartupCampaign(startupId, {
        ...form,
        targetAmount: Number(form.targetAmount),
        minimumPledge: Number(form.minimumPledge),
      });
      navigate(`/campaigns/${data.campaign._id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(Object.fromEntries(err.fieldErrors.map((e) => [e.field, e.message])));
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading') {
    return <p className="state">Loading…</p>;
  }

  if (status === 'error') {
    return <p className="state alert">{error}</p>;
  }

  if (liveCampaign) {
    return (
      <section className="panel panel-wide">
        <h1>{startup.name} already has a live campaign</h1>
        <p className="panel-sub">
          You can launch your next campaign once &ldquo;{liveCampaign.title}&rdquo; ends or is
          cancelled.
        </p>
        <div className="confirm-row">
          <Link to={`/campaigns/${liveCampaign._id}`} className="btn btn-primary">
            View live campaign
          </Link>
          <Link to={`/startups/${startupId}`} className="btn btn-ghost">
            Back to {startup.name}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="panel panel-wide">
      {onboarding && <p className="step-indicator">Step 2 of 2 · Funding details</p>}
      <h1>Launch a campaign</h1>
      <p className="panel-sub">
        For <strong>{startup.name}</strong>. Tell Investors what you are building and what it will
        take.
      </p>

      {error && <p className="alert">{error}</p>}

      <form onSubmit={handleSubmit} className="form">
        <label className="field">
          <span>Campaign title</span>
          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="Solar lamps for rural homes"
            required
          />
          {fieldErrors.title && <small className="field-error">{fieldErrors.title}</small>}
        </label>

        <label className="field">
          <span>Description</span>
          <textarea
            name="description"
            rows={6}
            value={form.description}
            onChange={handleChange}
            placeholder="What are you building, who is it for, and how will the funds be used?"
            required
          />
          {fieldErrors.description && (
            <small className="field-error">{fieldErrors.description}</small>
          )}
        </label>

        <div className="field-row">
          <label className="field">
            <span>Funding goal (₹)</span>
            <input
              name="targetAmount"
              type="number"
              min="1"
              step="1"
              value={form.targetAmount}
              onChange={handleChange}
              placeholder="50000"
              required
            />
            {fieldErrors.targetAmount && (
              <small className="field-error">{fieldErrors.targetAmount}</small>
            )}
          </label>

          <label className="field">
            <span>Minimum investment (₹)</span>
            <input
              name="minimumPledge"
              type="number"
              min="1"
              max={form.targetAmount || undefined}
              step="1"
              value={form.minimumPledge}
              onChange={handleChange}
              placeholder="500"
              required
            />
            <small className="hint">
              The smallest first pledge you accept. Existing backers can add any amount.
            </small>
            {fieldErrors.minimumPledge && (
              <small className="field-error">{fieldErrors.minimumPledge}</small>
            )}
          </label>
        </div>

        <label className="field">
          <span>End date</span>
          <input
            name="deadline"
            type="date"
            min={tomorrow()}
            value={form.deadline}
            onChange={handleChange}
            required
          />
          {fieldErrors.deadline && <small className="field-error">{fieldErrors.deadline}</small>}
        </label>

        <label className="field">
          <span>Cover image URL (optional)</span>
          <input
            name="coverImageUrl"
            value={form.coverImageUrl}
            onChange={handleChange}
            placeholder="https://…"
          />
          {fieldErrors.coverImageUrl && (
            <small className="field-error">{fieldErrors.coverImageUrl}</small>
          )}
        </label>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? 'Launching…' : 'Launch campaign'}
        </button>
      </form>

      {onboarding && (
        <Link to={`/startups/${startupId}`} className="skip-link">
          Skip for now, I&apos;ll launch a campaign later
        </Link>
      )}
    </section>
  );
};

export default NewCampaign;
