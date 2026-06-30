import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { eventsApi } from '../api/events';
import { pricingApi } from '../api/pricing';
import { UpdateEventInput } from '../types';

export const EditEventPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [formData, setFormData] = useState<UpdateEventInput>({
    title: '',
    university: '',
    department: '',
    date: '',
    location: '',
    description: '',
    coverImageUrl: '',
  });
  const [pricing, setPricing] = useState({
    singlePhotoPrice: '5.00',
    fivePhotoPackPrice: '',
    fullGalleryPrice: '',
    currency: 'EUR',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);

  useEffect(() => {
    if (id) {
      loadEvent(id);
    }
  }, [id]);

  const loadEvent = async (eventId: string) => {
    try {
      const [event, eventPricing] = await Promise.all([
        eventsApi.getEventById(eventId),
        pricingApi.getEventPricing(eventId).catch(() => null),
      ]);
      setFormData({
        title: event.title,
        university: event.university,
        department: event.department,
        date: event.date.split('T')[0],
        location: event.location,
        description: event.description || '',
        coverImageUrl: event.coverImageUrl || '',
      });
      if (eventPricing) {
        setPricing({
          singlePhotoPrice: String(eventPricing.singlePhotoPrice),
          fivePhotoPackPrice: eventPricing.fivePhotoPackPrice != null ? String(eventPricing.fivePhotoPackPrice) : '',
          fullGalleryPrice: eventPricing.fullGalleryPrice != null ? String(eventPricing.fullGalleryPrice) : '',
          currency: eventPricing.currency || 'EUR',
        });
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης εκδήλωσης');
    } finally {
      setFetchLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handlePricingChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setPricing({
      ...pricing,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;

    setError('');
    setLoading(true);

    try {
      await Promise.all([
        eventsApi.updateEvent(id, formData),
        pricingApi.updateEventPricing(id, {
          singlePhotoPrice: parseFloat(pricing.singlePhotoPrice) || 5,
          fivePhotoPackPrice: pricing.fivePhotoPackPrice ? parseFloat(pricing.fivePhotoPackPrice) : null,
          fullGalleryPrice: pricing.fullGalleryPrice ? parseFloat(pricing.fullGalleryPrice) : null,
          currency: pricing.currency || 'EUR',
        }),
      ]);
      navigate(`/dashboard/events/${id}`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία ενημέρωσης εκδήλωσης');
    } finally {
      setLoading(false);
    }
  };

  if (fetchLoading) {
    return <div className="text-center py-8">Φόρτωση εκδήλωσης...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Επεξεργασία Εκδήλωσης</h1>

      <div className="bg-white rounded-lg shadow p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700">
              Τίτλος Εκδήλωσης *
            </label>
            <input
              type="text"
              id="title"
              name="title"
              required
              value={formData.title}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="university" className="block text-sm font-medium text-gray-700">
              Πανεπιστήμιο *
            </label>
            <input
              type="text"
              id="university"
              name="university"
              required
              value={formData.university}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="department" className="block text-sm font-medium text-gray-700">
              Τμήμα *
            </label>
            <input
              type="text"
              id="department"
              name="department"
              required
              value={formData.department}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="date" className="block text-sm font-medium text-gray-700">
              Ημερομηνία Εκδήλωσης *
            </label>
            <input
              type="date"
              id="date"
              name="date"
              required
              value={formData.date}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="location" className="block text-sm font-medium text-gray-700">
              Τοποθεσία *
            </label>
            <input
              type="text"
              id="location"
              name="location"
              required
              value={formData.location}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700">
              Περιγραφή
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              value={formData.description}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="coverImageUrl" className="block text-sm font-medium text-gray-700">
              URL Εικόνας Εξωφύλλου
            </label>
            <input
              type="url"
              id="coverImageUrl"
              name="coverImageUrl"
              value={formData.coverImageUrl}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Pricing Section */}
          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Τιμολόγηση</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="singlePhotoPrice" className="block text-sm font-medium text-gray-700">
                  Τιμή Μεμονωμένης Φωτογραφίας *
                </label>
                <input
                  type="number"
                  id="singlePhotoPrice"
                  name="singlePhotoPrice"
                  step="0.01"
                  min="0.01"
                  required
                  value={pricing.singlePhotoPrice}
                  onChange={handlePricingChange}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="fivePhotoPackPrice" className="block text-sm font-medium text-gray-700">
                  Πακέτο 5 Φωτογραφιών
                </label>
                <input
                  type="number"
                  id="fivePhotoPackPrice"
                  name="fivePhotoPackPrice"
                  step="0.01"
                  min="0.01"
                  value={pricing.fivePhotoPackPrice}
                  onChange={handlePricingChange}
                  placeholder="Προαιρετικό"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="fullGalleryPrice" className="block text-sm font-medium text-gray-700">
                  Τιμή Πλήρους Gallery
                </label>
                <input
                  type="number"
                  id="fullGalleryPrice"
                  name="fullGalleryPrice"
                  step="0.01"
                  min="0.01"
                  value={pricing.fullGalleryPrice}
                  onChange={handlePricingChange}
                  placeholder="Προαιρετικό"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="currency" className="block text-sm font-medium text-gray-700">
                  Νόμισμα
                </label>
                <select
                  id="currency"
                  name="currency"
                  value={pricing.currency}
                  onChange={handlePricingChange}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="EUR">EUR (€)</option>
                  <option value="USD">USD ($)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex space-x-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Αποθήκευση...' : 'Αποθήκευση Αλλαγών'}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/dashboard/events/${id}`)}
              className="flex-1 bg-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-400"
            >
              Ακύρωση
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
