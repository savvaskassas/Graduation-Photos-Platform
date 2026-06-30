Headerimport React from 'react';
import { useNavigate } from 'react-router-dom';

export const CheckoutCancelPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full text-center">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto">
            <svg
              className="w-8 h-8 text-yellow-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-gray-900">Ακυρώθηκε η Πληρωμή</h1>
          <p className="mt-2 text-gray-600">
            Ακυρώσατε τη διαδικασία πληρωμής. Τα προϊόντα του καλαθιού σας είναι ακόμα αποθηκευμένα.
          </p>

          <div className="mt-6 space-y-3">
            <button
              onClick={() => navigate('/dashboard/cart')}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              Επιστροφή στο Καλάθι
            </button>
            <button
              onClick={() => navigate('/dashboard/my-photos')}
              className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Συνέχεια Αγορών
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full px-4 py-2 text-gray-600 hover:text-gray-700"
            >
              Μετάβαση στον Πίνακα Ελέγχου
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
