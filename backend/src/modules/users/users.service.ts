import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, Role, UserRole, AuditLog } from '../../database/entities';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Role)
    private rolesRepository: Repository<Role>,
    @InjectRepository(UserRole)
    private userRolesRepository: Repository<UserRole>,
    @InjectRepository(AuditLog)
    private auditLogsRepository: Repository<AuditLog>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<Omit<User, 'passwordHash'>> {
    const { employeeNumber, email, password, roles, ...userData } = createUserDto;

    // Check unique fields
    const existingUser = await this.usersRepository.findOne({
      where: [{ employeeNumber }, { email }],
    });

    if (existingUser) {
      throw new ConflictException('User with this employee number or email already exists');
    }

    // Hash password
    const salt = await bcrypt.genSalt();
    const passwordHash = await bcrypt.hash(password, salt);

    // Save user entity
    const user = this.usersRepository.create({
      ...userData,
      employeeNumber,
      email,
      passwordHash,
    });

    const savedUser = await this.usersRepository.save(user);

    // Assign roles
    if (roles && roles.length > 0) {
      for (const roleName of roles) {
        const role = await this.rolesRepository.findOne({ where: { name: roleName } });
        if (role) {
          const userRole = this.userRolesRepository.create({
            userId: savedUser.id,
            roleId: role.id,
          });
          await this.userRolesRepository.save(userRole);
        }
      }
    }

    // Return user without password hash and with assigned roles
    const { passwordHash: _, ...result } = savedUser;
    return {
      ...result,
      roles: roles || [],
    } as any;
  }

  async findAll(): Promise<any[]> {
    const users = await this.usersRepository.find({
      relations: {
        userRoles: {
          role: true,
        },
      },
      order: {
        fullName: 'ASC',
      },
    });

    return users.map((user) => {
      const { passwordHash, userRoles, ...result } = user;
      return {
        ...result,
        roles: userRoles?.map((ur) => ur.role.name) || [],
      };
    });
  }

  async update(id: string, updateUserDto: any): Promise<any> {
    const user = await this.findOne(id);
    const { roles, password, ...userData } = updateUserDto;

    // Update basic fields
    Object.assign(user, userData);

    // Update password if provided
    if (password) {
      const salt = await bcrypt.genSalt();
      user.passwordHash = await bcrypt.hash(password, salt);
    }

    await this.usersRepository.save(user);

    // Update roles if provided
    if (roles) {
      // Clear old roles
      await this.userRolesRepository.delete({ userId: id });

      // Assign new roles
      for (const roleName of roles) {
        const role = await this.rolesRepository.findOne({ where: { name: roleName } });
        if (role) {
          const userRole = this.userRolesRepository.create({
            userId: id,
            roleId: role.id,
          });
          await this.userRolesRepository.save(userRole);
        }
      }
    }

    const updatedUser = await this.findOne(id);
    const { passwordHash, userRoles, ...result } = updatedUser;
    return {
      ...result,
      roles: userRoles?.map((ur) => ur.role.name) || [],
    };
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: {
        userRoles: {
          role: true,
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email, isActive: true },
      relations: {
        userRoles: {
          role: true,
        },
      },
    });
  }

  async findByEmployeeNumber(employeeNumber: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { employeeNumber, isActive: true },
      relations: {
        userRoles: {
          role: true,
        },
      },
    });
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.usersRepository.update(id, { lastLoginAt: new Date() });
  }

  /** Alias for findOne — used by AuthService refresh token flow */
  async findById(id: string): Promise<User> {
    return this.findOne(id);
  }

  async updateLastSync(id: string): Promise<void> {
    await this.usersRepository.update(id, { lastSyncAt: new Date() });
  }

  async updateDeviceToken(id: string, token: string): Promise<void> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    user.deviceToken = token;
    await this.usersRepository.save(user);
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    return this.auditLogsRepository.find({
      relations: { user: true },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }
}
