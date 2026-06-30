import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { uploadPhotos, getEventPhotos, deletePhoto, getProcessingStatus, Photo } from '../api/photos';
import { eventsApi } from '../api/events';
import type { Event } from '../types';

const STATUS_LABELS: Record<Photo['processingStatus'], string> = {
  PENDING: 'Σε αναμονή',
  UPLOADED: 'Ανεβασμένη',
  PROCESSING: 'Επεξεργασία',
  WATERMARKED: 'Υδατογράφηση',
  PROCESSED: 'Έτοιμη',
  FAILED: 'Αποτυχία',
};

const STATUS_STYLES: Record<Photo['processingStatus'], string> = {
  PENDING: 'bg-gray-100 text-gray-700',
  UPLOADED: 'bg-blue-100 text-blue-700',
  PROCESSING: 'bg-yellow-100 text-yellow-700 animate-pulse',
  WATERMARKED: 'bg-indigo-100 text-indigo-700',
  PROCESSED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const EventPhotosPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<Event | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    loadEventAndPhotos();
  }, [eventId]);

  // ── Poll for processing status updates ─────────────────────────
  // Uses a ref so the timeout callback always reads the latest photos.
  const photosRef = useRef(photos);
  photosRef.current = photos;

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      const current = photosRef.current;
      const pendingIds = current
        .filter((p) =>
          ['PENDING', 'UPLOADED', 'PROCESSING', 'WATERMARKED'].includes(p.processingStatus),
        )
        .map((p) => p.id);

      if (pendingIds.length === 0 || !active) return;

      try {
        const statuses = await getProcessingStatus(pendingIds);
        if (!active) return;

        setPhotos((prev) =>
          prev.map((p) => {
            const update = statuses.find((s) => s.id === p.id);
            if (!update) return p;
            return {
              ...p,
              processingStatus: update.processingStatus,
              previewUrl: update.previewUrl || p.previewUrl,
              watermarkUrl: update.watermarkUrl || p.watermarkUrl,
              processedAt: update.processedAt || p.processedAt,
              _count: { ...p._count, faces: update.faceCount ?? p._count?.faces ?? 0 },
            };
          }),
        );
      } catch {
        // Silently ignore poll errors
      }

      // Schedule next poll if still needed
      if (active) {
        const stillPending = photosRef.current.some((p) =>
          ['PENDING', 'UPLOADED', 'PROCESSING', 'WATERMARKED'].includes(p.processingStatus),
        );
        if (stillPending) {
          timer = setTimeout(poll, 3000);
        }
      }
    };

    // Check if we need to start polling
    const hasPending = photos.some((p) =>
      ['PENDING', 'UPLOADED', 'PROCESSING', 'WATERMARKED'].includes(p.processingStatus),
    );
    if (hasPending) {
      timer = setTimeout(poll, 3000);
    }

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [photos]);

  const loadEventAndPhotos = async () => {
    if (!eventId) return;

    try {
      setLoading(true);
      setError(null);
      const [eventData, photosData] = await Promise.all([
        eventsApi.getEventById(eventId),
        getEventPhotos(eventId),
      ]);
      setEvent(eventData);
      setPhotos(photosData);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης φωτογραφιών');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;

    const fileArray = Array.from(files);
    const imageFiles = fileArray.filter((file) =>
      file.type.startsWith('image/')
    );

    if (imageFiles.length !== fileArray.length) {
      setError('Ορισμένα αρχεία παραλείφθηκαν. Επιτρέπονται μόνο αρχεία εικόνας.');
    }

    setSelectedFiles(imageFiles);
    setSuccess(null);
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
    if (!eventId || selectedFiles.length === 0) return;

    try {
      setUploading(true);
      setError(null);
      setSuccess(null);
      const uploadedPhotos = await uploadPhotos(
        eventId,
        selectedFiles,
        setUploadProgress
      );
      setPhotos([...uploadedPhotos, ...photos]);
      setSelectedFiles([]);
      setUploadProgress(0);
      setSuccess(`${uploadedPhotos.length} ${uploadedPhotos.length === 1 ? 'φωτογραφία ανέβηκε' : 'φωτογραφίες ανέβηκαν'} επιτυχώς!`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία ανεβάσματος φωτογραφιών');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    try {
      await deletePhoto(photoId);
      setPhotos(photos.filter((p) => p.id !== photoId));
      setDeleteConfirm(null);
      setSuccess('Η φωτογραφία διαγράφηκε επιτυχώς.');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία διαγραφής φωτογραφίας');
    }
  };

  // Stats
  const statusCounts = photos.reduce(
    (acc, p) => {
      acc[p.processingStatus] = (acc[p.processingStatus] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
  const totalFaces = photos.reduce((sum, p) => sum + (p._count?.faces || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-semibold text-gray-900">Η εκδήλωση δεν βρέθηκε</h2>
        <button
          onClick={() => navigate('/dashboard/events')}
          className="mt-4 text-blue-600 hover:text-blue-700"
        >
          Πίσω στις Εκδηλώσεις
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Breadcrumb + Header */}
      <div className="mb-6">
        <div className="flex items-center text-sm text-gray-500 mb-3">
          <Link to="/dashboard/events" className="hover:text-gray-700">
            Εκδηλώσεις
          </Link>
          <span className="mx-2">›</span>
          <Link to={`/dashboard/events/${eventId}`} className="hover:text-gray-700">
            {event.title}
          </Link>
          <span className="mx-2">›</span>
          <span className="text-gray-900">Φωτογραφίες</span>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Άλμπουμ Φωτογραφιών</h1>
            <p className="text-gray-500 mt-1">
              {event.title} · {event.university}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard/upload"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
            >
              Ανέβασμα Φωτογραφιών
            </Link>
            <Link
              to={`/dashboard/events/${eventId}`}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 text-sm font-medium"
            >
              Πίσω
            </Link>
          </div>
        </div>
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

      {/* Stats Bar */}
      {photos.length > 0 && (
        <div className="mb-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg shadow px-4 py-3">
            <p className="text-2xl font-bold text-gray-900">{photos.length}</p>
            <p className="text-xs text-gray-500">Σύνολο φωτογραφιών</p>
          </div>
          <div className="bg-white rounded-lg shadow px-4 py-3">
            <p className="text-2xl font-bold text-green-600">{statusCounts['PROCESSED'] || 0}</p>
            <p className="text-xs text-gray-500">Επεξεργασμένες</p>
          </div>
          <div className="bg-white rounded-lg shadow px-4 py-3">
            <p className="text-2xl font-bold text-yellow-600">
              {(statusCounts['PENDING'] || 0) + (statusCounts['UPLOADED'] || 0) + (statusCounts['PROCESSING'] || 0)}
            </p>
            <p className="text-xs text-gray-500">Σε εκκρεμότητα</p>
          </div>
          <div className="bg-white rounded-lg shadow px-4 py-3">
            <p className="text-2xl font-bold text-blue-600">{totalFaces}</p>
            <p className="text-xs text-gray-500">Πρόσωπα (σύνολο)</p>
          </div>
        </div>
      )}

      {/* Upload Area */}
      <div className="mb-6 bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Γρήγορο Ανέβασμα</h2>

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
            type="file"
            id="photo-upload"
            multiple
            accept="image/*"
            onChange={(e) => handleFileSelect(e.target.files)}
            className="hidden"
            disabled={uploading}
          />

          {selectedFiles.length === 0 ? (
            <>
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
                PNG, JPG, JPEG έως 10MB · Μέγιστο 15.000 αρχεία
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-gray-900">
                {selectedFiles.length} {selectedFiles.length !== 1 ? 'αρχεία' : 'αρχείο'}{' '}
                επιλεγμένα
              </p>
              <div className="mt-3 flex items-center justify-center gap-3">
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="px-5 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
                >
                  {uploading ? `Ανέβασμα... ${uploadProgress}%` : 'Ανέβασμα'}
                </button>
                <button
                  onClick={() => setSelectedFiles([])}
                  disabled={uploading}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                >
                  Ακύρωση
                </button>
              </div>
              {uploading && (
                <div className="mt-4 w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* View Mode Toggle + Photo Grid */}
      {photos.length > 0 ? (
        <>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {photos.length} {photos.length === 1 ? 'Φωτογραφία' : 'Φωτογραφίες'}
            </h2>
            <div className="flex rounded-md shadow-sm">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 text-sm rounded-l-md border ${
                  viewMode === 'grid'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                Πλέγμα
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 text-sm rounded-r-md border-t border-r border-b ${
                  viewMode === 'list'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                }`}
              >
                Λίστα
              </button>
            </div>
          </div>

          {viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="bg-white rounded-lg shadow overflow-hidden group relative"
                >
                  <div className="aspect-square relative bg-gray-100">
                    {photo.previewUrl ? (
                      <img
                        src={photo.previewUrl}
                        alt={photo.fileName}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-opacity flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <button
                        onClick={() => setDeleteConfirm(photo.id)}
                        className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700"
                      >
                        Διαγραφή
                      </button>
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[photo.processingStatus]}`}>
                        {STATUS_LABELS[photo.processingStatus]}
                      </span>
                      {photo._count && photo._count.faces > 0 && (
                        <span className="text-xs text-gray-500">
                          {photo._count.faces} {photo._count.faces !== 1 ? 'πρόσωπα' : 'πρόσωπο'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 truncate" title={photo.fileName}>
                      {photo.fileName}
                    </p>
                    <p className="text-xs text-gray-400">
                      {photo.width}×{photo.height} · {formatFileSize(photo.fileSize)}
                    </p>
                  </div>

                  {/* Delete Confirmation */}
                  {deleteConfirm === photo.id && (
                    <div className="absolute inset-0 bg-white bg-opacity-95 flex items-center justify-center p-4">
                      <div className="text-center">
                        <p className="text-sm font-medium text-gray-900 mb-3">
                          Διαγραφή αυτής της φωτογραφίας;
                        </p>
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => handleDelete(photo.id)}
                            className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700"
                          >
                            Διαγραφή
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="px-3 py-1.5 bg-gray-200 text-gray-700 text-sm rounded hover:bg-gray-300"
                          >
                            Ακύρωση
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            /* List View */
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Προεπισκόπηση</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Αρχείο</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Διαστάσεις</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Μέγεθος</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Κατάσταση</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Πρόσωπα</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Ημ/νία</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {photos.map((photo) => (
                    <tr key={photo.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="w-12 h-12 rounded bg-gray-100 overflow-hidden flex-shrink-0">
                          {photo.previewUrl ? (
                            <img
                              src={photo.previewUrl}
                              alt={photo.fileName}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">—</div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-900 truncate max-w-[200px]" title={photo.fileName}>
                          {photo.fileName}
                        </p>
                        <p className="text-xs text-gray-400">{photo.mimeType}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 hidden sm:table-cell">
                        {photo.width}×{photo.height}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 hidden sm:table-cell">
                        {formatFileSize(photo.fileSize)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_STYLES[photo.processingStatus]}`}>
                          {STATUS_LABELS[photo.processingStatus]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 hidden md:table-cell">
                        {photo._count?.faces || 0}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 hidden md:table-cell">
                        {new Date(photo.uploadedAt).toLocaleDateString('el-GR')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {deleteConfirm === photo.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleDelete(photo.id)}
                              className="text-xs px-2 py-1 bg-red-600 text-white rounded hover:bg-red-700"
                            >
                              Ναι
                            </button>
                            <button
                              onClick={() => setDeleteConfirm(null)}
                              className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
                            >
                              Όχι
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeleteConfirm(photo.id)}
                            className="text-xs text-red-600 hover:text-red-700"
                          >
                            Διαγραφή
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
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
          <h3 className="mt-2 text-sm font-medium text-gray-900">Δεν υπάρχουν φωτογραφίες</h3>
          <p className="mt-1 text-sm text-gray-500">
            Ανεβάστε φωτογραφίες για να ξεκινήσετε.
          </p>
          <Link
            to="/dashboard/upload"
            className="mt-4 inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
          >
            Ανέβασμα Φωτογραφιών
          </Link>
        </div>
      )}
    </div>
  );
};

export default EventPhotosPage;
