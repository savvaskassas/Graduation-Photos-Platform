import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { eventsApi } from '../api/events';
import { uploadPhotos, Photo } from '../api/photos';
import type { Event } from '../types';

interface FilePreview {
  file: File;
  previewUrl: string;
}

const UploadPhotosPage: React.FC = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<FilePreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploadedPhotos, setUploadedPhotos] = useState<Photo[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadEvents();
  }, []);

  // Cleanup preview URLs on unmount
  useEffect(() => {
    return () => {
      selectedFiles.forEach((fp) => URL.revokeObjectURL(fp.previewUrl));
    };
  }, [selectedFiles]);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const data = await eventsApi.getMyEvents();
      setEvents(data);
      if (data.length === 1) {
        setSelectedEventId(data[0].id);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης εκδηλώσεων');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;

    const fileArray = Array.from(files);
    const imageFiles = fileArray.filter((f) => f.type.startsWith('image/'));

    if (imageFiles.length !== fileArray.length) {
      setError('Ορισμένα αρχεία παραλείφθηκαν. Επιτρέπονται μόνο εικόνες.');
    }

    const oversized = imageFiles.filter((f) => f.size > 10 * 1024 * 1024);
    if (oversized.length > 0) {
      setError(`${oversized.length} αρχεία υπερβαίνουν το όριο 10MB και παραλείφθηκαν.`);
      const valid = imageFiles.filter((f) => f.size <= 10 * 1024 * 1024);
      if (valid.length === 0) return;
      const previews = valid.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      setSelectedFiles((prev) => [...prev, ...previews]);
      return;
    }

    const previews = imageFiles.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setSelectedFiles((prev) => [...prev, ...previews]);
    setSuccess(null);
    setUploadedPhotos([]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => {
      const removed = prev[index];
      URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const clearFiles = () => {
    selectedFiles.forEach((fp) => URL.revokeObjectURL(fp.previewUrl));
    setSelectedFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files);
    }
  };

  const handleUpload = async () => {
    if (!selectedEventId || selectedFiles.length === 0) return;

    try {
      setUploading(true);
      setError(null);
      setSuccess(null);
      setUploadProgress(0);

      const files = selectedFiles.map((fp) => fp.file);
      const photos = await uploadPhotos(selectedEventId, files, setUploadProgress);

      setUploadedPhotos(photos);
      setSuccess(
        `${photos.length} ${photos.length === 1 ? 'φωτογραφία ανέβηκε' : 'φωτογραφίες ανέβηκαν'} επιτυχώς!`
      );
      clearFiles();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία ανεβάσματος φωτογραφιών');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Ανέβασμα Φωτογραφιών</h1>
        <p className="mt-1 text-gray-500">
          Επιλέξτε εκδήλωση και ανεβάστε φωτογραφίες
        </p>
      </div>

      {/* Alerts */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700 ml-4">✕</button>
        </div>
      )}
      {success && (
        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} className="text-green-500 hover:text-green-700 ml-4">✕</button>
        </div>
      )}

      {/* Event Selector */}
      <div className="mb-6 bg-white rounded-lg shadow p-6">
        <label htmlFor="event-select" className="block text-sm font-medium text-gray-700 mb-2">
          Εκδήλωση
        </label>
        {events.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-gray-500 mb-3">Δεν έχετε δημιουργήσει εκδηλώσεις ακόμα.</p>
            <Link
              to="/dashboard/events/new"
              className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
            >
              Δημιουργία Εκδήλωσης
            </Link>
          </div>
        ) : (
          <select
            id="event-select"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setUploadedPhotos([]);
              setSuccess(null);
            }}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            disabled={uploading}
          >
            <option value="">-- Επιλέξτε εκδήλωση --</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title} — {event.university}
                {event.date ? ` (${new Date(event.date).toLocaleDateString('el-GR')})` : ''}
              </option>
            ))}
          </select>
        )}
        {selectedEvent && (
          <p className="mt-2 text-xs text-gray-500">
            {selectedEvent.university} · {selectedEvent.department}
            {selectedEvent.location ? ` · ${selectedEvent.location}` : ''}
          </p>
        )}
      </div>

      {/* Upload Area */}
      {selectedEventId && (
        <div className="mb-6 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Αρχεία Φωτογραφιών</h2>

          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              id="photo-upload"
              multiple
              accept="image/*"
              onChange={(e) => handleFileSelect(e.target.files)}
              className="hidden"
              disabled={uploading}
            />

            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              stroke="currentColor"
              fill="none"
              viewBox="0 0 48 48"
            >
              <path
                d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className="mt-2 text-sm text-gray-600">
              Σύρετε και αποθέστε φωτογραφίες εδώ, ή{' '}
              <label
                htmlFor="photo-upload"
                className="text-blue-600 hover:text-blue-700 cursor-pointer font-medium"
              >
                περιηγηθείτε
              </label>
            </p>
            <p className="mt-1 text-xs text-gray-500">
              PNG, JPG, JPEG έως 10MB · Μέγιστο 15.000 αρχεία ανά ανέβασμα
            </p>
          </div>

          {/* Selected Files Preview */}
          {selectedFiles.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-700">
                  {selectedFiles.length} {selectedFiles.length === 1 ? 'αρχείο' : 'αρχεία'} επιλεγμένα
                  <span className="text-gray-400 ml-2">
                    ({formatFileSize(selectedFiles.reduce((sum, fp) => sum + fp.file.size, 0))} σύνολο)
                  </span>
                </h3>
                <button
                  onClick={clearFiles}
                  disabled={uploading}
                  className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50"
                >
                  Αφαίρεση όλων
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {selectedFiles.map((fp, index) => (
                  <div key={index} className="relative group">
                    <div className="aspect-square rounded-lg overflow-hidden bg-gray-100">
                      <img
                        src={fp.previewUrl}
                        alt={fp.file.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {!uploading && (
                      <button
                        onClick={() => removeFile(index)}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow"
                      >
                        ✕
                      </button>
                    )}
                    <p className="mt-1 text-xs text-gray-500 truncate">{fp.file.name}</p>
                    <p className="text-xs text-gray-400">{formatFileSize(fp.file.size)}</p>
                  </div>
                ))}
              </div>

              {/* Upload Button & Progress */}
              <div className="mt-6">
                {uploading ? (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-blue-700">Ανέβασμα...</span>
                      <span className="text-sm text-blue-700">{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button
                      onClick={handleUpload}
                      className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium text-sm transition-colors"
                    >
                      Ανέβασμα {selectedFiles.length} {selectedFiles.length === 1 ? 'φωτογραφίας' : 'φωτογραφιών'}
                    </button>
                    <button
                      onClick={clearFiles}
                      className="px-4 py-2.5 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 text-sm transition-colors"
                    >
                      Ακύρωση
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Uploaded Photos Result */}
      {uploadedPhotos.length > 0 && (
        <div className="mb-6 bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Ανεβασμένες Φωτογραφίες
            </h2>
            <Link
              to={`/dashboard/events/${selectedEventId}/photos`}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              Δείτε όλες τις φωτογραφίες →
            </Link>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {uploadedPhotos.map((photo) => (
              <div key={photo.id} className="relative">
                <div className="aspect-square rounded-lg overflow-hidden bg-gray-100">
                  <img
                    src={photo.previewUrl}
                    alt={photo.fileName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="mt-1 flex items-center gap-1">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      photo.processingStatus === 'PROCESSED'
                        ? 'bg-green-500'
                        : photo.processingStatus === 'FAILED'
                        ? 'bg-red-500'
                        : 'bg-yellow-500'
                    }`}
                  />
                  <span className="text-xs text-gray-500">{photo.processingStatus}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Links */}
      {selectedEventId && !uploading && selectedFiles.length === 0 && (
        <div className="bg-gray-50 rounded-lg p-4 flex items-center justify-between">
          <span className="text-sm text-gray-600">
            Διαχειριστείτε όλες τις φωτογραφίες αυτής της εκδήλωσης
          </span>
          <Link
            to={`/dashboard/events/${selectedEventId}/photos`}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            Διαχείριση Φωτογραφιών →
          </Link>
        </div>
      )}
    </div>
  );
};

export default UploadPhotosPage;
