import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { eventsApi } from '../api/events';
import { pricingApi, EventPricing } from '../api/pricing';
import { Event } from '../types';

const CURRENCY_SYMBOLS: Record<string, string> = { EUR: '€', USD: '$', GBP: '£' };

export const EventDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [pricing, setPricing] = useState<EventPricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (id) {
      loadEvent(id);
    }
  }, [id]);

  const loadEvent = async (eventId: string) => {
    try {
      const [eventData, pricingData] = await Promise.all([
        eventsApi.getEventById(eventId),
        pricingApi.getEventPricing(eventId).catch(() => null),
      ]);
      setEvent(eventData);
      setPricing(pricingData);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης εκδήλωσης');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (value: number | null | undefined, currency: string = 'EUR') => {
    if (value == null) return '—';
    const symbol = CURRENCY_SYMBOLS[currency] || currency;
    return `${Number(value).toFixed(2)} ${symbol}`;
  };

  if (loading) {
    return <div className="text-center py-8">Φόρτωση εκδήλωσης...</div>;
  }

  if (error || !event) {
    return (
      <div className="bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
        {error || 'Η εκδήλωση δεν βρέθηκε'}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <Link to="/dashboard/events" className="text-blue-600 hover:text-blue-700">
          ← Πίσω στις Εκδηλώσεις
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        {event.coverImageUrl && (
          <img
            src={event.coverImageUrl}
            alt={event.title}
            className="w-full h-64 object-cover"
          />
        )}

        <div className="p-6 space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{event.title}</h1>
            <p className="text-gray-600">
              Δημιουργήθηκε στις {new Date(event.createdAt).toLocaleDateString()}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Πανεπιστήμιο</h3>
              <p className="text-lg text-gray-900">{event.university}</p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Τμήμα</h3>
              <p className="text-lg text-gray-900">{event.department}</p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Ημερομηνία</h3>
              <p className="text-lg text-gray-900">
                {new Date(event.date).toLocaleDateString()}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Τοποθεσία</h3>
              <p className="text-lg text-gray-900">{event.location}</p>
            </div>
          </div>

          {event.description && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Περιγραφή</h3>
              <p className="text-gray-900 whitespace-pre-wrap">{event.description}</p>
            </div>
          )}

          {event.photographer && (
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-1">Φωτογράφος</h3>
              <p className="text-gray-900">{event.photographer.fullName}</p>
              <p className="text-gray-600 text-sm">{event.photographer.email}</p>
            </div>
          )}

          {pricing && (
            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-3">Τιμολόγηση</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-600 mb-1">Μεμονωμένη Φωτογραφία</p>
                  <p className="text-2xl font-bold text-blue-700">
                    {formatPrice(pricing.singlePhotoPrice, pricing.currency)}
                  </p>
                </div>
                <div className="bg-green-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-600 mb-1">Πακέτο 5 Φωτογραφιών</p>
                  <p className="text-2xl font-bold text-green-700">
                    {formatPrice(pricing.fivePhotoPackPrice, pricing.currency)}
                  </p>
                </div>
                <div className="bg-purple-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-gray-600 mb-1">Πλήρες Gallery</p>
                  <p className="text-2xl font-bold text-purple-700">
                    {formatPrice(pricing.fullGalleryPrice, pricing.currency)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex space-x-4 pt-4 border-t">
            <Link
              to={`/dashboard/events/${event.id}/photos`}
              className="flex-1 text-center bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
            >
              Διαχείριση Φωτογραφιών
            </Link>
            <Link
              to={`/dashboard/events/${event.id}/edit`}
              className="flex-1 text-center bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
            >
              Επεξεργασία Εκδήλωσης
            </Link>
            <Link
              to="/dashboard/events"
              className="flex-1 text-center bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400"
            >
              Πίσω στη Λίστα
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
