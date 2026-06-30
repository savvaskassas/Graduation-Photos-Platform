import React from 'react';
import { Match } from '../../types/match';

interface PhotoPreviewModalProps {
  match: Match;
  isOpen: boolean;
  onClose: () => void;
  onHide: (matchId: string) => void;
  onAddToCart?: (photoId: string, eventId: string) => void;
  addingToCart?: boolean;
  inCart?: boolean;
}

export const PhotoPreviewModal: React.FC<PhotoPreviewModalProps> = ({
  match,
  isOpen,
  onClose,
  onHide,
  onAddToCart,
  addingToCart = false,
  inCart = false,
}) => {
  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleHide = () => {
    onHide(match.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 p-4"
      onClick={handleBackdropClick}
    >
      <div className="relative bg-white rounded-lg shadow-xl max-w-4xl max-h-[90vh] overflow-auto">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 bg-white rounded-full p-2 shadow-lg hover:bg-gray-100"
        >
          <svg
            className="w-6 h-6"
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

        {/* Image */}
        <div className="p-4">
          <img
            src={match.photo.urlWatermark || match.photo.urlPreview || ''}
            alt={match.photo.fileName}
            className="w-full h-auto rounded-lg"
          />
        </div>

        {/* Info and actions */}
        <div className="p-6 border-t space-y-4">
          {/* Event info */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {match.event.title}
            </h3>
            <p className="text-sm text-gray-600">
              {match.event.university} · {match.event.department}
            </p>
            <p className="text-sm text-gray-500">
              {new Date(match.event.date).toLocaleDateString('el-GR')}
            </p>
          </div>

          {/* Match info */}
          <div className="flex items-center gap-4">
            <div>
              <span className="text-sm font-medium text-gray-700">Βαθμός Ταίριασης:</span>
              <span className="ml-2 text-lg font-semibold text-blue-600">
                {(match.similarityScore * 100).toFixed(1)}%
              </span>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-700">Βεβαιότητα Προσώπου:</span>
              <span className="ml-2 text-sm text-gray-600">
                {(match.faceDetection.confidence * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleHide}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
            >
              Δεν Είμαι Εγώ - Απόκρυψη Φωτογραφίας
            </button>
            {inCart ? (
              <div className="flex-1 px-4 py-2 bg-green-100 text-green-700 rounded-md flex items-center justify-center font-medium">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Στο Καλάθι
              </div>
            ) : onAddToCart ? (
              <button
                onClick={() => onAddToCart(match.photo.id, match.event.id)}
                disabled={addingToCart}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {addingToCart ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Προσθήκη...
                  </>
                ) : (
                  'Προσθήκη στο Καλάθι'
                )}
              </button>
            ) : (
              <button
                className="flex-1 px-4 py-2 bg-gray-300 text-gray-500 rounded-md cursor-not-allowed"
                disabled
              >
                Προσθήκη στο Καλάθι
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
