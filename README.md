<div align="center">

<img src="https://img.shields.io/badge/version-1.0.0-blue?style=for-the-badge" />
<img src="https://img.shields.io/badge/license-UNLICENSED-red?style=for-the-badge" />
<img src="https://img.shields.io/badge/platform-Android%20%7C%20iOS%20%7C%20Windows-green?style=for-the-badge" />
<img src="https://img.shields.io/badge/backend-NestJS-ea2845?style=for-the-badge&logo=nestjs" />
<img src="https://img.shields.io/badge/mobile-Flutter-54c5f8?style=for-the-badge&logo=flutter" />

# GeoInspect Pro

**An offline-first geospatial field inspection platform for the Rural Energy Agency (REA) of Tanzania.**

GeoInspect Pro enables field officers to register, inspect, and survey rural energy assets in the field — with or without internet connectivity. All data is captured locally on-device and automatically synchronised to the central server when connectivity is restored.

</div>

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [System Requirements](#system-requirements)
- [Prerequisites](#prerequisites)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Manual Setup](#manual-setup)
  - [1 — Infrastructure (Docker)](#1--infrastructure-docker)
  - [2 — Backend API](#2--backend-api)
  - [3 — Admin Dashboard](#3--admin-dashboard)
  - [4 — Mobile App](#4--mobile-app)
- [Environment Variables](#environment-variables)
- [Database Migrations & Seeding](#database-migrations--seeding)
- [API Documentation](#api-documentation)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Development Workflow](#development-workflow)
- [Troubleshooting](#troubleshooting)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        GeoInspect Pro                           │
│                                                                 │
│  ┌──────────────┐    ┌──────────────────┐    ┌──────────────┐  │
│  │  Flutter App │    │   NestJS API     │    │  React Admin │  │
│  │  (Android /  │◄──►│   (Port 3000)    │◄──►│  Dashboard   │  │
│  │  iOS / Win)  │    │                  │    │  (Port 5173) │  │
│  └──────────────┘    └────────┬─────────┘    └──────────────┘  │
│       │ Drift/SQLite           │                                 │
│       │ (Offline DB)    ┌─────▼────────────────────────┐       │
│       │                 │   Infrastructure (Docker)     │       │
│       └─────sync────────►  PostgreSQL+PostGIS  :5433    │       │
│                         │  Redis               :6379    │       │
│                         │  MinIO (S3)          :9000    │       │
│                         └──────────────────────────────┘       │
└─────────────────────────────────────────────────────────────────┘
```

---

## System Requirements

| Component | Minimum Version | Notes |
|-----------|----------------|-------|
| **Node.js** | 20.x LTS | Backend + Dashboard |
| **npm** | 10.x | Comes with Node.js 20 |
| **Flutter SDK** | 3.32.x (Dart 3.10+) | Mobile app |
| **Docker Desktop** | 24.x | PostgreSQL, Redis, MinIO |
| **Docker Compose** | 2.x | Included with Docker Desktop |
| **Git** | 2.x | Version control |

### Operating Systems
- **Development:** Windows 10/11, macOS 12+, Linux (Ubuntu 22.04+)
- **Mobile Targets:** Android 7.0+ (API 24+), iOS 13+, Windows 10+

---

## Prerequisites

### 1. Node.js
Download and install from [nodejs.org](https://nodejs.org/) (LTS version 20.x recommended).

```bash
node --version   # Should output v20.x.x or higher
npm --version    # Should output 10.x.x or higher
```

### 2. Flutter SDK
Follow the official installation guide at [flutter.dev/docs/get-started/install](https://docs.flutter.dev/get-started/install).

```bash
flutter --version   # Should output Flutter 3.32.x
flutter doctor      # Check for any issues in your setup
```

### 3. Docker Desktop
Download from [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/).

```bash
docker --version          # Should output Docker version 24.x
docker compose version    # Should output Docker Compose version 2.x
```

### 4. Android SDK (for Android builds)
Install via Android Studio or the standalone SDK. Ensure `ANDROID_HOME` or `ANDROID_SDK_ROOT` is set in your environment.

---

## Project Structure

```
GeoInspect/
├── backend/                    # NestJS REST API
│   ├── src/
│   │   ├── common/             # Guards, decorators, filters
│   │   ├── config/             # App, DB, JWT, Storage configs
│   │   ├── database/
│   │   │   ├── entities/       # TypeORM entities
│   │   │   └── migrations/     # Database migrations
│   │   └── modules/
│   │       ├── auth/           # Authentication & JWT
│   │       ├── users/          # User management
│   │       ├── projects/       # Project & assignment management
│   │       ├── assets/         # Asset CRUD & geospatial queries
│   │       ├── inspections/    # Inspection records
│   │       ├── sync/           # Mobile sync (push/pull)
│   │       ├── media/          # Photo & voice note upload (MinIO)
│   │       ├── reports/        # Report generation
│   │       └── validation/     # AI validation queue (BullMQ)
│   ├── .env.example            # Template — copy to .env
│   ├── Dockerfile.prod
│   └── package.json
│
├── dashboard/                  # React + Vite admin panel
│   ├── src/
│   │   ├── api/                # Axios API clients
│   │   ├── components/         # Reusable UI components
│   │   ├── pages/              # Route-level page components
│   │   └── store/              # Zustand state management
│   └── package.json
│
├── mobile/                     # Flutter mobile application
│   ├── lib/
│   │   ├── core/
│   │   │   ├── constants/      # API endpoints
│   │   │   ├── database/       # Drift SQLite schema & providers
│   │   │   ├── network/        # Dio HTTP client + interceptors
│   │   │   └── utils/          # Tile providers, helpers
│   │   └── features/
│   │       ├── auth/           # Login, session management
│   │       ├── projects/       # Project list & details
│   │       ├── assets/         # Asset registration, QR scanner
│   │       ├── inspections/    # Survey wizard, camera, audio
│   │       └── sync/           # Sync engine (push/pull/status)
│   └── pubspec.yaml
│
├── scripts/
│   ├── init.sql                # Database initialisation script
│   └── seed.ts                 # Database seed data
│
├── docker-compose.yml          # Development infrastructure
├── docker-compose.prod.yml     # Production infrastructure
├── setup.ps1                   # Windows automated setup script
├── setup.sh                    # Linux/macOS automated setup script
├── .gitignore
├── .gitattributes
└── README.md
```

---

## Quick Start

> **The fastest way to get everything running.** Run the automated setup script from the project root — it installs all dependencies, configures the environment, starts Docker services, runs migrations, and seeds the database.

### Windows (PowerShell)

```powershell
# Run as Administrator if Docker Desktop requires elevated privileges
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
.\setup.ps1
```

### Linux / macOS (Bash)

```bash
chmod +x setup.sh
./setup.sh
```

After the script completes, continue to the **[Running the Project](#running-the-project)** section.

---

## Manual Setup

Follow these steps if you prefer to set up each component individually, or if the automated script encounters issues.

### 1 — Infrastructure (Docker)

Start the PostgreSQL + PostGIS database, Redis, and MinIO object storage:

```bash
docker compose up -d
```

Verify all containers are healthy:

```bash
docker compose ps
# All services should show status: healthy
```

| Service | URL | Credentials |
|---------|-----|-------------|
| PostgreSQL | `localhost:5433` | `geoinspect_user` / `geoinspect_password` |
| Redis | `localhost:6379` | No auth (dev only) |
| MinIO Console | `http://localhost:9001` | `geoinspect_admin` / `geoinspect_admin_password` |
| MinIO API | `http://localhost:9000` | — |

---

### 2 — Backend API

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your actual values (see Environment Variables section)

# Run database migrations
npm run migration:run

# Seed initial data (admin user, roles, asset types)
npm run seed

# Start in development mode (hot-reload)
npm run start:dev
```

The API will be available at `http://localhost:3000/v1`.

> **Default Admin Credentials** (created by seed):
> - Username: `admin@geoinspect.tz`
> - Password: `Admin@1234`
> - ⚠️ Change immediately in production.

---

### 3 — Admin Dashboard

```bash
cd dashboard

# Install dependencies
npm install

# Start development server
npm run dev
```

The dashboard will be available at `http://localhost:5173`.

---

### 4 — Mobile App

```bash
cd mobile

# Install Flutter dependencies
flutter pub get

# Generate Drift database code (run once, or after schema changes)
dart run build_runner build --delete-conflicting-outputs

# Verify setup
flutter doctor

# Run on a connected device or emulator
flutter run
# Select your target device when prompted
```

#### Target Platforms

| Platform | Command |
|----------|---------|
| Android (device/emulator) | `flutter run -d android` |
| iOS (macOS only) | `flutter run -d ios` |
| Windows Desktop | `flutter run -d windows` |
| Chrome (web, limited) | `flutter run -d chrome` |

> **Note:** The Android emulator maps `localhost` to `10.0.2.2`. The API constants handle this automatically.

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

```env
# Application
PORT=3000
NODE_ENV=development

# PostgreSQL + PostGIS
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=geoinspect_user
DB_PASSWORD=geoinspect_password
DB_DATABASE=geoinspect_db
DB_SYNCHRONIZE=false         # NEVER set to true in production
DB_LOGGING=true

# Redis (BullMQ queues)
REDIS_HOST=localhost
REDIS_PORT=6379

# MinIO / S3 Object Storage
S3_ENDPOINT=localhost
S3_PORT=9000
S3_USE_SSL=false
S3_ACCESS_KEY=geoinspect_admin
S3_SECRET_KEY=geoinspect_admin_password
S3_BUCKET_PHOTOS=geoinspect-photos
S3_BUCKET_VOICE_NOTES=geoinspect-voice-notes
S3_BUCKET_REPORTS=geoinspect-reports

# JWT Security — ALWAYS use strong random secrets in production
JWT_SECRET=generate_a_secure_jwt_secret_key_here
JWT_EXPIRATION=15m
JWT_REFRESH_SECRET=generate_a_secure_refresh_token_secret_here
JWT_REFRESH_EXPIRATION=7d
```

Generate secure secrets using:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## Database Migrations & Seeding

```bash
cd backend

# Apply all pending migrations
npm run migration:run

# Revert the last migration
npm run migration:revert

# Generate a new migration after entity changes
npm run migration:generate

# Seed the database with initial data
npm run seed
```

---

## API Documentation

The backend ships with interactive Swagger documentation:

> `http://localhost:3000/api/docs`

Authenticate using the **Authorize** button (Bearer token from `/v1/auth/login`).

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/v1/auth/login` | Login, get access + refresh tokens |
| `POST` | `/v1/auth/refresh` | Refresh access token |
| `GET` | `/v1/auth/me` | Current user profile |
| `GET` | `/v1/projects` | List all projects |
| `GET` | `/v1/assets` | List assets (with spatial filters) |
| `POST` | `/v1/sync/push` | Mobile → Server data push |
| `GET` | `/v1/sync/pull` | Server → Mobile delta pull |
| `POST` | `/v1/media/photos` | Upload field photo |
| `POST` | `/v1/media/voice-notes` | Upload voice note |

---

## Key Features

### Mobile App (Flutter)
- **Offline-First:** All data captured offline using Drift (SQLite). Syncs automatically when connectivity is restored.
- **GPS Asset Registration:** Register energy assets with precise GPS coordinates and QR codes.
- **Inspection Wizard:** Step-by-step structured survey forms with photo capture, audio notes, and GPS tagging.
- **Background Sync Engine:** Automatic push/pull cycle — photos, voice notes, metadata, and GPS tracks.
- **Smart Connectivity Detection:** Detects offline status before sync; data is never lost on logout.
- **Map Tile Caching:** Offline map tiles with automatic OSM fallback when online.
- **Token Auto-Refresh:** Silent JWT refresh; session is maintained for 7 days without re-login.

### Admin Dashboard (React)
- **Project Management:** Create projects, define boundaries on GIS map, set status.
- **Staff Management:** Create field officer accounts, assign to projects.
- **Asset Monitoring:** Real-time asset map with condition and status overlays.
- **Inspection Review:** Browse inspection records with photo/audio/GPS data.
- **Report Generation:** Export field data as structured reports.

### Backend (NestJS)
- **Role-Based Access Control:** Admin, Supervisor, Manager, Field Officer roles.
- **PostGIS Spatial Queries:** Geospatial asset queries, boundary containment checks.
- **AI Validation Queue:** BullMQ-powered background queue for inspection quality checks.
- **Idempotent Sync:** Safe retry — duplicate pushes are detected and skipped.
- **Media Storage:** Photo and audio stored in MinIO (S3-compatible) with signed URLs.

---

## Tech Stack

### Backend
| Technology | Purpose | Version |
|-----------|---------|---------|
| NestJS | REST API framework | 11.x |
| TypeORM | ORM + migrations | 1.x |
| PostgreSQL + PostGIS | Relational DB + spatial extensions | 15 + 3.3 |
| Redis | BullMQ job queue | 7.x |
| BullMQ | Background job processing | 5.x |
| MinIO | S3-compatible object storage | Latest |
| Passport.js + JWT | Authentication | — |
| Swagger | API documentation | 11.x |
| Sharp | Image processing | 0.35.x |
| Helmet | HTTP security headers | 8.x |

### Dashboard
| Technology | Purpose | Version |
|-----------|---------|---------|
| React | UI framework | 19.x |
| Vite | Build tool + dev server | 8.x |
| TypeScript | Type safety | 6.x |
| MapLibre GL | Interactive GIS map | 5.x |
| Axios | HTTP client | 1.x |
| TanStack Query | Server state management | 5.x |
| Zustand | Client state management | 5.x |
| Tailwind CSS | Utility-first styling | 4.x |

### Mobile
| Technology | Purpose | Version |
|-----------|---------|---------|
| Flutter | Cross-platform UI framework | 3.32.x |
| Dart | Programming language | 3.10+ |
| Drift | Offline SQLite ORM | 2.14.x |
| Riverpod | State management | 2.5.x |
| Dio | HTTP client + interceptors | 5.4.x |
| flutter_map | Offline + online maps | 6.1.x |
| flutter_secure_storage | Token storage | 9.x |
| geolocator | GPS positioning | 14.x |
| camera | Photo capture | 0.10.x |

---

## Development Workflow

### Running All Services

```bash
# Terminal 1 — Infrastructure
docker compose up

# Terminal 2 — Backend API
cd backend && npm run start:dev

# Terminal 3 — Dashboard
cd dashboard && npm run dev

# Terminal 4 — Mobile App
cd mobile && flutter run
```

### Hot Reload

| Component | Trigger |
|-----------|---------|
| Backend | Automatic (NestJS watch mode) |
| Dashboard | Automatic (Vite HMR) |
| Mobile — hot reload | Press `r` in the Flutter terminal |
| Mobile — hot restart | Press `R` in the Flutter terminal |

### After Schema Changes (Mobile Database)

```bash
cd mobile
dart run build_runner build --delete-conflicting-outputs
```

### After Entity Changes (Backend Database)

```bash
cd backend
npm run migration:generate     # Creates new migration file
npm run migration:run          # Applies it
```

### Code Quality

```bash
# Backend
cd backend && npm run lint && npm run test

# Dashboard
cd dashboard && npm run lint

# Mobile
cd mobile && flutter analyze && flutter test
```

---

## Troubleshooting

### Docker containers not starting
```bash
docker compose down -v      # Remove volumes
docker compose up --build   # Rebuild and restart
```

### Backend: "relation does not exist" error
The migrations have not been run. Execute:
```bash
cd backend && npm run migration:run
```

### Mobile: Drift generated file errors (`app_database.g.dart` not found)
```bash
cd mobile
dart run build_runner build --delete-conflicting-outputs
```

### Mobile: App shows "Offline" when server is running
- Ensure Docker containers are healthy: `docker compose ps`
- On Android Emulator, verify `api_constants.dart` uses `10.0.2.2` for Android
- On physical Android device, replace `localhost` in `api_constants.dart` with your machine's local IP address (e.g., `192.168.x.x`)

### MinIO buckets not created automatically
Open the MinIO Console at `http://localhost:9001` (credentials in `.env`) and manually create:
- `geoinspect-photos`
- `geoinspect-voice-notes`
- `geoinspect-reports`

### Port already in use
```bash
# Find and kill the process using port 3000
netstat -ano | findstr :3000   # Windows
lsof -ti:3000 | xargs kill     # Linux/macOS
```

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/your-feature-name`
3. Commit your changes: `git commit -m "feat: add your feature"`
4. Push the branch: `git push origin feat/your-feature-name`
5. Open a Pull Request

### Commit Message Convention

This project follows [Conventional Commits](https://www.conventionalcommits.org/):

```
feat:     A new feature
fix:      A bug fix
docs:     Documentation changes only
refactor: Code restructure (no feature or fix)
perf:     Performance improvement
test:     Adding or updating tests
chore:    Build process or tooling changes
```

---

## License

This project is proprietary and confidential. Unauthorised copying, distribution, or use is strictly prohibited.

© 2026 Rural Energy Agency (REA) Tanzania. All rights reserved.
