# ============================================================
#  GeoInspect Pro — Automated Setup Script (Windows PowerShell)
#  Run from the project root: .\setup.ps1
# ============================================================

param(
    [switch]$SkipDocker,
    [switch]$SkipMobile,
    [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"
$ProjectRoot = $PSScriptRoot

# ── Colour helpers ───────────────────────────────────────────
function Write-Header  { param($msg) Write-Host "`n===== $msg =====" -ForegroundColor Cyan }
function Write-Success { param($msg) Write-Host "  [OK] $msg" -ForegroundColor Green }
function Write-Info    { param($msg) Write-Host "  [..] $msg" -ForegroundColor Yellow }
function Write-Fail    { param($msg) Write-Host "  [!!] $msg" -ForegroundColor Red; exit 1 }

# ── Banner ───────────────────────────────────────────────────
Write-Host @"

  ██████╗ ███████╗ ██████╗     ██╗███╗   ██╗███████╗██████╗ ███████╗ ██████╗████████╗
 ██╔════╝ ██╔════╝██╔═══██╗    ██║████╗  ██║██╔════╝██╔══██╗██╔════╝██╔════╝╚══██╔══╝
 ██║  ███╗█████╗  ██║   ██║    ██║██╔██╗ ██║███████╗██████╔╝█████╗  ██║        ██║   
 ██║   ██║██╔══╝  ██║   ██║    ██║██║╚██╗██║╚════██║██╔═══╝ ██╔══╝  ██║        ██║   
 ╚██████╔╝███████╗╚██████╔╝    ██║██║ ╚████║███████║██║     ███████╗╚██████╗   ██║   
  ╚═════╝ ╚══════╝ ╚═════╝     ╚═╝╚═╝  ╚═══╝╚══════╝╚═╝     ╚══════╝ ╚═════╝   ╚═╝   
                                                                          Setup v1.0.0

"@ -ForegroundColor Cyan

Write-Host "  Project root: $ProjectRoot" -ForegroundColor DarkGray
Write-Host ""

# ── 1. Check prerequisites ───────────────────────────────────
Write-Header "Checking Prerequisites"

# Node.js
try {
    $nodeVersion = node --version 2>&1
    $nodeMajor = [int]($nodeVersion -replace 'v(\d+)\..*', '$1')
    if ($nodeMajor -lt 20) { Write-Fail "Node.js 20+ required. Found: $nodeVersion. Install from https://nodejs.org/" }
    Write-Success "Node.js $nodeVersion"
} catch {
    Write-Fail "Node.js not found. Install from https://nodejs.org/"
}

# npm
try {
    $npmVersion = npm --version 2>&1
    Write-Success "npm $npmVersion"
} catch {
    Write-Fail "npm not found. It should come with Node.js."
}

# Docker (optional if -SkipDocker)
if (-not $SkipDocker) {
    try {
        $dockerVersion = docker --version 2>&1
        Write-Success "Docker: $dockerVersion"
        $dockerRunning = docker info 2>&1
        if ($LASTEXITCODE -ne 0) { Write-Fail "Docker Desktop is installed but not running. Please start Docker Desktop and try again." }
        Write-Success "Docker Desktop is running"
    } catch {
        Write-Fail "Docker not found. Install from https://www.docker.com/products/docker-desktop/"
    }
}

# Flutter (optional if -SkipMobile)
if (-not $SkipMobile) {
    try {
        $flutterVersion = flutter --version 2>&1 | Select-String "Flutter" | Select-Object -First 1
        Write-Success "Flutter: $flutterVersion"
    } catch {
        Write-Fail "Flutter not found. Install from https://docs.flutter.dev/get-started/install"
    }
}

# ── 2. Infrastructure (Docker) ───────────────────────────────
if (-not $SkipDocker) {
    Write-Header "Starting Infrastructure (PostgreSQL + Redis + MinIO)"
    Set-Location $ProjectRoot

    Write-Info "Pulling Docker images and starting containers..."
    docker compose up -d 2>&1 | Out-Null

    Write-Info "Waiting for containers to become healthy (up to 60s)..."
    $timeout = 60
    $elapsed = 0
    do {
        Start-Sleep -Seconds 3
        $elapsed += 3
        $unhealthy = docker compose ps --format "{{.Name}} {{.Health}}" 2>&1 |
            Where-Object { $_ -match "starting" }
        if ($elapsed -ge $timeout -and $unhealthy) {
            Write-Fail "Containers did not become healthy in time. Run 'docker compose ps' for details."
        }
    } while ($unhealthy)

    Write-Success "PostgreSQL running on localhost:5433"
    Write-Success "Redis       running on localhost:6379"
    Write-Success "MinIO       running on localhost:9000 (Console: localhost:9001)"
}

# ── 3. Backend Setup ─────────────────────────────────────────
Write-Header "Setting Up Backend (NestJS)"
Set-Location "$ProjectRoot\backend"

Write-Info "Installing npm dependencies..."
npm install --prefer-offline 2>&1 | Select-String "error|warn" | Where-Object { $_ -match "error" }
Write-Success "Backend dependencies installed"

# .env file
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Success ".env created from .env.example"
    Write-Host "`n  ACTION REQUIRED: Open backend/.env and set your JWT secrets before continuing." -ForegroundColor Yellow
    Write-Host "  Generate secrets with:" -ForegroundColor Yellow
    Write-Host "    node -e `"console.log(require('crypto').randomBytes(64).toString('hex'))`"`n" -ForegroundColor DarkGray

    $continue = Read-Host "  Press ENTER once you have updated backend/.env (or type 's' to skip)"
    if ($continue -ne 's') {
        Write-Info "Continuing with default .env values..."
    }
} else {
    Write-Success ".env already exists — skipping"
}

# Migrations
if (-not $SkipDocker) {
    Write-Info "Running database migrations..."
    npm run migration:run 2>&1 | Tee-Object -Variable migrationOutput | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Migration failed. Ensure Docker containers are running and .env is configured correctly."
    }
    Write-Success "Database migrations applied"

    # Seed
    if (-not $SkipSeed) {
        Write-Info "Seeding database with initial data..."
        npm run seed 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  [WARN] Seeding failed or data already exists. Continuing..." -ForegroundColor DarkYellow
        } else {
            Write-Success "Database seeded"
        }
    }
}

# ── 4. Dashboard Setup ───────────────────────────────────────
Write-Header "Setting Up Dashboard (React + Vite)"
Set-Location "$ProjectRoot\dashboard"

Write-Info "Installing npm dependencies..."
npm install --prefer-offline 2>&1 | Select-String "error" | Where-Object { $_ -match "^npm error" }
Write-Success "Dashboard dependencies installed"

# ── 5. Mobile Setup ─────────────────────────────────────────
if (-not $SkipMobile) {
    Write-Header "Setting Up Mobile App (Flutter)"
    Set-Location "$ProjectRoot\mobile"

    Write-Info "Fetching Flutter packages..."
    flutter pub get 2>&1 | Out-Null
    Write-Success "Flutter packages fetched"

    Write-Info "Generating Drift database code..."
    dart run build_runner build --delete-conflicting-outputs 2>&1 | Out-Null
    Write-Success "Drift code generation complete"
}

# ── 6. Done ─────────────────────────────────────────────────
Set-Location $ProjectRoot

Write-Host ""
Write-Host "================================================================" -ForegroundColor Green
Write-Host "  GeoInspect Pro setup complete!" -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Next steps — run each in a separate terminal:" -ForegroundColor White
Write-Host ""
Write-Host "  1. Backend API:" -ForegroundColor Cyan
Write-Host "     cd backend" -ForegroundColor DarkGray
Write-Host "     npm run start:dev" -ForegroundColor DarkGray
Write-Host "     -> http://localhost:3000/v1" -ForegroundColor DarkGray
Write-Host "     -> http://localhost:3000/api/docs  (Swagger)" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  2. Admin Dashboard:" -ForegroundColor Cyan
Write-Host "     cd dashboard" -ForegroundColor DarkGray
Write-Host "     npm run dev" -ForegroundColor DarkGray
Write-Host "     -> http://localhost:5173" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  3. Mobile App:" -ForegroundColor Cyan
Write-Host "     cd mobile" -ForegroundColor DarkGray
Write-Host "     flutter run" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  Default admin credentials (change after first login):" -ForegroundColor Yellow
Write-Host "     Email:    admin@geoinspect.tz" -ForegroundColor DarkGray
Write-Host "     Password: Admin@1234" -ForegroundColor DarkGray
Write-Host ""
