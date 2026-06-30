import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Order, OrderStatus } from '../../types/order';
import { ordersApi } from '../../api/orders';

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

export const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await ordersApi.getOrders();
      setOrders(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Αποτυχία φόρτωσης παραγγελιών');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Φόρτωση παραγγελιών...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
        </div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Οι Παραγγελίες Μου</h1>
        </div>

        <div className="text-center py-12">
          <svg
            className="mx-auto h-24 w-24 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Δεν υπάρχουν ακόμα παραγγελίες</h3>
          <p className="mt-2 text-gray-500">
            Το ιστορικό αγορών σας θα εμφανιστεί εδώ.
          </p>
          <button
            onClick={() => navigate('/dashboard/my-photos')}
            className="mt-6 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
          >
            Περιήγηση Φωτογραφιών
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Οι Παραγγελίες Μου</h1>
        <p className="mt-2 text-gray-600">Δείτε το ιστορικό αγορών σας και κατεβάστε φωτογραφίες.</p>
      </div>

      <div className="space-y-6">
        {orders.map((order) => (
          <div
            key={order.id}
            className="bg-white shadow rounded-lg overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => navigate(`/dashboard/orders/${order.id}`)}
          >
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-medium text-gray-900">
                  Παραγγελία #{order.id.substring(0, 8)}
                </h3>
                <p className="text-sm text-gray-500">
                  {new Date(order.createdAt).toLocaleDateString()} στις{' '}
                  {new Date(order.createdAt).toLocaleTimeString()}
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium ${
                  statusColors[order.status]
                }`}
              >
                {statusLabels[order.status]}
              </span>
            </div>

            <div className="px-6 py-4">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm text-gray-600">Εκδήλωση:</span>
                <span className="text-sm font-medium text-gray-900">{order.event.title}</span>
              </div>
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm text-gray-600">Αντικείμενα:</span>
                <span className="text-sm font-medium text-gray-900">
                  {order.items.length} {order.items.length === 1 ? 'αντικείμενο' : 'αντικείμενα'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Σύνολο:</span>
                <span className="text-lg font-bold text-gray-900">
                  {order.currency.toLowerCase() === 'eur' ? '€' : order.currency.toUpperCase()}{' '}
                  {Number(order.totalPrice).toFixed(2)}
                </span>
              </div>
            </div>

            {order.status === OrderStatus.PAID && (
              <div className="bg-green-50 px-6 py-3 border-t border-green-100">
                <p className="text-sm text-green-800 font-medium">
                  ✓ Επιτυχής πληρωμή - Κάντε κλικ για προβολή και λήψη φωτογραφιών
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
