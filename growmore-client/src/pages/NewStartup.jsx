import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { INDUSTRIES } from '../constants/industries';

const NewStartup = () => {
  const navigate = useNavigate();
  const { refreshStartups } = useAuth();

  const [form, setForm] = useState({
    name: '',
    tagline: '',
    description: '',
    industry: '',
    location: '',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      const data = await api.createStartup(form);
      await refreshStartups();
      navigate(`/startups/${data.startup._id}/campaigns/new?onboarding=1`, { replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(Object.fromEntries(err.fieldErrors.map((e) => [e.field, e.message])));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel panel-wide">
      <p className="step-indicator">Step 1 of 2 · Your startup</p>
      <h1>Register your startup</h1>
      <p className="panel-sub">
        This is your startup&apos;s profile, and it stays the same across every campaign you run.
        You&apos;ll set your funding goal in the next step.
      </p>

      {error && <p className="alert">{error}</p>}

      <form onSubmit={handleSubmit} className="form">
        <label className="field">
          <span>Startup name</span>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Aagman Atelier"
            maxLength={80}
            required
          />
          {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
        </label>

        <label className="field">
          <span>Tagline</span>
          <input
            name="tagline"
            value={form.tagline}
            onChange={handleChange}
            placeholder="Local art that transforms everyday spaces"
            maxLength={140}
            required
          />
          <small className="hint">One line that says what your startup does.</small>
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
              placeholder="Nashik"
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
            placeholder="What does your startup do, who is it for, and what have you built so far?"
            required
          />
          {fieldErrors.description && (
            <small className="field-error">{fieldErrors.description}</small>
          )}
        </label>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? 'Registering…' : 'Continue to funding details'}
        </button>
      </form>
    </section>
  );
};

export default NewStartup;
