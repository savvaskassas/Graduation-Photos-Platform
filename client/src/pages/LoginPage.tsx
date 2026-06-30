import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { Button, Input, Alert } from '../components/ui';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isMockMode = import.meta.env.VITE_MOCK_AUTH === 'true';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      const redirect = searchParams.get('redirect');
      navigate(redirect && redirect.startsWith('/') ? redirect : '/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Η σύνδεση απέτυχε. Προσπαθήστε ξανά.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Σύνδεση στην πλατφόρμα"
      subtitle={
        <>
          Δεν έχετε λογαριασμό;{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:text-brand-800">
            Δημιουργήστε έναν δωρεάν
          </Link>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {isMockMode && (
          <Alert tone="info" title="Demo Mode">
            <p className="mb-1">Δοκιμαστικοί λογαριασμοί:</p>
            <p className="text-xs"><strong>Φωτογράφος:</strong> photographer@test.com</p>
            <p className="text-xs"><strong>Πελάτης:</strong> customer@test.com</p>
            <p className="text-[11px] opacity-75 mt-1">(οποιοσδήποτε κωδικός)</p>
          </Alert>
        )}
        {error && (
          <Alert tone="danger" title="Σφάλμα σύνδεσης">{error}</Alert>
        )}

        <Input
          label="Διεύθυνση email"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@company.com"
        />

        <Input
          label="Κωδικός πρόσβασης"
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />

        <Button type="submit" loading={loading} fullWidth size="lg">
          Σύνδεση
        </Button>

        <p className="text-center text-xs text-ink-500">
          Η σύνδεση προστατεύεται με κρυπτογράφηση TLS και δυνατότητα ελέγχου πρόσβασης.
        </p>
      </form>
    </AuthShell>
  );
};
