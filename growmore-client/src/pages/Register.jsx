import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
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
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      setFieldErrors(Object.fromEntries(err.fieldErrors.map((e) => [e.field, e.message])));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel">
      <h1>Create your account</h1>

      {error && <p className="alert">{error}</p>}

      <form onSubmit={handleSubmit} className="form">
        <label className="field">
          <span>Name</span>
          <input name="name" value={form.name} onChange={handleChange} required />
          {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
        </label>

        <label className="field">
          <span>Email</span>
          <input name="email" type="email" value={form.email} onChange={handleChange} required />
          {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
        </label>

        <label className="field">
          <span>Password</span>
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <small className="hint">
            At least 8 characters, with an uppercase letter, a lowercase letter and a number.
          </small>
          {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
        </label>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>

      <p className="form-footer">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </section>
  );
};

export default Register;
