import express, { Application } from 'express';
import cors from 'cors';
import path from 'path';
import { config } from './config';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';

// Import routes
import authRoutes from './modules/auth/auth.routes';
import eventsRoutes from './modules/events/events.routes';
import photosRoutes from './modules/photos/photos.routes';
import customerFaceProfileRoutes from './modules/customer-face-profile/customer-face-profile.routes';
import matchesRoutes from './modules/matches/matches.routes';
import pricingRoutes from './modules/event-pricing/pricing.routes';
import cartRoutes from './modules/cart/cart.routes';
import ordersRoutes from './modules/orders/orders.routes';
import checkoutRoutes from './modules/checkout/checkout.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import downloadsRoutes from './modules/downloads/downloads.routes';
import photographersRoutes from './modules/photographers/photographers.routes';
import publicEventsRoutes from './modules/public-events/publicEvents.routes';

const app: Application = express();

// Middleware
app.use(cors({ origin: config.cors.origin, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically
const uploadDir = process.env.UPLOAD_DIR || 'uploads';
app.use('/uploads', express.static(path.join(process.cwd(), uploadDir)));

// Health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/photographers', photographersRoutes);
app.use('/api/events', publicEventsRoutes); // Public events — MUST be before eventsRoutes (which has router.use(authenticate))
app.use('/api/events', pricingRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/photos', photosRoutes);
app.use('/api/customer-face-profile', customerFaceProfileRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/downloads', downloadsRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
