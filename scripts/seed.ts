import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load env variables
dotenv.config({ path: path.join(__dirname, '..', 'backend', '.env') });

const entitiesPath = path.join(__dirname, '..', 'backend', 'src', 'database', 'entities', '*.entity.{ts,js}');

const datasource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'geoinspect_user',
  password: process.env.DB_PASSWORD || 'geoinspect_password',
  database: process.env.DB_DATABASE || 'geoinspect_db',
  synchronize: false,
  entities: [entitiesPath],
});

async function run() {
  console.log('Connecting to database for seeding...');
  await datasource.initialize();
  console.log('Connected!');

  const queryRunner = datasource.createQueryRunner();

  try {
    // 1. Seed Roles
    console.log('Seeding roles...');
    const roles = [
      { name: 'admin', description: 'System Administrator with full access' },
      { name: 'supervisor', description: 'Field supervisor responsible for reviewing inspections' },
      { name: 'field_officer', description: 'Officer collecting data in the field' },
      { name: 'manager', description: 'REA Project Manager for viewing analytics and reports' },
    ];

    const seededRoles: Record<string, string> = {};

    for (const r of roles) {
      const existing = await queryRunner.query('SELECT id FROM roles WHERE name = $1', [r.name]);
      if (existing.length === 0) {
        const insert = await queryRunner.query(
          'INSERT INTO roles (name, description) VALUES ($1, $2) RETURNING id',
          [r.name, r.description]
        );
        seededRoles[r.name] = insert[0].id;
        console.log(`Created role: ${r.name}`);
      } else {
        seededRoles[r.name] = existing[0].id;
        console.log(`Role ${r.name} already exists`);
      }
    }

    // 2. Seed Default Admin User
    console.log('Seeding default admin user...');
    const adminEmail = 'admin@rea.go.tz';
    const adminEmployeeNum = 'REA-0001';
    const existingAdmin = await queryRunner.query('SELECT id FROM users WHERE email = $1', [adminEmail]);

    let adminId = '';
    if (existingAdmin.length === 0) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash('Admin@REA2026', salt);

      const insertUser = await queryRunner.query(
        `INSERT INTO users (employee_number, full_name, email, phone, password_hash, is_active)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [adminEmployeeNum, 'System Administrator', adminEmail, '+255700000000', passwordHash, true]
      );
      adminId = insertUser[0].id;
      console.log(`Created default admin user: ${adminEmail} (PW: Admin@REA2026)`);
    } else {
      adminId = existingAdmin[0].id;
      console.log(`Admin user already exists`);
    }

    // 3. Assign admin role to admin user
    const adminRoleAssignment = await queryRunner.query(
      'SELECT * FROM user_roles WHERE user_id = $1 AND role_id = $2',
      [adminId, seededRoles['admin']]
    );

    if (adminRoleAssignment.length === 0) {
      await queryRunner.query(
        'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)',
        [adminId, seededRoles['admin']]
      );
      console.log('Assigned admin role to admin user');
    }

    // 4. Seed Default Asset Types
    console.log('Seeding default asset types...');
    const assetTypes = [
      { code: 'POLE', name: 'Electricity Pole', description: 'Wooden or concrete electrical distribution pole', icon_name: 'bolt', color_hex: '#EAB308' },
      { code: 'TRANSFORMER', name: 'Transformer', description: 'Voltage step-up or step-down transformer unit', icon_name: 'box', color_hex: '#EF4444' },
      { code: 'POWER_LINE', name: 'Power Line', description: 'Low, medium, or high voltage transmission line segment', icon_name: 'trending-up', color_hex: '#3B82F6' },
      { code: 'CONSTRUCTION_SITE', name: 'Construction Activity', description: 'Electrification site under development', icon_name: 'hammer', color_hex: '#10B981' },
    ];

    for (const at of assetTypes) {
      const existing = await queryRunner.query('SELECT id FROM asset_types WHERE code = $1', [at.code]);
      if (existing.length === 0) {
        await queryRunner.query(
          'INSERT INTO asset_types (code, name, description, icon_name, color_hex) VALUES ($1, $2, $3, $4, $5)',
          [at.code, at.name, at.description, at.icon_name, at.color_hex]
        );
        console.log(`Created asset type: ${at.code}`);
      } else {
        console.log(`Asset type ${at.code} already exists`);
      }
    }

    console.log('Database seeding completed successfully!');
  } catch (error) {
    console.error('Error during database seeding:', error);
  } finally {
    await queryRunner.release();
    await datasource.destroy();
  }
}

run();
