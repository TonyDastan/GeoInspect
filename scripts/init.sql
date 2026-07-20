-- GeoInspect Pro - Database Initialization Script
-- Targets PostgreSQL with PostGIS extension

-- Enable PostGIS extension if not exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Roles table
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    permissions JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_number VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    device_id VARCHAR(255),
    device_token VARCHAR(500),
    profile_photo_url TEXT,
    region VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    last_sync_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- 3. User Roles join table
CREATE TABLE IF NOT EXISTS user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

-- 4. Projects table
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    region VARCHAR(100) NOT NULL,
    district VARCHAR(100),
    ward VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'planning',
    start_date DATE,
    end_date DATE,
    target_poles INTEGER,
    target_transformers INTEGER,
    target_km_lines DECIMAL(10,3),
    boundary GEOMETRY(POLYGON, 4326),
    centroid GEOMETRY(POINT, 4326),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_projects_boundary ON projects USING GIST (boundary);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects (status);

-- 5. Project Officers table
CREATE TABLE IF NOT EXISTS project_officers (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    officer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL DEFAULT 'field_officer',
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (project_id, officer_id)
);

-- 6. Asset Types table
CREATE TABLE IF NOT EXISTS asset_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    icon_name VARCHAR(100),
    color_hex VARCHAR(7),
    form_template_id UUID,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Assets table
CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_code VARCHAR(100) UNIQUE NOT NULL,
    asset_type_id UUID NOT NULL REFERENCES asset_types(id),
    project_id UUID REFERENCES projects(id),
    name VARCHAR(255),
    description TEXT,
    location GEOMETRY(POINT, 4326) NOT NULL,
    altitude_m DECIMAL(8,2),
    address TEXT,
    village VARCHAR(100),
    ward VARCHAR(100),
    district VARCHAR(100),
    region VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    condition VARCHAR(30),
    installation_date DATE,
    manufacturer VARCHAR(100),
    model_number VARCHAR(100),
    serial_number VARCHAR(100),
    specifications JSONB,
    qr_code_data TEXT,
    registered_by UUID NOT NULL REFERENCES users(id),
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    local_id VARCHAR(36),
    is_synced BOOLEAN NOT NULL DEFAULT FALSE,
    synced_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_assets_location ON assets USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_assets_type ON assets (asset_type_id);
CREATE INDEX IF NOT EXISTS idx_assets_project ON assets (project_id);
CREATE INDEX IF NOT EXISTS idx_assets_code ON assets (asset_code);

-- 8. Survey Forms table
CREATE TABLE IF NOT EXISTS survey_forms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    description TEXT,
    asset_type_id UUID REFERENCES asset_types(id),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Survey Form Fields table
CREATE TABLE IF NOT EXISTS survey_form_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    form_id UUID NOT NULL REFERENCES survey_forms(id) ON DELETE CASCADE,
    field_key VARCHAR(100) NOT NULL,
    label VARCHAR(255) NOT NULL,
    label_sw VARCHAR(255),
    field_type VARCHAR(30) NOT NULL,
    options JSONB,
    validation_rules JSONB,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    depends_on_field VARCHAR(100),
    depends_on_value TEXT,
    section VARCHAR(100),
    hint TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (form_id, field_key)
);

-- Link default forms back to asset types if needed, handled post-tables creation

-- 10. Tasks table
CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id),
    assigned_to UUID NOT NULL REFERENCES users(id),
    assigned_by UUID NOT NULL REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    task_type VARCHAR(50) NOT NULL,
    asset_id UUID REFERENCES assets(id),
    area GEOMETRY(POLYGON, 4326),
    priority VARCHAR(20) NOT NULL DEFAULT 'normal',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    due_date DATE,
    completed_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks (assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks (project_id);

-- 11. Inspection Records table
CREATE TABLE IF NOT EXISTS inspection_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID REFERENCES assets(id),
    project_id UUID NOT NULL REFERENCES projects(id),
    task_id UUID REFERENCES tasks(id),
    officer_id UUID NOT NULL REFERENCES users(id),
    form_id UUID REFERENCES survey_forms(id),
    record_type VARCHAR(50) NOT NULL,
    title VARCHAR(255),
    description TEXT,
    overall_condition VARCHAR(30),
    issues_found JSONB,
    location GEOMETRY(POINT, 4326),
    altitude_m DECIMAL(8,2),
    gps_accuracy_m DECIMAL(6,2),
    location_method VARCHAR(30) DEFAULT 'gps',
    inspection_started_at TIMESTAMPTZ,
    inspection_finished_at TIMESTAMPTZ,
    inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    device_id VARCHAR(255),
    app_version VARCHAR(20),
    os_version VARCHAR(50),
    status VARCHAR(30) NOT NULL DEFAULT 'draft',
    supervisor_notes TEXT,
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    ai_validation_status VARCHAR(30) DEFAULT 'pending',
    ai_validated_at TIMESTAMPTZ,
    local_id VARCHAR(36) UNIQUE NOT NULL,
    sync_status VARCHAR(20) NOT NULL DEFAULT 'synced',
    synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_records_location ON inspection_records USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_records_officer ON inspection_records (officer_id, inspected_at);
CREATE INDEX IF NOT EXISTS idx_records_project ON inspection_records (project_id, status);
CREATE INDEX IF NOT EXISTS idx_records_asset ON inspection_records (asset_id);
CREATE INDEX IF NOT EXISTS idx_records_ai_status ON inspection_records (ai_validation_status);

-- 12. Survey Responses table
CREATE TABLE IF NOT EXISTS survey_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_id UUID NOT NULL REFERENCES inspection_records(id) ON DELETE CASCADE,
    field_id UUID NOT NULL REFERENCES survey_form_fields(id),
    field_key VARCHAR(100) NOT NULL,
    response_text TEXT,
    response_number DECIMAL(15,5),
    response_boolean BOOLEAN,
    response_date DATE,
    response_json JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (record_id, field_key)
);

-- 13. Photos table
CREATE TABLE IF NOT EXISTS photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_id UUID REFERENCES inspection_records(id) ON DELETE CASCADE,
    asset_id UUID REFERENCES assets(id),
    storage_key VARCHAR(500) NOT NULL,
    thumbnail_key VARCHAR(500),
    original_filename VARCHAR(255),
    mime_type VARCHAR(50) NOT NULL DEFAULT 'image/jpeg',
    file_size_bytes INTEGER,
    location GEOMETRY(POINT, 4326),
    altitude_m DECIMAL(8,2),
    captured_at TIMESTAMPTZ,
    device_id VARCHAR(255),
    photo_type VARCHAR(50) DEFAULT 'inspection',
    caption TEXT,
    is_blurry BOOLEAN DEFAULT FALSE,
    blur_score DECIMAL(5,3),
    ai_labels JSONB,
    ai_confidence DECIMAL(5,3),
    local_id VARCHAR(36),
    is_synced BOOLEAN NOT NULL DEFAULT FALSE,
    synced_at TIMESTAMPTZ,
    uploaded_by UUID REFERENCES users(id),
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_photos_record ON photos (record_id);
CREATE INDEX IF NOT EXISTS idx_photos_location ON photos USING GIST (location);

-- 14. Voice Notes table
CREATE TABLE IF NOT EXISTS voice_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_id UUID REFERENCES inspection_records(id) ON DELETE CASCADE,
    storage_key VARCHAR(500) NOT NULL,
    original_filename VARCHAR(255),
    mime_type VARCHAR(50) NOT NULL DEFAULT 'audio/mpeg',
    file_size_bytes INTEGER,
    duration_seconds INTEGER,
    transcription TEXT,
    transcription_language VARCHAR(10) DEFAULT 'sw',
    transcription_confidence DECIMAL(5,3),
    local_id VARCHAR(36),
    is_synced BOOLEAN NOT NULL DEFAULT FALSE,
    synced_at TIMESTAMPTZ,
    caption TEXT,
    recorded_by UUID REFERENCES users(id),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. GPS Tracks table
CREATE TABLE IF NOT EXISTS gps_tracks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    officer_id UUID NOT NULL REFERENCES users(id),
    project_id UUID REFERENCES projects(id),
    task_id UUID REFERENCES tasks(id),
    track_date DATE NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    track_line GEOMETRY(LINESTRING, 4326),
    total_distance_km DECIMAL(10,3),
    point_count INTEGER,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. GPS Track Points table
CREATE TABLE IF NOT EXISTS gps_track_points (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id UUID NOT NULL REFERENCES gps_tracks(id) ON DELETE CASCADE,
    location GEOMETRY(POINT, 4326) NOT NULL,
    altitude_m DECIMAL(8,2),
    accuracy_m DECIMAL(6,2),
    speed_kmh DECIMAL(6,2),
    captured_at TIMESTAMPTZ NOT NULL,
    sequence INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gps_track_points_track ON gps_track_points (track_id, sequence);
CREATE INDEX IF NOT EXISTS idx_gps_track_points_location ON gps_track_points USING GIST (location);

-- 17. Sync Events table
CREATE TABLE IF NOT EXISTS sync_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    officer_id UUID NOT NULL REFERENCES users(id),
    device_id VARCHAR(255),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'in_progress',
    records_uploaded INTEGER DEFAULT 0,
    photos_uploaded INTEGER DEFAULT 0,
    voice_notes_uploaded INTEGER DEFAULT 0,
    bytes_uploaded BIGINT DEFAULT 0,
    records_downloaded INTEGER DEFAULT 0,
    bytes_downloaded BIGINT DEFAULT 0,
    conflicts_detected INTEGER DEFAULT 0,
    errors JSONB,
    ip_address VARCHAR(45),
    network_type VARCHAR(30)
);

CREATE INDEX IF NOT EXISTS idx_sync_events_officer ON sync_events (officer_id, started_at);

-- 18. AI Flags table
CREATE TABLE IF NOT EXISTS ai_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_id UUID NOT NULL REFERENCES inspection_records(id) ON DELETE CASCADE,
    photo_id UUID REFERENCES photos(id),
    flag_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning',
    description TEXT NOT NULL,
    details JSONB,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_by UUID REFERENCES users(id),
    resolved_at TIMESTAMPTZ,
    resolution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_flags_record ON ai_flags (record_id, is_resolved);

-- 19. Notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT,
    data JSONB,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    is_sent BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Audit Logs table (base, we will partition it if desired in Postgres)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    old_value JSONB,
    new_value JSONB,
    ip_address VARCHAR(45),
    device_id VARCHAR(255),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
