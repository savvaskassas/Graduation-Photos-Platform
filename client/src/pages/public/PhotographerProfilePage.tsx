import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  photographersApi,
  Photographer,
  PhotographerEvent,
} from '../../api/photographers';

export const PhotographerProfilePage: React.FC = () => {
  const { photographerId } = useParams<{ photographerId: string }>();
  const [photographer, setPhotographer] = useState<Photographer | null>(null);
  const [events, setEvents] = useState<PhotographerEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [error, setError] = useState('');

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [university, setUniversity] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');

  useEffect(() => {
    if (photographerId) {
      loadPhotographer();
    }
  }, [photographerId]);

  useEffect(() => {
    if (photographerId) {
      loadEvents();
    }
  }, [photographerId, search, university, department, year]);

  const loadPhotographer = async () => {
    try {
      setLoading(true);
      const data = await photographersApi.getPhotographerById(photographerId!);
      setPhotographer(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης φωτογράφου');
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    try {
      setEventsLoading(true);
      const result = await photographersApi.getPhotographerEvents(
        photographerId!,
        {
          search: search || undefined,
          university: university || undefined,
          department: department || undefined,
          year: year ? parseInt(year) : undefined,
        }
      );
      setEvents(result.events);
    } catch (err: any) {
      console.error('Error loading events:', err);
    } finally {
      setEventsLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setSearch('');
    setUniversity('');
    setDepartment('');
    setYear('');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 py-12 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Φόρτωση προφίλ...</p>
        </div>
      </div>
    );
  }

  if (error || !photographer) {
    return (
      <div className="min-h-screen bg-gray-100 py-12">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error || 'Ο φωτογράφος δεν βρέθηκε'}
          </div>
          <Link
            to="/photographers"
            className="inline-block mt-4 text-blue-600 hover:underline"
          >
            ← Πίσω στους Φωτογράφους
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Link */}
        <Link
          to="/photographers"
          className="inline-flex items-center text-blue-600 hover:underline mb-6"
        >
          ← Πίσω στους Φωτογράφους
        </Link>

        {/* Photographer Header */}
        <div className="bg-white rounded-lg shadow mb-8 overflow-hidden">
          <div className="md:flex">
            {/* Avatar */}
            <div className="md:w-1/3 bg-gray-200 flex items-center justify-center">
              {photographer.avatarUrl ? (
                <img
                  src={photographer.avatarUrl}
                  alt={photographer.displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg
                  className="w-32 h-32 text-gray-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </div>

            {/* Info */}
            <div className="md:w-2/3 p-6 md:p-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {photographer.displayName}
              </h1>
              {photographer.studioName && (
                <p className="text-xl text-blue-600 mb-3">
                  {photographer.studioName}
                </p>
              )}
              {photographer.city && (
                <p className="text-gray-600 mb-4">📍 {photographer.city}</p>
              )}
              {photographer.bio && (
                <p className="text-gray-700 mb-4">{photographer.bio}</p>
              )}
              <div className="flex items-center gap-4 pt-4 border-t">
                <div>
                  <span className="text-2xl font-bold text-blue-600">
                    {photographer.totalEvents}
                  </span>
                  <span className="text-gray-600 ml-2">Εκδηλώσεις</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Events Section */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            Εκδηλώσεις του {photographer.displayName}
          </h2>

          {/* Filters */}
          <form onSubmit={handleSearchSubmit} className="mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Αναζήτηση τίτλου, πανεπιστημίου..."
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                placeholder="Πανεπιστήμιο"
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Τμήμα"
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="Έτος"
                min="2000"
                max="2100"
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                >
                  Φίλτρο
                </button>
                {(search || university || department || year) && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                  >
                    Καθαρισμός
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Events List */}
          {eventsLoading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-4 text-gray-600">Φόρτωση εκδηλώσεων...</p>
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-600">
                Δεν βρέθηκαν εκδηλώσεις με αυτά τα κριτήρια
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map((event) => (
                <Link
                  key={event.id}
                  to={`/events/${event.id}`}
                  className="bg-gray-50 rounded-lg overflow-hidden hover:shadow-md transition-shadow border border-gray-200 group"
                >
                  {event.coverImageUrl && (
                    <img
                      src={event.coverImageUrl}
                      alt={event.title}
                      className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  )}
                  <div className="p-4">
                    <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-blue-600">
                      {event.title}
                    </h3>
                    <p className="text-sm text-gray-600 mb-1">
                      {event.university}
                    </p>
                    <p className="text-sm text-gray-600 mb-1">
                      {event.department}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(event.date).toLocaleDateString('el-GR')}
                    </p>
                    <div className="mt-3 pt-3 border-t flex items-center justify-between">
                      <span className="text-xs text-gray-500">
                        {event.photoCount} φωτογραφί{event.photoCount === 1 ? 'α' : 'ες'}
                      </span>
                      <span className="text-blue-600 text-sm font-medium group-hover:underline">
                        Προβολή →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
