import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  uploadSelfie,
  getMyProfile,
  deleteMyProfile,
  fetchMySelfieObjectUrl,
  CustomerFaceProfile,
} from '../api/customerFaceProfile';

const UploadSelfiePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const redirectTo = searchParams.get('redirect');
  const [profile, setProfile] = useState<CustomerFaceProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [selfieObjectUrl, setSelfieObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  // Load the selfie image bytes via authenticated endpoint whenever a profile exists.
  useEffect(() => {
    let revoked = false;
    let currentUrl: string | null = null;

    if (profile && profile.id) {
      fetchMySelfieObjectUrl()
        .then((url) => {
          if (revoked) {
            URL.revokeObjectURL(url);
            return;
          }
          currentUrl = url;
          setSelfieObjectUrl(url);
        })
        .catch(() => {
          if (!revoked) setSelfieObjectUrl(null);
        });
    } else {
      setSelfieObjectUrl(null);
    }

    return () => {
      revoked = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [profile?.id, profile?.updatedAt]);

  // Poll while profile is still being processed
  useEffect(() => {
    if (!profile) return;
    if (profile.processingStatus !== 'PENDING' && profile.processingStatus !== 'PROCESSING') return;

    const timer = setInterval(async () => {
      try {
        const data = await getMyProfile();
        if (data) setProfile(data);
        if (data && data.processingStatus !== 'PENDING' && data.processingStatus !== 'PROCESSING') {
          clearInterval(timer);
        }
      } catch {
        // ignore transient errors
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [profile?.id, profile?.processingStatus]);

  useEffect(() => {
    // Clean up preview URL when file changes
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await getMyProfile();
      setProfile(data);
    } catch (err: any) {
      // Ignore 404, means no profile yet
      if (err.response?.status !== 404) {
        setError(err.response?.data?.message || 'Failed to load profile');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (file: File | null) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }

    setSelectedFile(file);
    setError(null);
    setSuccess(null);

    // Create preview URL
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setUploading(true);
      setError(null);
      const data = await uploadSelfie(selectedFile, setUploadProgress);
      setProfile(data);
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(null);
      setUploadProgress(0);
      setSuccess(
        profile
          ? 'Face profile updated successfully!'
          : 'Face profile created successfully!'
      );
      // Auto-redirect after successful upload if redirect param is present
      if (redirectTo && redirectTo.startsWith('/')) {
        setTimeout(() => navigate(redirectTo), 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to upload selfie');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMyProfile();
      setProfile(null);
      setDeleteConfirm(false);
      setSuccess('Face profile deleted successfully');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete profile');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Προφίλ Προσώπου</h1>
        <p className="text-gray-600 mt-2">
          Ανεβάστε μια selfie για να σας βοηθήσουμε να βρείτε τις φωτογραφίες σας. Βεβαιωθείτε ότι το πρόσωπό σας είναι καθαρά ορατό.
        </p>
      </div>

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg">
          {success}
          {redirectTo && redirectTo.startsWith('/') && (
            <span className="ml-2">
              Μεταφορά σε λίγα δευτερόλεπτα...{' '}
              <a
                href={redirectTo}
                onClick={(e) => { e.preventDefault(); navigate(redirectTo); }}
                className="inline-block px-4 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700"
              >
                Συνέχεια τώρα →
              </a>
            </span>
          )}
        </div>
      )}

      {/* Current Profile */}
      {profile && !selectedFile && (
        <div className="mb-8 bg-white rounded-lg shadow-md overflow-hidden">
          <div className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Τρέχον Προφίλ</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Ανεβάστηκε στις {new Date(profile.createdAt).toLocaleDateString('el-GR')}
                </p>
              </div>
              <button
                onClick={() => setDeleteConfirm(true)}
                className="px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
              >
                Delete
              </button>
            </div>
            <div className="flex justify-center">
              {selfieObjectUrl ? (
                <img
                  src={selfieObjectUrl}
                  alt="Your face profile"
                  className="max-w-xs rounded-lg shadow"
                />
              ) : (
                <div className="w-48 h-48 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
                  Φόρτωση...
                </div>
              )}
            </div>
            {profile.processingStatus === 'FAILED' && (
              <div className="mt-4 p-3 bg-red-50 rounded-lg">
                <p className="text-sm text-red-700">
                  Η επεξεργασία απέτυχε. Δοκιμάστε να ανεβάσετε μια νέα selfie.
                </p>
              </div>
            )}
            {profile.processingStatus === 'PROCESSING' || profile.processingStatus === 'PENDING' ? (
              <div className="mt-4 p-3 bg-yellow-50 rounded-lg">
                <p className="text-sm text-yellow-700 animate-pulse">
                  Η selfie σας επεξεργάζεται... Περιμένετε λίγο.
                </p>
              </div>
            ) : profile.confidence != null ? (
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-900">
                  <span className="font-medium">Βεβαιότητα:</span>{' '}
                  {(profile.confidence * 100).toFixed(1)}%
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Upload Area */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-semibold mb-4">
          {profile ? 'Ενημέρωση Προφίλ Προσώπου' : 'Δημιουργία Προφίλ Προσώπου'}
        </h2>

        {!selectedFile ? (
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gray-400 transition-colors">
            <input
              type="file"
              id="selfie-upload"
              accept="image/*"
              onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
              className="hidden"
            />

            <svg
              className="mx-auto h-16 w-16 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>

            <p className="mt-4 text-sm text-gray-600">
              <label
                htmlFor="selfie-upload"
                className="text-blue-600 hover:text-blue-700 cursor-pointer font-medium"
              >
                Κάντε κλικ για ανέβασμα
              </label>{' '}
              μιας selfie
            </p>
            <p className="mt-2 text-xs text-gray-500">
              PNG, JPG, JPEG έως 10MB
            </p>
            <p className="mt-4 text-xs text-gray-600 max-w-md mx-auto">
              Συμβουλές: Χρησιμοποιήστε μια καθαρή φωτογραφία με το πρόσωπό σας από μπροστά και καλό φωτισμό. Μόνο ένα πρόσωπο πρέπει να είναι ορατό στη φωτογραφία.
            </p>
          </div>
        ) : (
          <div>
            {/* Preview */}
            <div className="mb-4">
              <img
                src={previewUrl || ''}
                alt="Preview"
                className="max-w-xs mx-auto rounded-lg shadow"
              />
            </div>

            {/* Info */}
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-700">
                <span className="font-medium">Αρχείο:</span> {selectedFile.name}
              </p>
              <p className="text-sm text-gray-700">
                <span className="font-medium">Μέγεθος:</span>{' '}
                {(selectedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-center gap-4">
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {uploading ? `Ανέβασμα... ${uploadProgress}%` : 'Ανέβασμα'}
              </button>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  if (previewUrl) {
                    URL.revokeObjectURL(previewUrl);
                  }
                  setPreviewUrl(null);
                }}
                disabled={uploading}
                className="px-6 py-2.5 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                Ακύρωση
              </button>
            </div>

            {uploading && (
              <div className="mt-4">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Requirements */}
        <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <h3 className="text-sm font-semibold text-yellow-900 mb-2">
            Απαιτήσεις:
          </h3>
          <ul className="text-sm text-yellow-800 space-y-1 list-disc list-inside">
            <li>Μόνο ένα πρόσωπο πρέπει να είναι ορατό στη φωτογραφία</li>
            <li>Το πρόσωπο πρέπει να είναι καθαρά ορατό και καλά φωτισμένο</li>
            <li>Φωτογραφία από μπροστά λειτουργεί καλύτερα</li>
            <li>Αποφύγετε γυαλιά ηλίου ή κάλυμμα προσώπου</li>
          </ul>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Διαγραφή Προφίλ Προσώπου;
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              Αυτό θα διαγράψει οριστικά το προφίλ προσώπου σας. Δεν θα μπορείτε να χρησιμοποιήσετε την αναζήτηση με βάση το πρόσωπο μέχρι να ανεβάσετε μια νέα selfie.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirm(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
              >
                Ακύρωση
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Διαγραφή
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadSelfiePage;
