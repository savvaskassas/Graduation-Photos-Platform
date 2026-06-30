import React from 'react';
import { Match } from '../../types/match';
import { MatchedPhotoCard } from './MatchedPhotoCard';

interface MatchedPhotoGridProps {
  matches: Match[];
  onPhotoClick: (match: Match) => void;
  onHide: (matchId: string) => void;
  onAddToCart?: (photoId: string, eventId: string) => void;
  addingToCart?: string | null;
}

export const MatchedPhotoGrid: React.FC<MatchedPhotoGridProps> = ({
  matches,
  onPhotoClick,
  onHide,
  onAddToCart,
  addingToCart = null,
}) => {
  if (matches.length === 0) {
    return (
      <div className="text-center py-16 bg-gray-50 rounded-lg">
        <svg
          className="mx-auto h-16 w-16 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <h3 className="mt-4 text-lg font-medium text-gray-900">
          No Photos Found
        </h3>
        <p className="mt-2 text-sm text-gray-600 max-w-md mx-auto">
          We couldn't find any photos matching your face profile.
          Try uploading a clearer selfie or check back later for new event photos.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {matches.map((match) => (
        <MatchedPhotoCard
          key={match.id}
          match={match}
          onClick={() => onPhotoClick(match)}
          onHide={onHide}
          onAddToCart={onAddToCart}
          addingToCart={addingToCart === match.photo.id}
        />
      ))}
    </div>
  );
};
