import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { publicEventsApi, EventMatch } from '../../api/publicEvents';
import { cartApi } from '../../api/cart';
import { CartItemType } from '../../types/cart';
import { useAuth } from '../../context/AuthContext';
import { MatchedPhotoCard } from '../../components/photos/MatchedPhotoCard';
import { PhotoPreviewModal } from '../../components/photos/PhotoPreviewModal';

export const EventMatchesPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const { user } = useAuth();

  const [matches, setMatches] = useState<EventMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMatch, setSelectedMatch] = useState<EventMatch | null>(null);
  const [addingToCartId, setAddingToCartId] = useState<string | null>(null);
  const [cartPhotoIds, setCartPhotoIds] = useState<Set<string>>(new Set());
  const [cartSuccess, setCartSuccess] = useState('');

  useEffect(() => {
    // Auth/role guards are handled by ProtectedRoute wrapper.
    // Only load matches when we have a valid user and eventId.
    if (user && user.role === 'customer' && eventId) {
      loadMatches();
    }
  }, [eventId, user]);

  const loadMatches = async () => {
    try {
      setLoading(true);
      const data = await publicEventsApi.getEventMatches(eventId!);
      setMatches(data);

      // Load existing cart to mark which photos are already added
      try {
        const cartData = await cartApi.getCart() as any;
        const cart = cartData?.cart ?? cartData;
        if (cart?.items) {
          setCartPhotoIds(new Set(
            cart.items.filter((i: any) => i.photoId).map((i: any) => i.photoId)
          ));
        }
      } catch {
        // Cart may not exist yet — that's fine
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Αποτυχία φόρτωσης αποτελεσμάτων'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleHideMatch = async (matchId: string) => {
    try {
      const axios = (await import('../../api/axios')).default;
      await axios.patch(`/matches/${matchId}/hide`);
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
      if (selectedMatch?.id === matchId) {
        setSelectedMatch(null);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία απόκρυψης φωτογραφίας');
    }
  };

  const handleAddToCart = async (photoId: string, eventIdParam: string) => {
    setAddingToCartId(photoId);
    setError('');
    setCartSuccess('');
    try {
      await cartApi.addItem({
        photoId,
        itemType: CartItemType.PHOTO,
        eventId: eventIdParam,
      });
      setCartPhotoIds((prev) => new Set(prev).add(photoId));
      setCartSuccess('Η φωτογραφία προστέθηκε στο καλάθι!');
      setTimeout(() => setCartSuccess(''), 3000);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Αποτυχία προσθήκης στο καλάθι';
      setError(msg);
    } finally {
      setAddingToCartId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 py-12 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Φόρτωση αποτελεσμάτων...</p>
        </div>
      </div>
    );
  }

  const eventInfo = matches[0]?.event;

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            to={`/events/${eventId}`}
            className="inline-flex items-center text-blue-600 hover:underline mb-4"
          >
            ← Πίσω στην Εκδήλωση
          </Link>

          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Οι Φωτογραφίες Μου
          </h1>
          {eventInfo && (
            <p className="text-gray-600">
              {eventInfo.title} • {eventInfo.university}
            </p>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {/* Cart Success */}
        {cartSuccess && (
          <div className="mb-6 bg-green-50 border border-green-400 text-green-700 px-4 py-3 rounded">
            {cartSuccess}
          </div>
        )}

        {/* Stats */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Βρέθηκαν Αποτελέσματα</p>
              <p className="text-3xl font-bold text-blue-600">
                {matches.length}
              </p>
            </div>
            <svg
              className="w-16 h-16 text-blue-600"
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
        </div>

        {/* Empty State */}
        {matches.length === 0 ? (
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
                d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Δεν βρέθηκαν φωτογραφίες
            </h3>
            <p className="text-gray-600 mb-6">
              Δεν βρήκαμε φωτογραφίες που να ταιριάζουν με το προφίλ σας σε αυτή
              την εκδήλωση.
            </p>
            <div className="flex gap-4 justify-center">
              <Link
                to={`/events/${eventId}`}
                className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
              >
                Πίσω στην Εκδήλωση
              </Link>
              <Link
                to="/dashboard/my-profile"
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Ενημέρωση Προφίλ
              </Link>
            </div>
          </div>
        ) : (
          /* Matches Grid */
          <div>
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-gray-600">
                Ταξινόμηση κατά ομοιότητα (υψηλότερη πρώτα)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {matches.map((match) => (
                <MatchedPhotoCard
                  key={match.id}
                  match={{
                    id: match.id,
                    customerId: '',
                    eventId: match.event.id,
                    photoId: match.photo.id,
                    faceDetectionId: '',
                    updatedAt: match.createdAt,
                    photo: {
                      id: match.photo.id,
                      urlPreview: match.photo.previewUrl || '',
                      urlWatermark: match.photo.watermarkUrl || match.photo.previewUrl || '',
                      fileName: match.photo.fileName,
                      width: match.photo.width ?? null,
                      height: match.photo.height ?? null,
                    },
                    event: match.event,
                    similarityScore: match.similarityScore,
                    faceDetection: {
                      boundingBoxX: 0,
                      boundingBoxY: 0,
                      boundingBoxWidth: 0,
                      boundingBoxHeight: 0,
                      confidence: match.face.confidence,
                    },
                    isHidden: false,
                    createdAt: match.createdAt,
                  }}
                  onClick={() => setSelectedMatch(match)}
                  onHide={handleHideMatch}
                  onAddToCart={cartPhotoIds.has(match.photo.id) ? undefined : handleAddToCart}
                  addingToCart={addingToCartId === match.photo.id}
                  inCart={cartPhotoIds.has(match.photo.id)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Photo Preview Modal */}
        {selectedMatch && (
          <PhotoPreviewModal
            match={{
              id: selectedMatch.id,
              customerId: '',
              eventId: selectedMatch.event.id,
              photoId: selectedMatch.photo.id,
              faceDetectionId: '',
              updatedAt: selectedMatch.createdAt,
              photo: {
                id: selectedMatch.photo.id,
                urlPreview: selectedMatch.photo.previewUrl || '',
                urlWatermark: selectedMatch.photo.watermarkUrl || selectedMatch.photo.previewUrl || '',
                fileName: selectedMatch.photo.fileName,
                width: selectedMatch.photo.width ?? null,
                height: selectedMatch.photo.height ?? null,
              },
              event: selectedMatch.event,
              similarityScore: selectedMatch.similarityScore,
              faceDetection: {
                boundingBoxX: 0,
                boundingBoxY: 0,
                boundingBoxWidth: 0,
                boundingBoxHeight: 0,
                confidence: selectedMatch.face.confidence,
              },
              isHidden: false,
              createdAt: selectedMatch.createdAt,
            }}
            isOpen={!!selectedMatch}
            onClose={() => setSelectedMatch(null)}
            onHide={handleHideMatch}
            onAddToCart={cartPhotoIds.has(selectedMatch.photo.id) ? undefined : (photoId, evtId) => handleAddToCart(photoId, evtId)}
            addingToCart={addingToCartId === selectedMatch.photo.id}
            inCart={cartPhotoIds.has(selectedMatch.photo.id)}
          />
        )}
      </div>
    </div>
  );
};
