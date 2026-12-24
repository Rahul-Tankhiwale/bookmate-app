import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { apiLimiter } from './middleware/rateLimitMiddleware.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import bookRoutes from './routes/bookRoutes.js';
import chatbotRoutes from './routes/chatbotRoutes.js';
import disputeRoutes from './routes/disputeRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import userRoutes from './routes/userRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = env.FRONTEND_ORIGIN.split(',').map((s) => s.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());

  if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
  }

  app.use('/api/v1', apiLimiter);

  app.get('/api/v1/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(200).json({
      success: true,
      message: 'BookMate API healthy',
      data: {
        status: 'ok',
        db: dbReady ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/location', locationRoutes);
  app.use('/api/v1/books', bookRoutes);
  app.use('/api/v1/requests', requestRoutes);
  app.use('/api/v1/transactions', transactionRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/disputes', disputeRoutes);
  app.use('/api/v1/support', supportRoutes);
  app.use('/api/v1/chat', chatbotRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
