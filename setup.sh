#!/usr/bin/env bash
# ============================================================
#  GeoInspect Pro — Automated Setup Script (Linux / macOS)
#  Run from the project root: ./setup.sh
# ============================================================

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Flags
SKIP_DOCKER=false
SKIP_MOBILE=false
SKIP_SEED=false

for arg in "$@"; do
    case $arg in
        --skip-docker) SKIP_DOCKER=true ;;
        --skip-mobile) SKIP_MOBILE=true ;;
        --skip-seed)   SKIP_SEED=true ;;
    esac
done

# ── Colour helpers ───────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; GRAY='\033[0;90m'; NC='\033[0m'

header()  { echo -e "\n${CYAN}===== $1 =====${NC}"; }
success() { echo -e "  ${GREEN}[OK]${NC} $1"; }
info()    { echo -e "  ${YELLOW}[..]${NC} $1"; }
fail()    { echo -e "  ${RED}[!!] $1${NC}"; exit 1; }

# ── Banner ───────────────────────────────────────────────────
echo -e "${CYAN}"
cat << 'EOF'
  ██████╗ ███████╗ ██████╗     ██╗███╗   ██╗███████╗██████╗ ███████╗ ██████╗████████╗
 ██╔════╝ ██╔════╝██╔═══██╗    ██║████╗  ██║██╔════╝██╔══██╗██╔════╝██╔════╝╚══██╔══╝
 ██║  ███╗█████╗  ██║   ██║    ██║██╔██╗ ██║███████╗██████╔╝█████╗  ██║        ██║
 ██║   ██║██╔══╝  ██║   ██║    ██║██║╚██╗██║╚════██║██╔═══╝ ██╔══╝  ██║        ██║
 ╚██████╔╝███████╗╚██████╔╝    ██║██║ ╚████║███████║██║     ███████╗╚██████╗   ██║
  ╚═════╝ ╚══════╝ ╚═════╝     ╚═╝╚═╝  ╚═══╝╚══════╝╚═╝     ╚══════╝ ╚═════╝   ╚═╝
                                                                        Setup v1.0.0
EOF
echo -e "${NC}"
echo -e "  ${GRAY}Project root: $PROJECT_ROOT${NC}\n"

# ── 1. Check prerequisites ───────────────────────────────────
header "Checking Prerequisites"

# Node.js
if ! command -v node &>/dev/null; then
    fail "Node.js not found. Install from https://nodejs.org/"
fi
NODE_VERSION=$(node --version)
NODE_MAJOR=$(echo "$NODE_VERSION" | sed 's/v\([0-9]*\).*/\1/')
if [ "$NODE_MAJOR" -lt 20 ]; then
    fail "Node.js 20+ required. Found: $NODE_VERSION"
fi
success "Node.js $NODE_VERSION"

# npm
if ! command -v npm &>/dev/null; then
    fail "npm not found. It should come with Node.js."
fi
success "npm $(npm --version)"

# Docker
if [ "$SKIP_DOCKER" = false ]; then
    if ! command -v docker &>/dev/null; then
        fail "Docker not found. Install from https://www.docker.com/products/docker-desktop/"
    fi
    success "Docker $(docker --version | awk '{print $3}' | tr -d ',')"

    if ! docker info &>/dev/null; then
        fail "Docker daemon is not running. Please start Docker Desktop and try again."
    fi
    success "Docker daemon is running"
fi

# Flutter
if [ "$SKIP_MOBILE" = false ]; then
    if ! command -v flutter &>/dev/null; then
        fail "Flutter not found. Install from https://docs.flutter.dev/get-started/install"
    fi
    FLUTTER_VER=$(flutter --version 2>/dev/null | grep "Flutter " | awk '{print $2}')
    success "Flutter $FLUTTER_VER"
fi

# ── 2. Infrastructure (Docker) ───────────────────────────────
if [ "$SKIP_DOCKER" = false ]; then
    header "Starting Infrastructure (PostgreSQL + Redis + MinIO)"
    cd "$PROJECT_ROOT"

    info "Pulling Docker images and starting containers..."
    docker compose up -d > /dev/null 2>&1

    info "Waiting for containers to become healthy (up to 60s)..."
    TIMEOUT=60
    ELAPSED=0
    while true; do
        sleep 3
        ELAPSED=$((ELAPSED + 3))
        UNHEALTHY=$(docker compose ps --format "{{.Name}} {{.Health}}" 2>/dev/null | grep "starting" || true)
        if [ -z "$UNHEALTHY" ]; then break; fi
        if [ "$ELAPSED" -ge "$TIMEOUT" ]; then
            fail "Containers did not become healthy in time. Run 'docker compose ps' for details."
        fi
    done

    success "PostgreSQL running on localhost:5433"
    success "Redis       running on localhost:6379"
    success "MinIO       running on localhost:9000 (Console: localhost:9001)"
fi

# ── 3. Backend Setup ─────────────────────────────────────────
header "Setting Up Backend (NestJS)"
cd "$PROJECT_ROOT/backend"

info "Installing npm dependencies..."
npm install --prefer-offline > /dev/null 2>&1
success "Backend dependencies installed"

# .env file
if [ ! -f ".env" ]; then
    cp .env.example .env
    success ".env created from .env.example"
    echo -e "\n  ${YELLOW}ACTION REQUIRED:${NC} Open ${GRAY}backend/.env${NC} and set your JWT secrets before continuing."
    echo -e "  Generate a secret with:"
    echo -e "  ${GRAY}  node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"${NC}\n"
    read -rp "  Press ENTER once you have updated backend/.env (or type 's' to skip): " CONT
else
    success ".env already exists — skipping"
fi

# Migrations
if [ "$SKIP_DOCKER" = false ]; then
    info "Running database migrations..."
    if ! npm run migration:run > /dev/null 2>&1; then
        fail "Migration failed. Ensure Docker containers are running and .env is configured correctly."
    fi
    success "Database migrations applied"

    # Seed
    if [ "$SKIP_SEED" = false ]; then
        info "Seeding database with initial data..."
        if ! npm run seed > /dev/null 2>&1; then
            echo -e "  ${YELLOW}[WARN]${NC} Seeding failed or data already exists. Continuing..."
        else
            success "Database seeded"
        fi
    fi
fi

# ── 4. Dashboard Setup ───────────────────────────────────────
header "Setting Up Dashboard (React + Vite)"
cd "$PROJECT_ROOT/dashboard"

info "Installing npm dependencies..."
npm install --prefer-offline > /dev/null 2>&1
success "Dashboard dependencies installed"

# ── 5. Mobile Setup ─────────────────────────────────────────
if [ "$SKIP_MOBILE" = false ]; then
    header "Setting Up Mobile App (Flutter)"
    cd "$PROJECT_ROOT/mobile"

    info "Fetching Flutter packages..."
    flutter pub get > /dev/null 2>&1
    success "Flutter packages fetched"

    info "Generating Drift database code..."
    dart run build_runner build --delete-conflicting-outputs > /dev/null 2>&1
    success "Drift code generation complete"
fi

# ── 6. Done ─────────────────────────────────────────────────
cd "$PROJECT_ROOT"
echo ""
echo -e "${GREEN}================================================================${NC}"
echo -e "${GREEN}  GeoInspect Pro setup complete!${NC}"
echo -e "${GREEN}================================================================${NC}"
echo ""
echo -e "  ${NC}Next steps — run each in a separate terminal:\n"
echo -e "  ${CYAN}1. Backend API:${NC}"
echo -e "     ${GRAY}cd backend && npm run start:dev${NC}"
echo -e "     ${GRAY}-> http://localhost:3000/v1${NC}"
echo -e "     ${GRAY}-> http://localhost:3000/api/docs  (Swagger)${NC}\n"
echo -e "  ${CYAN}2. Admin Dashboard:${NC}"
echo -e "     ${GRAY}cd dashboard && npm run dev${NC}"
echo -e "     ${GRAY}-> http://localhost:5173${NC}\n"
echo -e "  ${CYAN}3. Mobile App:${NC}"
echo -e "     ${GRAY}cd mobile && flutter run${NC}\n"
echo -e "  ${YELLOW}Default admin credentials (change after first login):${NC}"
echo -e "     ${GRAY}Email:    admin@geoinspect.tz${NC}"
echo -e "     ${GRAY}Password: Admin@1234${NC}"
echo ""
