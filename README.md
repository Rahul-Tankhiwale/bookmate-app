# BookMate — Local Book Sharing, Borrowing and Exchange Platform
Live Demo - https://bookmate-app.pages.dev/

> *"Discover, borrow and exchange books with people near you."*

BookMate is a full-stack MERN application built for hyperlocal peer-to-peer book sharing, borrowing, and 1-for-1 exchanges within a configurable radius, featuring concurrency-safe atomic reservations, privacy-preserving approximate distances, complete transaction lifecycle tracking, and ₹0 free-tier deployment readiness.

## Tech Stack
- **Frontend:** React 18, Vite, Material UI v6, React Router v6, Axios, Context API
- **Backend:** Node.js, Express, Mongoose, JWT (Access + HttpOnly Refresh), bcryptjs, Zod, Helmet, Rate Limiting, Multer (magic-byte verified), Cloudinary
- **Database:** MongoDB Atlas (M0 Free Tier, `2dsphere` geospatial index, partial unique indexes, multi-document ACID transactions)
- **Testing:** Vitest, Supertest, `mongodb-memory-server` (Replica Set), React Testing Library

## Local Development Setup

### 1. Backend
```bash
cd server
cp .env.example .env
# Edit .env with your MONGODB_URI and secrets
npm install
npm run sync-indexes
npm run dev
```

### 2. Frontend
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

## Running Tests
```bash
# Backend unit, integration & concurrency tests
cd server && npm test

# Frontend component tests & production build
cd client && npm test && npm run build
```

## Free-Tier Deployment Stack
- **Frontend:** Cloudflare Pages (`client/dist`, SPA fallback via `client/public/_redirects`)
- **Backend:** Render Free Web Service (`server/`, Node.js 20+)
- **Database:** MongoDB Atlas M0 Free Cluster
- **Media:** Cloudinary Free Tier
- **Geocoding:** LocationIQ Free Tier (cached 90 days in MongoDB `geocache`) + OpenStreetMap Nominatim attribution
- **Email Notifications:** Gmail SMTP (Nodemailer + Gmail App Password, `EMAIL_ENABLED=auto`)
