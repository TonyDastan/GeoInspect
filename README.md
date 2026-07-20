# GeoInspect Pro

> GIS-enabled field inspection and surveying platform for Rural Energy Agency (REA) Tanzania.

## Structure

```
geoinspect-pro/
├── backend/      NestJS + PostgreSQL/PostGIS API server
├── dashboard/    React + Vite + TailwindCSS web dashboard
├── mobile/       Flutter offline-first mobile app
├── docs/         Architecture & API documentation
└── scripts/      DB seeds, utilities
```

## Quick Start

```bash
# Start all infrastructure services
docker-compose up -d

# Backend
cd backend && npm install && npm run migration:run && npm run seed && npm run start:dev

# Dashboard
cd dashboard && npm install && npm run dev

# Mobile (requires Flutter SDK)
cd mobile && flutter pub get && flutter run
```

## Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Mobile   | Flutter, Riverpod, Drift, flutter_map |
| Backend  | NestJS, TypeORM, PostgreSQL, PostGIS |
| Dashboard | React, Vite, TailwindCSS, MapLibre GL |
| Storage  | MinIO (S3-compatible)               |
| Cache    | Redis + BullMQ                      |
