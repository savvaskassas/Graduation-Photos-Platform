import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Match } from '../../types/match';
import { CartItemType } from '../../types/cart';
import { getMyMatches, hideMatch } from '../../api/matches';
import { cartApi } from '../../api/cart';
import { MatchedPhotoCard } from '../../components/photos/MatchedPhotoCard';
import { PhotoPreviewModal } from '../../components/photos/PhotoPreviewModal';
import { Card, Button, Alert, EmptyState, SkeletonGrid } from '../../components/ui';

export const MyPhotosPage: React.FC = () => {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [addingToCartId, setAddingToCartId] = useState<string | null>(null);
  const [cartPhotoIds, setCartPhotoIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadMatches();
    loadCart();
  }, []);

  const loadMatches = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getMyMatches();
      setMatches(data.filter((m) => !m.isHidden));
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Αποτυχία φόρτωσης φωτογραφιών');
    } finally {
      setLoading(false);
    }
  };

  const loadCart = async () => {
    try {
      const cart = await cartApi.getCart();
      const ids = new Set(cart.items.filter((i) => i.photoId).map((i) => i.photoId!));
      setCartPhotoIds(ids);
    } catch {
      // ignore
    }
  };

  const handlePhotoClick = (match: Match) => {
    setSelectedMatch(match);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedMatch(null);
  };

  const handleHide = async (matchId: string) => {
    try {
      await hideMatch(matchId);
      setMatches((prev) => prev.filter((m) => m.id !== matchId));
      setBanner('Η φωτογραφία αποκρύφθηκε');
      setTimeout(() => setBanner(null), 2500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία απόκρυψης');
    }
  };

  const handleAddToCart = async (photoId: string, eventId: string) => {
    try {
      setAddingToCartId(photoId);
      await cartApi.addItem({ photoId, itemType: CartItemType.PHOTO, eventId });
      setCartPhotoIds((prev) => new Set([...prev, photoId]));
      setBanner('Προστέθηκε στο καλάθι');
      setTimeout(() => setBanner(null), 2500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία προσθήκης στο καλάθι');
    } finally {
      setAddingToCartId(null);
    }
  };

  const matchesByEvent = useMemo(() => {
    const groups = new Map<string, { event: Match['event']; items: Match[] }>();
    for (const m of matches) {
      const g = groups.get(m.eventId);
      if (g) g.items.push(m);
      else groups.set(m.eventId, { event: m.event, items: [m] });
    }
    return Array.from(groups.values());
  }, [matches]);

  const stats = useMemo(() => {
    const total = matches.length;
    const eventsCount = matchesByEvent.length;
    const avg = total > 0
      ? (matches.reduce((s, m) => s + m.similarityScore, 0) / total) * 100
      : 0;
    return { total, eventsCount, avg };
  }, [matches, matchesByEvent]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-ink-900">Οι Φωτογραφίες Μου</h1>
        <p className="mt-1 text-sm text-ink-500">
          Φωτογραφίες από εκδηλώσεις στις οποίες εντοπίσαμε το πρόσωπό σας
        </p>
      </div>

      {banner && <Alert tone="success">{banner}</Alert>}
      {error && (
        <Alert tone="danger" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Stats */}
      {!loading && matches.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card padded>
            <p className="text-xs uppercase tracking-wide text-ink-500">Συνολικές ταιριάσεις</p>
            <p className="mt-1 text-3xl font-bold text-ink-900">{stats.total}</p>
          </Card>
          <Card padded>
            <p className="text-xs uppercase tracking-wide text-ink-500">Εκδηλώσεις</p>
            <p className="mt-1 text-3xl font-bold text-ink-900">{stats.eventsCount}</p>
          </Card>
          <Card padded>
            <p className="text-xs uppercase tracking-wide text-ink-500">Μέσος όρος ομοιότητας</p>
            <p className="mt-1 text-3xl font-bold text-ink-900">{stats.avg.toFixed(0)}%</p>
          </Card>
        </div>
      )}

      {loading ? (
        <SkeletonGrid count={8} />
      ) : matches.length === 0 ? (
        <Card>
          <EmptyState
            icon={
              <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
            title="Δεν βρέθηκαν ταιριάσματα ακόμη"
            description="Βεβαιωθείτε ότι έχετε ανεβάσει selfie και αναζητήστε την εκδήλωσή σας."
            action={
              <div className="flex gap-2 justify-center">
                <Link to="/dashboard/my-profile">
                  <Button variant="secondary">Ανέβασμα Selfie</Button>
                </Link>
                <Link to="/photographers">
                  <Button>Αναζήτηση Εκδήλωσης</Button>
                </Link>
              </div>
            }
          />
        </Card>
      ) : (
        matchesByEvent.map(({ event, items }) => (
          <section key={event.id} className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-ink-100 pb-3">
              <div>
                <h2 className="text-xl font-semibold text-ink-900">{event.title}</h2>
                <p className="text-sm text-ink-500">
                  {event.university} • {new Date(event.date).toLocaleDateString('el-GR')}
                </p>
              </div>
              <span className="text-sm text-ink-500">
                {items.length} φωτογρ{items.length === 1 ? 'αφία' : 'αφίες'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((match) => (
                <MatchedPhotoCard
                  key={match.id}
                  match={match}
                  onClick={() => handlePhotoClick(match)}
                  onHide={handleHide}
                  onAddToCart={handleAddToCart}
                  addingToCart={addingToCartId === match.photo.id}
                  inCart={cartPhotoIds.has(match.photo.id)}
                />
              ))}
            </div>
          </section>
        ))
      )}

      {selectedMatch && (
        <PhotoPreviewModal
          match={selectedMatch}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          onHide={handleHide}
          onAddToCart={handleAddToCart}
          addingToCart={addingToCartId === selectedMatch.photo.id}
          inCart={cartPhotoIds.has(selectedMatch.photo.id)}
        />
      )}
    </div>
  );
};
