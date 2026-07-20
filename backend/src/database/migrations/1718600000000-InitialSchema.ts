import { MigrationInterface, QueryRunner } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';

export class InitialSchema1718600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Read SQL file relative to the project root or migration folder
    // The path scripts/init.sql is located in the root of the monorepo, which is ../../scripts/init.sql relative to this file
    const sqlFilePath = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'init.sql');
    
    let sqlQuery = '';
    try {
      sqlQuery = fs.readFileSync(sqlFilePath, 'utf8');
    } catch (error) {
      // Fallback: try relative to current execution context or other common structures
      const fallbackPath = path.join(process.cwd(), 'scripts', 'init.sql');
      sqlQuery = fs.readFileSync(fallbackPath, 'utf8');
    }

    // Split query by statement and execute if necessary, or execute full block since PostgreSQL supports multi-statement queries in a single string
    await queryRunner.query(sqlQuery);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop all tables and extensions in reverse order
    await queryRunner.query(`
      DROP TABLE IF EXISTS audit_logs CASCADE;
      DROP TABLE IF EXISTS notifications CASCADE;
      DROP TABLE IF EXISTS ai_flags CASCADE;
      DROP TABLE IF EXISTS sync_events CASCADE;
      DROP TABLE IF EXISTS gps_track_points CASCADE;
      DROP TABLE IF EXISTS gps_tracks CASCADE;
      DROP TABLE IF EXISTS voice_notes CASCADE;
      DROP TABLE IF EXISTS photos CASCADE;
      DROP TABLE IF EXISTS survey_responses CASCADE;
      DROP TABLE IF EXISTS inspection_records CASCADE;
      DROP TABLE IF EXISTS tasks CASCADE;
      DROP TABLE IF EXISTS survey_form_fields CASCADE;
      DROP TABLE IF EXISTS survey_forms CASCADE;
      DROP TABLE IF EXISTS assets CASCADE;
      DROP TABLE IF EXISTS asset_types CASCADE;
      DROP TABLE IF EXISTS project_officers CASCADE;
      DROP TABLE IF EXISTS projects CASCADE;
      DROP TABLE IF EXISTS user_roles CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
      DROP TABLE IF EXISTS roles CASCADE;
    `);
  }
}
