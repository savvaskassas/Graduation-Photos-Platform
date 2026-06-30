import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { PublicLayout } from '../layouts/PublicLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { DashboardPage } from '../pages/DashboardPage';
import { EventsListPage } from '../pages/EventsListPage';
import { CreateEventPage } from '../pages/CreateEventPage';
import { EventDetailPage } from '../pages/EventDetailPage';
import { EditEventPage } from '../pages/EditEventPage';
import EventPhotosPage from '../pages/EventPhotosPage';
import UploadPhotosPage from '../pages/UploadPhotosPage';
import UploadSelfiePage from '../pages/UploadSelfiePage';
import { MyPhotosPage } from '../pages/customer/MyPhotosPage';
import { CartPage } from '../pages/customer/CartPage';
import { OrdersPage } from '../pages/customer/OrdersPage';
import { OrderDetailPage } from '../pages/customer/OrderDetailPage';
import { CheckoutSuccessPage } from '../pages/customer/CheckoutSuccessPage';
import { CheckoutCancelPage } from '../pages/customer/CheckoutCancelPage';
import { EventMatchesPage } from '../pages/customer/EventMatchesPage';
import { PhotographersPage } from '../pages/public/PhotographersPage';
import { PhotographerProfilePage } from '../pages/public/PhotographerProfilePage';
import { PublicEventPage } from '../pages/public/PublicEventPage';

export const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Auth (standalone, no public layout) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Public Routes */}
          <Route element={<PublicLayout />}>
            {/* Public photographer/event discovery */}
            <Route path="/photographers" element={<PhotographersPage />} />
            <Route path="/photographers/:photographerId" element={<PhotographerProfilePage />} />
            <Route path="/events/:eventId" element={<PublicEventPage />} />
          </Route>

          {/* Protected Routes */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            
            {/* Event routes - photographers only */}
            <Route
              path="/dashboard/events"
              element={
                <ProtectedRoute allowedRoles={['photographer']}>
                  <EventsListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/events/new"
              element={
                <ProtectedRoute allowedRoles={['photographer']}>
                  <CreateEventPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/events/:id"
              element={
                <ProtectedRoute allowedRoles={['photographer']}>
                  <EventDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/events/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['photographer']}>
                  <EditEventPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/events/:eventId/photos"
              element={
                <ProtectedRoute allowedRoles={['photographer']}>
                  <EventPhotosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/upload"
              element={
                <ProtectedRoute allowedRoles={['photographer']}>
                  <UploadPhotosPage />
                </ProtectedRoute>
              }
            />

            {/* Customer routes */}
            <Route
              path="/dashboard/my-profile"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <UploadSelfiePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/my-photos"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <MyPhotosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/cart"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CartPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/orders"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <OrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/orders/:orderId"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <OrderDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/events/:eventId/my-matches"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <EventMatchesPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Checkout callback routes (public - no auth required) */}
          <Route path="/checkout/success" element={<CheckoutSuccessPage />} />
          <Route path="/checkout/cancel" element={<CheckoutCancelPage />} />

          {/* Redirect root to photographers search */}
          <Route path="/" element={<Navigate to="/photographers" replace />} />
          
          {/* 404 */}
          <Route path="*" element={<Navigate to="/photographers" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};
