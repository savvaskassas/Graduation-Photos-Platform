import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cart, CartItemType as ItemType } from '../../types/cart';
import { cartApi } from '../../api/cart';
import { ordersApi } from '../../api/orders';

export const CartPage: React.FC = () => {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingCheckout, setProcessingCheckout] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadCart();
  }, []);

  const loadCart = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await cartApi.getCart();
      setCart(data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        // No cart yet - that's fine
        setCart(null);
      } else {
        setError(err.response?.data?.message || 'Αποτυχία φόρτωσης καλαθιού');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!confirm('Αφαίρεση αυτού του προϊόντος από το καλάθι;')) return;
    
    try {
      await cartApi.removeItem(itemId);
      await loadCart();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Αποτυχία αφαίρεσης προϊόντος');
    }
  };

  const handleClearCart = async () => {
    if (!confirm('Αφαίρεση όλων των προϊόντων από το καλάθι;')) return;
    
    try {
      await cartApi.clearCart();
      await loadCart();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Αποτυχία εκκαθάρισης καλαθιού');
    }
  };

  const handleCheckout = async () => {
    try {
      setProcessingCheckout(true);
      // 1) Create a PENDING order from the current cart.
      const order = await ordersApi.createOrder();
      // 2) Hand off to the checkout-success page which runs the (mock) payment.
      //    This mirrors the future Stripe flow where the success page is the
      //    return URL after the hosted checkout completes.
      navigate(`/checkout/success?orderId=${order.id}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Αποτυχία δημιουργίας παραγγελίας');
      setProcessingCheckout(false);
    }
  };

  const calculateTotal = () => {
    if (!cart) return 0;
    return cart.items.reduce((sum, item) => sum + Number(item.unitPrice) * item.quantity, 0);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Φόρτωση καλαθιού...</p>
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

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Καλάθι Αγορών</h1>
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
              d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Το καλάθι σας είναι άδειο</h3>
          <p className="mt-2 text-gray-500">
            Περιηγηθείτε στις φωτογραφίες σας και προσθέστε τες στο καλάθι για αγορά.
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

  const total = calculateTotal();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Καλάθι Αγορών</h1>
          <p className="mt-2 text-gray-600">
            Εκδήλωση: {cart.event.title} • {new Date(cart.event.date).toLocaleDateString()}
          </p>
        </div>
        <button
          onClick={handleClearCart}
          className="text-red-600 hover:text-red-700 text-sm font-medium"
        >
          Άδειασμα Καλαθιού
        </button>
      </div>

      <div className="bg-white shadow overflow-hidden sm:rounded-lg">
        <ul className="divide-y divide-gray-200">
          {cart.items.map((item) => (
            <li key={item.id} className="p-6">
              <div className="flex items-center">
                {item.itemType === ItemType.PHOTO && item.photo ? (
                  <img
                    src={item.photo.urlWatermark || item.photo.urlPreview}
                    alt={item.photo.fileName}
                    className="h-24 w-24 rounded-lg object-cover"
                  />
                ) : (
                  <div className="h-24 w-24 rounded-lg bg-blue-100 flex items-center justify-center">
                    <svg
                      className="h-12 w-12 text-blue-600"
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

                <div className="ml-6 flex-1">
                  <h3 className="text-lg font-medium text-gray-900">
                    {item.itemType === ItemType.FULL_GALLERY ? 'Πλήρης Πρόσβαση στη Συλλογή' : 'Μεμονωμένη Φωτογραφία'}
                  </h3>
                  {item.photo && (
                    <p className="text-sm text-gray-500">{item.photo.fileName}</p>
                  )}
                  <p className="mt-1 text-sm text-gray-600">Ποσότητα: {item.quantity}</p>
                </div>

                <div className="ml-6 flex items-center">
                  <div className="text-right mr-6">
                    <p className="text-lg font-medium text-gray-900">
                      €{(Number(item.unitPrice) * item.quantity).toFixed(2)}
                    </p>
                    {item.quantity > 1 && (
                      <p className="text-sm text-gray-500">€{Number(item.unitPrice).toFixed(2)} η καθεμία</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleRemoveItem(item.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="bg-gray-50 px-6 py-4">
          <div className="flex justify-between items-center mb-4">
            <span className="text-xl font-bold text-gray-900">Σύνολο</span>
            <span className="text-2xl font-bold text-gray-900">€{total.toFixed(2)}</span>
          </div>
          <button
            onClick={handleCheckout}
            disabled={processingCheckout}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-lg"
          >
            {processingCheckout ? 'Επεξεργασία...' : 'Προχώρηση στην Ολοκλήρωση'}
          </button>
          <button
            onClick={() => navigate('/dashboard/my-photos')}
            className="w-full mt-2 border border-gray-300 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-50 font-medium"
          >
            Συνέχεια Αγορών
          </button>
        </div>
      </div>
    </div>
  );
};
