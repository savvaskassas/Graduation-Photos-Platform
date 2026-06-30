import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events';
import { Event } from '../types';
import { Button, Card, Badge, Alert, EmptyState, Skeleton } from '../components/ui';

export const EventsListPage: React.FC = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const data = await eventsApi.getMyEvents();
      setEvents(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης εκδηλώσεων');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Είστε σίγουροι ότι θέλετε να διαγράψετε αυτή την εκδήλωση;')) return;
    try {
      await eventsApi.deleteEvent(id);
      setEvents(events.filter((event) => event.id !== id));
    } catch (err: any) {
      alert(err.response?.data?.message || 'Αποτυχία διαγραφής εκδήλωσης');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-ink-900">Οι Εκδηλώσεις Μου</h1>
          <p className="mt-1 text-sm text-ink-500">Διαχειριστείτε τις εκδηλώσεις αποφοίτησης</p>
        </div>
        <Link to="/dashboard/events/new">
          <Button
            leftIcon={
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            }
          >
            Νέα Εκδήλωση
          </Button>
        </Link>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-48 w-full rounded-none" />
              <div className="p-5 space-y-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-8 w-full mt-3" />
              </div>
            </Card>
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            icon={
              <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3M3 10h18M5 6h14a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
              </svg>
            }
            title="Καμία εκδήλωση ακόμη"
            description="Δημιουργήστε την πρώτη σας εκδήλωση για να αρχίσετε να ανεβάζετε φωτογραφίες."
            action={
              <Link to="/dashboard/events/new">
                <Button>Δημιουργία Εκδήλωσης</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <Card key={event.id} interactive className="overflow-hidden group">
              <div className="aspect-[16/10] bg-ink-100 overflow-hidden relative">
                {event.coverImageUrl ? (
                  <img
                    src={event.coverImageUrl}
                    alt={event.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-ink-300">
                    <svg className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                <div className="absolute top-3 left-3">
                  <Badge tone="success" dot>Ενεργή</Badge>
                </div>
              </div>
              <div className="p-5">
                <h3 className="text-base font-semibold text-ink-900 line-clamp-1">{event.title}</h3>
                <div className="mt-2 space-y-1 text-xs text-ink-500">
                  <p className="line-clamp-1">🎓 {event.university}</p>
                  {event.department && <p className="line-clamp-1">{event.department}</p>}
                  <p>📅 {new Date(event.date).toLocaleDateString('el-GR')}</p>
                  {event.location && <p className="line-clamp-1">📍 {event.location}</p>}
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <Link to={`/dashboard/events/${event.id}`} className="flex-1">
                    <Button variant="secondary" size="sm" fullWidth>
                      Προβολή
                    </Button>
                  </Link>
                  <Link to={`/dashboard/events/${event.id}/edit`}>
                    <Button variant="ghost" size="sm" aria-label="Επεξεργασία">
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </Button>
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(event.id)} aria-label="Διαγραφή">
                    <svg className="h-4 w-4 text-danger-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" />
                    </svg>
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
