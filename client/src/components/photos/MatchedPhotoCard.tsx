import React from 'react';
import { Match } from '../../types/match';

interface MatchedPhotoCardProps {
  match: Match;
  onClick: () => void;
  onHide: (matchId: string) => void;
  onAddToCart?: (photoId: string, eventId: string) => void;
  addingToCart?: boolean;
  inCart?: boolean;
}

export const MatchedPhotoCard: React.FC<MatchedPhotoCardProps> = ({
  match,
  onClick,
  onHide,
  onAddToCart,
  addingToCart = false,
  inCart = false,
}) => {
  const getMatchQuality = (score: number): { label: string; color: string } => {
    if (score >= 0.9) return { label: 'Αριστη Ταίριαση', color: 'bg-green-100 text-green-800' };
    if (score >= 0.8) return { label: 'Υψηλή Ταίριαση', color: 'bg-blue-100 text-blue-800' };
    if (score >= 0.7) return { label: 'Καλή Ταίριαση', color: 'bg-yellow-100 text-yellow-800' };
    return { label: 'Πιθανή Ταίριαση', color: 'bg-gray-100 text-gray-800' };
  };

  const matchQuality = getMatchQuality(match.similarityScore);

  return (
    <div className="group relative bg-white rounded-lg shadow hover:shadow-lg transition-shadow overflow-hidden">
      {/* Image */}
      <div
        className="aspect-square cursor-pointer overflow-hidden"
        onClick={onClick}
      >
        <img
          src={match.photo.urlWatermark || match.photo.urlPreview || ''}
          alt={match.photo.fileName}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
        />
      </div>

      {/* Overlay info */}
      <div className="absolute top-2 left-2 right-2 flex justify-between items-start">
        <span
          className={`px-2 py-1 text-xs font-medium rounded-full ${matchQuality.color}`}
        >
          {matchQuality.label}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onHide(match.id);
          }}
          className="bg-red-600 text-white p-1.5 rounded-full hover:bg-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
          title="Απόκρυψη αυτής της φωτογραφίας"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Bottom info */}
      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-gray-900">
            {(match.similarityScore * 100).toFixed(1)}% Ταίριαση
          </span>
          <button
            onClick={onClick}
            className="text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            Προβολή Λεπτομερειών
          </button>
        </div>
        <p className="text-xs text-gray-500 truncate">
          {match.event.title}
        </p>
        
        {/* Add to Cart Button */}
        {inCart ? (
          <div className="w-full mt-2 px-3 py-1.5 bg-green-100 text-green-700 text-sm font-medium rounded-md flex items-center justify-center">
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Στο Καλάθι
          </div>
        ) : onAddToCart && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(match.photo.id, match.event.id);
            }}
            disabled={addingToCart}
            className="w-full mt-2 px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {addingToCart ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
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
                Προσθήκη...
              </>
            ) : (
              <>
                <svg
                  className="w-4 h-4 mr-1.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                Προσθήκη στο Καλάθι
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
