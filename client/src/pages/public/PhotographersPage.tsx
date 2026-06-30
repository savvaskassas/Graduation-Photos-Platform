import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { photographersApi, Photographer } from '../../api/photographers';

export const PhotographersPage: React.FC = () => {
  const [photographers, setPhotographers] = useState<Photographer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  useEffect(() => {
    loadPhotographers();
  }, [search]);

  const loadPhotographers = async () => {
    try {
      setLoading(true);
      const result = await photographersApi.getPhotographers({
        search: search || undefined,
      });
      setPhotographers(result.photographers);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης φωτογράφων');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Βρείτε τον Φωτογράφο σας
          </h1>
          <p className="text-gray-600">
            Αναζητήστε φωτογράφους για να δείτε τις εκδηλώσεις τους
          </p>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="mb-8">
          <div className="flex gap-3">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Αναζήτηση με όνομα ή studio..."
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              Αναζήτηση
            </button>
          </div>
        </form>

        {/* Error */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            <p className="mt-4 text-gray-600">Φόρτωση φωτογράφων...</p>
          </div>
        ) : photographers.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <svg
              className="mx-auto h-16 w-16 text-gray-400 mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Δεν βρέθηκαν φωτογράφοι
            </h3>
            <p className="text-gray-600">
              Δοκιμάστε μια διαφορετική αναζήτηση
            </p>
          </div>
        ) : (
          /* Photographers Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {photographers.map((photographer) => (
              <Link
                key={photographer.id}
                to={`/photographers/${photographer.id}`}
                className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow overflow-hidden group"
              >
                {/* Avatar */}
                <div className="aspect-square bg-gray-200 flex items-center justify-center overflow-hidden">
                  {photographer.avatarUrl ? (
                    <img
                      src={photographer.avatarUrl}
                      alt={photographer.displayName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <svg
                      className="w-24 h-24 text-gray-400"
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
                <div className="p-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    {photographer.displayName}
                  </h3>
                  {photographer.studioName && (
                    <p className="text-sm text-blue-600 mb-2">
                      {photographer.studioName}
                    </p>
                  )}
                  {photographer.city && (
                    <p className="text-sm text-gray-500 mb-2">
                      📍 {photographer.city}
                    </p>
                  )}
                  {photographer.bio && (
                    <p className="text-sm text-gray-600 line-clamp-2 mb-3">
                      {photographer.bio}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-3 border-t">
                    <span className="text-sm text-gray-500">
                      {photographer.totalEvents} εκδηλώσ{photographer.totalEvents === 1 ? 'η' : 'εις'}
                    </span>
                    <span className="text-blue-600 text-sm font-medium group-hover:underline">
                      Προβολή Προφίλ →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
