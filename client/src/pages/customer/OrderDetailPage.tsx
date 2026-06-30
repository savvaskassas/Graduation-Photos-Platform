import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Order, OrderStatus } from '../../types/order';
import { ordersApi } from '../../api/orders';
import { downloadsApi } from '../../api/downloads';

const statusColors: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'bg-gray-100 text-gray-800',
  [OrderStatus.CHECKOUT_CREATED]: 'bg-yellow-100 text-yellow-800',
  [OrderStatus.PAID]: 'bg-green-100 text-green-800',
  [OrderStatus.FAILED]: 'bg-red-100 text-red-800',
  [OrderStatus.CANCELLED]: 'bg-gray-100 text-gray-600',
  [OrderStatus.REFUNDED]: 'bg-purple-100 text-purple-800',
};

const statusLabels: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'Εκκρεμεί',
  [OrderStatus.CHECKOUT_CREATED]: 'Δημιουργήθηκε Ολοκλήρωση',
  [OrderStatus.PAID]: 'Πληρώθηκε',
  [OrderStatus.FAILED]: 'Αποτυχία Πληρωμής',
  [OrderStatus.CANCELLED]: 'Ακυρώθηκε',
  [OrderStatus.REFUNDED]: 'Επιστράφηκε',
};

export const OrderDetailPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingPhoto, setDownloadingPhoto] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (orderId) {
      loadOrder();
    }
  }, [orderId]);

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await ordersApi.getOrder(orderId!);
      setOrder(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης παραγγελίας');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPhoto = async (photoId: string, fallbackFileName?: string) => {
    try {
      setDownloadingPhoto(photoId);
      const { blob, fileName } = await downloadsApi.downloadPhotoFile(photoId);
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName || fallbackFileName || `photo-${photoId}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Αποτυχία λήψης φωτογραφίας');
    } finally {
      setDownloadingPhoto(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Φόρτωση παραγγελίας...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error || 'Η παραγγελία δεν βρέθηκε'}</p>
        </div>
        <button
          onClick={() => navigate('/dashboard/orders')}
          className="mt-4 text-blue-600 hover:text-blue-700"
        >
          ← Επιστροφή στις Παραγγελίες
        </button>
      </div>
    );
  }

  const isPaid = order.status === OrderStatus.PAID;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        onClick={() => navigate('/dashboard/orders')}
        className="mb-6 text-blue-600 hover:text-blue-700 flex items-center"
      >
        <svg className="h-5 w-5 mr-1" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z"
            clipRule="evenodd"
          />
        </svg>
        Επιστροφή στις Παραγγελίες
      </button>

      <div className="bg-white shadow rounded-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Παραγγελία #{order.id.substring(0, 8)}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Καταχωρήθηκε στις {new Date(order.createdAt).toLocaleDateString()} στις{' '}
                {new Date(order.createdAt).toLocaleTimeString()}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                statusColors[order.status]
              }`}
            >
              {statusLabels[order.status]}
            </span>
          </div>
        </div>

        {/* Order Details */}
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Λεπτομέρειες Παραγγελίας</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-gray-600">Εκδήλωση</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900">{order.event.title}</dd>
            </div>
            <div>
              <dt className="text-sm text-gray-600">Ημερομηνία Εκδήλωσης</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900">
                {new Date(order.event.date).toLocaleDateString()}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-gray-600">Συνολικό Ποσό</dt>
              <dd className="mt-1 text-lg font-bold text-gray-900">
                {order.currency.toLowerCase() === 'eur' ? '€' : order.currency.toUpperCase()}{' '}
                {Number(order.totalPrice).toFixed(2)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-gray-600">Κατάσταση Πληρωμής</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900">
                {statusLabels[order.status]}
              </dd>
            </div>
          </dl>
        </div>

        {/* Order Items */}
        <div className="px-6 py-4">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Αντικείμενα ({order.items.length})
          </h2>
          <ul className="divide-y divide-gray-200">
            {order.items.map((item) => (
              <li key={item.id} className="py-4">
                <div className="flex items-center">
                  {item.photo ? (
                    <img
                      src={isPaid ? item.photo.urlPreview : (item.photo.urlWatermark || item.photo.urlPreview)}
                      alt={item.photo.fileName}
                      className="h-20 w-20 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-lg bg-blue-100 flex items-center justify-center">
                      <svg
                        className="h-10 w-10 text-blue-600"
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
                  )}

                  <div className="ml-4 flex-1">
                    <h3 className="text-sm font-medium text-gray-900">{item.title}</h3>
                    {item.photo && (
                      <p className="text-sm text-gray-500">{item.photo.fileName}</p>
                    )}
                  </div>

                  <div className="ml-4 flex items-center space-x-4">
                    <span className="text-sm font-medium text-gray-900">
                      {order.currency.toLowerCase() === 'eur' ? '€' : order.currency.toUpperCase()}{' '}
                      {Number(item.price).toFixed(2)}
                    </span>

                    {isPaid && item.photoId && (
                      <button
                        onClick={() => handleDownloadPhoto(item.photoId!, item.photo?.fileName)}
                        disabled={downloadingPhoto === item.photoId}
                        className="inline-flex items-center px-3 py-1 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                      >
                        {downloadingPhoto === item.photoId ? (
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
                            Ετοιμασία...
                          </>
                        ) : (
                          <>
                            <svg
                              className="-ml-1 mr-2 h-4 w-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                              />
                            </svg>
                            Λήψη
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Payment Info */}
        {!isPaid && order.status === OrderStatus.CHECKOUT_CREATED && (
          <div className="bg-yellow-50 px-6 py-4 border-t border-yellow-100">
            <p className="text-sm text-yellow-800">
              Η συνεδρία ολοκλήρωσης δημιουργήθηκε αλλά η πληρωμή δεν έχει ολοκληρωθεί. Παρακαλώ ολοκληρώστε την πληρωμή σας για πρόσβαση στις φωτογραφίες.
            </p>
          </div>
        )}

        {!isPaid && order.status === OrderStatus.FAILED && (
          <div className="bg-red-50 px-6 py-4 border-t border-red-100">
            <p className="text-sm text-red-800">
              Η πληρωμή απέτυχε. Παρακαλώ δοκιμάστε ξανά ή επικοινωνήστε με την υποστήριξη αν το πρόβλημα επιμένει.
            </p>
          </div>
        )}

        {isPaid && (
          <div className="bg-green-50 px-6 py-4 border-t border-green-100">
            <p className="text-sm text-green-800 font-medium">
              ✓ Επιτυχής πληρωμή! Μπορείτε τώρα να κατεβάσετε τις φωτογραφίες σας.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
