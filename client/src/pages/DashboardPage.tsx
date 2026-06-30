import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Card, Button, Alert, Badge } from '../components/ui';
import { eventsApi } from '../api/events';
import { Event } from '../types';
import { getMyMatches } from '../api/matches';

const MetricCard: React.FC<{
  label: string;
  value: string | number;
  icon: React.ReactNode;
  tone?: 'brand' | 'success' | 'warning' | 'info';
  hint?: string;
}> = ({ label, value, icon, tone = 'brand', hint }) => {
  const toneMap = {
    brand: 'bg-brand-50 text-brand-600',
    success: 'bg-success-50 text-success-600',
    warning: 'bg-warning-50 text-warning-600',
    info: 'bg-brand-50 text-brand-600',
  };
  return (
    <Card padded className="hover:shadow-card transition-shadow">
      <div className="flex items-center gap-4">
        <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${toneMap[tone]}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{label}</p>
          <p className="mt-0.5 text-2xl font-bold text-ink-900">{value}</p>
          {hint && <p className="text-xs text-ink-500 mt-0.5">{hint}</p>}
        </div>
      </div>
    </Card>
  );
};

const PhotographerDashboard: React.FC = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await eventsApi.getMyEvents();
        setEvents(data);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const totalEvents = events.length;
  const totalPhotos = events.reduce((sum, e: any) => sum + (e.photoCount || e._count?.photos || 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Εκδηλώσεις"
          value={loading ? '—' : totalEvents}
          icon={
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3M3 10h18M5 6h14a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
            </svg>
          }
          tone="brand"
        />
        <MetricCard
          label="Φωτογραφίες"
          value={loading ? '—' : totalPhotos}
          icon={
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
          tone="info"
        />
        <MetricCard
          label="Έσοδα"
          value="—"
          hint="Έρχεται σύντομα"
          icon={
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          tone="success"
        />
        <MetricCard
          label="Κατάσταση"
          value="Ενεργό"
          hint="Όλες οι υπηρεσίες λειτουργούν"
          icon={
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          tone="warning"
        />
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card padded interactive className="bg-gradient-to-br from-brand-600 to-brand-800 text-white border-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold">Ανέβασμα Φωτογραφιών</h3>
              <p className="mt-1 text-sm text-brand-100">
                Ανεβάστε ομαδικά τις νέες φωτογραφίες της εκδήλωσης
              </p>
              <Link to="/dashboard/upload" className="mt-4 inline-block">
                <span className="inline-flex items-center gap-2 px-4 py-2 bg-white text-brand-700 rounded-lg text-sm font-semibold hover:bg-brand-50 transition-colors">
                  Ανέβασμα τώρα
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </span>
              </Link>
            </div>
            <svg className="h-12 w-12 text-white/30" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1M12 4v12m0-12l-4 4m4-4l4 4" />
            </svg>
          </div>
        </Card>

        <Card padded interactive>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-ink-900">Νέα Εκδήλωση</h3>
              <p className="mt-1 text-sm text-ink-500">
                Δημιουργήστε μια νέα εκδήλωση αποφοίτησης
              </p>
              <Link to="/dashboard/events/new" className="mt-4 inline-block">
                <Button variant="secondary" size="sm">
                  Δημιουργία
                </Button>
              </Link>
            </div>
            <div className="h-12 w-12 rounded-xl bg-ink-100 flex items-center justify-center text-ink-500">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent events */}
      <Card>
        <div className="px-6 py-4 border-b border-ink-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-900">Πρόσφατες Εκδηλώσεις</h2>
          <Link to="/dashboard/events" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            Όλες →
          </Link>
        </div>
        <div className="divide-y divide-ink-100">
          {loading ? (
            <div className="p-6 text-sm text-ink-500">Φόρτωση...</div>
          ) : events.length === 0 ? (
            <div className="p-6 text-sm text-ink-500">Δεν υπάρχουν εκδηλώσεις ακόμη.</div>
          ) : (
            events.slice(0, 5).map((event) => (
              <Link
                key={event.id}
                to={`/dashboard/events/${event.id}`}
                className="flex items-center gap-4 p-5 hover:bg-ink-50 transition-colors"
              >
                {event.coverImageUrl ? (
                  <img
                    src={event.coverImageUrl}
                    alt={event.title}
                    loading="lazy"
                    className="h-12 w-12 rounded-lg object-cover ring-1 ring-ink-200"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3M3 10h18M5 6h14a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
                    </svg>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink-900 truncate">{event.title}</p>
                  <p className="text-xs text-ink-500 truncate">
                    {event.university} • {new Date(event.date).toLocaleDateString('el-GR')}
                  </p>
                </div>
                <svg className="h-5 w-5 text-ink-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};

const CustomerDashboard: React.FC = () => {
  const [matchCount, setMatchCount] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const m = await getMyMatches();
        setMatchCount(m.length);
      } catch {
        setMatchCount(0);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Card padded className="bg-gradient-to-br from-brand-600 to-brand-800 text-white border-0 relative overflow-hidden">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-100 mb-2">
            Καλωσήρθατε
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Βρείτε τις φωτογραφίες αποφοίτησής σας
          </h1>
          <p className="mt-2 text-sm text-brand-100">
            Η τεχνολογία αναγνώρισης προσώπου μας αναλύει αυτόματα όλες τις φωτογραφίες της εκδήλωσης και σας προτείνει τις δικές σας.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/dashboard/my-photos">
              <span className="inline-flex items-center gap-2 px-4 py-2 bg-white text-brand-700 rounded-lg text-sm font-semibold hover:bg-brand-50 transition-colors">
                Οι Φωτογραφίες Μου
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </span>
            </Link>
            <Link to="/photographers">
              <span className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 border border-white/25 text-white rounded-lg text-sm font-semibold hover:bg-white/25 transition-colors backdrop-blur">
                Αναζήτηση Φωτογράφων
              </span>
            </Link>
          </div>
        </div>
        <div className="absolute -right-8 -bottom-8 opacity-20">
          <svg className="h-48 w-48" fill="none" stroke="currentColor" strokeWidth="1" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/dashboard/my-profile">
          <Card padded interactive>
            <div className="h-10 w-10 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center mb-3">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5.121 17.804A9 9 0 0112 15a9 9 0 016.879 2.804M15 10a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-ink-900">Το Προφίλ Μου</h3>
            <p className="mt-1 text-sm text-ink-500">Ανεβάστε selfie για αναγνώριση προσώπου</p>
          </Card>
        </Link>

        <Link to="/dashboard/my-photos">
          <Card padded interactive>
            <div className="flex items-center justify-between mb-3">
              <div className="h-10 w-10 rounded-lg bg-success-50 text-success-600 flex items-center justify-center">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              {matchCount !== null && matchCount > 0 && (
                <Badge tone="success">{matchCount}</Badge>
              )}
            </div>
            <h3 className="text-base font-semibold text-ink-900">Οι Φωτογραφίες Μου</h3>
            <p className="mt-1 text-sm text-ink-500">Δείτε τις φωτογραφίες που σας ταιριάζουν</p>
          </Card>
        </Link>

        <Link to="/dashboard/orders">
          <Card padded interactive>
            <div className="h-10 w-10 rounded-lg bg-warning-50 text-warning-600 flex items-center justify-center mb-3">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-ink-900">Παραγγελίες</h3>
            <p className="mt-1 text-sm text-ink-500">Ιστορικό αγορών & λήψεις</p>
          </Card>
        </Link>
      </div>

      {/* How it works */}
      <Card>
        <div className="px-6 py-4 border-b border-ink-100">
          <h2 className="text-base font-semibold text-ink-900">Πώς Λειτουργεί</h2>
        </div>
        <ol className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { t: 'Ανεβάστε selfie', d: 'Μια καθαρή φωτογραφία του προσώπου σας.' },
            { t: 'AI Ανάλυση', d: 'Το σύστημα δημιουργεί το μοναδικό σας πρότυπο.' },
            { t: 'Βρείτε ταιριάσματα', d: 'Δείτε τις φωτογραφίες που εμφανίζεστε.' },
            { t: 'Αγορά & Λήψη', d: 'Κατεβάστε τις πρωτότυπες σε πλήρη ανάλυση.' },
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <div className="h-8 w-8 shrink-0 rounded-full bg-brand-600 text-white flex items-center justify-center text-sm font-semibold">
                {i + 1}
              </div>
              <div>
                <p className="text-sm font-semibold text-ink-900">{step.t}</p>
                <p className="mt-0.5 text-sm text-ink-500">{step.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const isMockMode = import.meta.env.VITE_MOCK_AUTH === 'true';

  return (
    <div className="space-y-6">
      {isMockMode && (
        <Alert tone="warning" title="Demo Mode">
          Αυτό είναι μόνο προεπισκόπηση UI. Λειτουργίες που απαιτούν backend δεν θα λειτουργούν.
        </Alert>
      )}

      <div>
        <h1 className="text-3xl font-bold text-ink-900">
          Γεια, {user?.fullName?.split(' ')[0] || 'εκεί'}!
        </h1>
        <p className="mt-1 text-ink-500">
          {user?.role === 'photographer'
            ? 'Ορίστε μια γρήγορη επισκόπηση της δραστηριότητάς σας.'
            : 'Ας βρούμε τις φωτογραφίες αποφοίτησής σας.'}
        </p>
      </div>

      {user?.role === 'photographer' && <PhotographerDashboard />}
      {user?.role === 'customer' && <CustomerDashboard />}

      {user?.role === 'admin' && (
        <Card padded>
          <h2 className="text-lg font-semibold text-ink-900">Πίνακας Διαχειριστή</h2>
          <p className="mt-1 text-ink-500">Λειτουργίες διαχειριστή θα υλοποιηθούν σε μελλοντικές φάσεις.</p>
        </Card>
      )}
    </div>
  );
};
