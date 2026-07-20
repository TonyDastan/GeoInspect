import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { User } from '../../database/entities';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;

  const mockUser = {
    id: 'u-1',
    email: 'test@rea.go.tz',
    employeeNumber: 'REA123',
    fullName: 'John Doe',
    passwordHash: 'hashedpassword',
    userRoles: [
      {
        role: {
          name: 'officer',
        },
      },
    ],
  } as unknown as User;

  beforeEach(async () => {
    const mockUsersService = {
      findByEmail: jest.fn(),
      findByEmployeeNumber: jest.fn(),
      updateLastLogin: jest.fn(),
    };

    const mockJwtService = {
      sign: jest.fn().mockReturnValue('mocked-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  describe('validateUser', () => {
    it('should validate user by email successfully', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await authService.validateUser('test@rea.go.tz', 'password');
      expect(result).toBeDefined();
      expect(result.id).toBe(mockUser.id);
      expect(result.passwordHash).toBeUndefined();
      expect(usersService.findByEmail).toHaveBeenCalledWith('test@rea.go.tz');
    });

    it('should validate user by employee number successfully', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.findByEmployeeNumber.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await authService.validateUser('REA123', 'password');
      expect(result).toBeDefined();
      expect(result.id).toBe(mockUser.id);
      expect(usersService.findByEmployeeNumber).toHaveBeenCalledWith('REA123');
    });

    it('should return null on incorrect password', async () => {
      usersService.findByEmail.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const result = await authService.validateUser('test@rea.go.tz', 'wrong-pass');
      expect(result).toBeNull();
    });

    it('should return null if user is not found', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      usersService.findByEmployeeNumber.mockResolvedValue(null);

      const result = await authService.validateUser('unknown', 'pass');
      expect(result).toBeNull();
    });
  });

  describe('login', () => {
    it('should perform login and return tokens', async () => {
      usersService.updateLastLogin.mockResolvedValue(undefined);

      const result = await authService.login(mockUser, 'dev-123');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.fullName).toBe(mockUser.fullName);
      expect(usersService.updateLastLogin).toHaveBeenCalledWith(mockUser.id);
      expect(jwtService.sign).toHaveBeenCalled();
    });
  });
});
