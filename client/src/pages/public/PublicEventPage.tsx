import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { publicEventsApi, PublicEvent, PreviewPhoto } from '../../api/publicEvents';
import { useAuth } from '../../context/AuthContext';

export const PublicEventPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [previewPhotos, setPreviewPhotos] = useState<PreviewPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const autoScanTriggered = useRef(false);

  useEffect(() => {
    if (eventId) {
      loadEvent();
      loadPreviewPhotos();
    }
  }, [eventId]);

  const loadEvent = async () => {
    try {
      setLoading(true);
      const data = await publicEventsApi.getPublicEvent(eventId!);
      setEvent(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης εκδήλωσης');
    } finally {
      setLoading(false);
    }
  };

  const loadPreviewPhotos = async () => {
    try {
      const photos = await publicEventsApi.getEventPreviewPhotos(eventId!, 12);
      setPreviewPhotos(photos);
    } catch (err: any) {
      console.error('Error loading preview photos:', err);
    }
  };

  const handleScanClick = useCallback(async () => {
    if (!user) {
      // Redirect to login, preserve event + scan intent
      navigate(`/login?redirect=${encodeURIComponent(`/events/${eventId}?action=scan`)}`);
      return;
    }

    if (user.role !== 'customer') {
      alert('Μόνο πελάτες μπορούν να σαρώσουν για φωτογραφίες');
      return;
    }

    try {
      setScanning(true);
      setError('');
      await publicEventsApi.scanEvent(eventId!);
      // Redirect to matches page
      navigate(`/events/${eventId}/my-matches`);
    } catch (err: any) {
      if (err.response?.data?.requiresFaceProfile) {
        // Redirect to selfie upload, preserve event + scan intent
        navigate(`/dashboard/my-profile?redirect=${encodeURIComponent(`/events/${eventId}?action=scan`)}`);
      } else if (err.response?.data?.requiresProcessing) {
        setError(
          'Η selfie σας βρίσκεται ακόμα υπό επεξεργασία. Παρακαλώ δοκιμάστε ξανά σε λίγο.'
        );
      } else {
        setError(
          err.response?.data?.message || 'Αποτυχία σάρωσης εκδήλωσης'
        );
      }
    } finally {
      setScanning(false);
    }
  }, [user, eventId, navigate]);

  // Auto-scan when returning from login/selfie with ?action=scan
  useEffect(() => {
    if (
      searchParams.get('action') === 'scan' &&
      user &&
      user.role === 'customer' &&
      !autoScanTriggered.current &&
      !loading
    ) {
      autoScanTriggered.current = true;
      // Clean the URL param before triggering
      setSearchParams({}, { replace: true });
      handleScanClick();
    }
  }, [searchParams, user, loading, handleScanClick, setSearchParams]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 py-12 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Φόρτωση εκδήλωσης...</p>
        </div>
      </div>
    );
  }

  if (error && !event) {
    return (
      <div className="min-h-screen bg-gray-100 py-12">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error}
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

  if (!event) return null;

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Link */}
        <Link
          to={`/photographers/${event.photographer.id}`}
          className="inline-flex items-center text-blue-600 hover:underline mb-6"
        >
          ← Πίσω στο Προφίλ Φωτογράφου
        </Link>

        {/* Event Header */}
        <div className="bg-white rounded-lg shadow overflow-hidden mb-8">
          {event.coverImageUrl && (
            <div className="w-full h-64 md:h-96 overflow-hidden">
              <img
                src={event.coverImageUrl}
                alt={event.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 md:p-8">
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
              {event.title}
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Πανεπιστήμιο
                </h3>
                <p className="text-gray-900">{event.university}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Τμήμα
                </h3>
                <p className="text-gray-900">{event.department}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Ημερομηνία
                </h3>
                <p className="text-gray-900">
                  {new Date(event.date).toLocaleDateString('el-GR', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">
                  Τοποθεσία
                </h3>
                <p className="text-gray-900">{event.location}</p>
              </div>
            </div>

            {event.description && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-500 mb-2">
                  Περιγραφή
                </h3>
                <p className="text-gray-700 whitespace-pre-line">
                  {event.description}
                </p>
              </div>
            )}

            <div className="border-t pt-6">
              <h3 className="text-sm font-medium text-gray-500 mb-2">
                Φωτογράφος
              </h3>
              <Link
                to={`/photographers/${event.photographer.id}`}
                className="flex items-center hover:text-blue-600 transition-colors"
              >
                {event.photographer.avatarUrl ? (
                  <img
                    src={event.photographer.avatarUrl}
                    alt={event.photographer.name}
                    className="w-12 h-12 rounded-full mr-3"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center mr-3">
                    <svg
                      className="w-6 h-6 text-gray-400"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                )}
                <div>
                  <p className="font-medium text-gray-900">
                    {event.photographer.name}
                  </p>
                  {event.photographer.studioName && (
                    <p className="text-sm text-gray-500">
                      {event.photographer.studioName}
                    </p>
                  )}
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Scan CTA */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg shadow-lg p-8 mb-8 text-center text-white">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">
            Βρείte τις Φωτογραφίες σας!
          </h2>
          <p className="text-blue-100 mb-6 max-w-2xl mx-auto">
            Χρησιμοποιήστε την τεχνολογία αναγνώρισης προσώπου για να βρείτε
            αυτόματα όλες τις φωτογραφίες σας από αυτή την εκδήλωση
          </p>

          {error && (
            <div className="bg-red-500 text-white px-4 py-3 rounded mb-4 max-w-md mx-auto">
              {error}
            </div>
          )}

          <button
            onClick={handleScanClick}
            disabled={scanning}
            className="inline-flex items-center px-8 py-4 bg-white text-blue-600 rounded-lg text-lg font-semibold hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            {scanning ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-3 h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Σάρωση...
              </>
            ) : (
              <>
                <svg
                  className="w-6 h-6 mr-2"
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
                Βρείτε τις Φωτογραφίες Μου
              </>
            )}
          </button>

          {!user && (
            <p className="text-blue-100 text-sm mt-4">
              Θα σας μεταφέρουμε στη σύνδεση αν χρειάζεται
            </p>
          )}
        </div>

        {/* Preview Gallery */}
        {previewPhotos.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              Προεπισκόπηση Φωτογραφιών
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {previewPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="aspect-square bg-gray-200 rounded-lg overflow-hidden"
                >
                  {(photo.watermarkUrl || photo.previewUrl) ? (
                    <img
                      src={photo.watermarkUrl || photo.previewUrl}
                      alt={photo.fileName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <svg
                        className="w-12 h-12 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className="text-center text-gray-500 text-sm mt-6">
              Συνολικά {event.photoCount} φωτογραφίες διαθέσιμες
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
