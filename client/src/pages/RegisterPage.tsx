import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { Button, Input, Alert } from '../components/ui';

export const RegisterPage: React.FC = () => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'customer' as 'photographer' | 'customer',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(formData.fullName, formData.email, formData.password, formData.role);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Η εγγραφή απέτυχε. Προσπαθήστε ξανά.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Δημιουργία λογαριασμού"
      subtitle={
        <>
          Έχετε ήδη λογαριασμό;{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Συνδεθείτε
          </Link>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {error && <Alert tone="danger" title="Σφάλμα εγγραφής">{error}</Alert>}

        <div className="grid grid-cols-2 gap-2">
          {(['customer', 'photographer'] as const).map((role) => {
            const active = formData.role === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setFormData((f) => ({ ...f, role }))}
                className={[
                  'rounded-lg border px-4 py-3 text-left transition-all',
                  active
                    ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/30'
                    : 'border-ink-200 bg-white hover:border-ink-300',
                ].join(' ')}
              >
                <p className="text-sm font-semibold text-ink-900">
                  {role === 'customer' ? 'Απόφοιτος' : 'Φωτογράφος'}
                </p>
                <p className="mt-0.5 text-xs text-ink-500">
                  {role === 'customer'
                    ? 'Ψάξτε τις φωτογραφίες σας'
                    : 'Διαχείριση εκδηλώσεων & πωλήσεων'}
                </p>
              </button>
            );
          })}
        </div>

        <Input
          label="Ονοματεπώνυμο"
          id="fullName"
          name="fullName"
          type="text"
          required
          value={formData.fullName}
          onChange={handleChange}
          placeholder="Γεώργιος Παπαδόπουλος"
        />

        <Input
          label="Διεύθυνση email"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={formData.email}
          onChange={handleChange}
          placeholder="name@company.com"
        />

        <Input
          label="Κωδικός πρόσβασης"
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={formData.password}
          onChange={handleChange}
          placeholder="Τουλάχιστον 8 χαρακτήρες"
          hint="Τουλάχιστον 8 χαρακτήρες. Χρησιμοποιήστε αριθμούς και σύμβολα."
        />

        <Button type="submit" loading={loading} fullWidth size="lg">
          Δημιουργία λογαριασμού
        </Button>

        <p className="text-center text-xs text-ink-500">
          Με την εγγραφή αποδέχεστε τους Όρους Χρήσης και την Πολιτική Απορρήτου.
        </p>
      </form>
    </AuthShell>
  );
};
