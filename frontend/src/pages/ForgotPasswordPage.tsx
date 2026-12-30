import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setSubmitted(true);
      if (res.data.devResetUrl) {
        setDevResetUrl(res.data.devResetUrl);
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-gradient-to-br from-medical-50 via-surface-bg to-care-50 px-4 py-12">
      <div className="card w-full max-w-md p-8 shadow-soft animate-slide-up">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-medical-600">
          <ArrowLeft className="h-4 w-4" /> Back to Sign In
        </Link>

        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Forgot Password?</h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your registered email address and we'll send you a secure password reset link.
        </p>

        {submitted ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-care-200 bg-care-50 p-4 text-sm text-care-700">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Reset link sent</p>
                <p className="mt-0.5">If an account exists for {email}, check your inbox for instructions (valid for 30 minutes).</p>
              </div>
            </div>

            {devResetUrl && (
              <div className="rounded-xl border border-medical-200 bg-medical-50 p-3.5 text-xs text-medical-800">
                <p className="font-bold">Development Preview (SMTP not configured):</p>
                <Link to={devResetUrl.replace(/^https?:\/\/[^/]+/, '')} className="mt-1 block break-all underline font-semibold">
                  Open Password Reset Link
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
            )}
            <div>
              <label className="label-text">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-10"
                />
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Sending link...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
