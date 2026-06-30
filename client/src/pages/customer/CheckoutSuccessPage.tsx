import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ordersApi } from '../../api/orders';

/**
 * After the cart creates an order, the user is sent here with `?orderId=...`.
 * This page simulates the payment (POST /orders/:id/pay) and shows the result.
 *
 * Stripe swap: this is also the Stripe `success_url`. When Stripe is enabled,
 * the order will already be PAID via webhook by the time we arrive — the
 * `payOrder` call becomes a no-op (idempotent on the backend) or is removed.
 */
export const CheckoutSuccessPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<'processing' | 'success' | 'error'>('processing');
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const id = searchParams.get('orderId');
    if (!id) {
      setError('Δεν παρεχώρησε αναγνωριστικό παραγγελίας');
      setState('error');
      return;
    }
    setOrderId(id);
    (async () => {
      try {
        await ordersApi.payOrder(id);
        setState('success');
      } catch (err: any) {
        setError(err.response?.data?.message || 'Η πληρωμή απέτυχε');
        setState('error');
      }
    })();
  }, [searchParams]);

  if (state === 'processing') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Επεξεργασία πληρωμής...</p>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full text-center bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-2xl font-bold text-gray-900">Η Πληρωμή Απέτυχε</h1>
          <p className="mt-2 text-gray-600">{error}</p>
          <div className="mt-6 space-y-3">
            {orderId && (
              <button
                onClick={() => navigate(`/dashboard/orders/${orderId}`)}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Προβολή Παραγγελίας
              </button>
            )}
            <button
              onClick={() => navigate('/dashboard/cart')}
              className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
            >
              Επιστροφή στο Καλάθι
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full text-center bg-white rounded-lg shadow-lg p-8">
        <h1 className="text-2xl font-bold text-gray-900">Επιτυχής Πληρωμή!</h1>
        <p className="mt-2 text-gray-600">Η παραγγελία σας επιβεβαιώθηκε και μπορείτε τώρα να κατεβάσετε τις φωτογραφίες σας.</p>
        {orderId && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Αναγνωριστικό Παραγγελίας</p>
            <p className="text-sm font-mono text-gray-900">#{orderId.substring(0, 8)}</p>
          </div>
        )}
        <div className="mt-6 space-y-3">
          {orderId && (
            <button
              onClick={() => navigate(`/dashboard/orders/${orderId}`)}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              Προβολή Παραγγελίας & Λήψη Φωτογραφιών
            </button>
          )}
          <button
            onClick={() => navigate('/dashboard/orders')}
            className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
          >
            Προβολή Όλων των Παραγγελιών
          </button>
        </div>
      </div>
    </div>
  );
};
