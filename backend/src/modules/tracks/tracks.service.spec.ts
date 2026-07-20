import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { TracksService } from './tracks.service';
import { GPSTrack, GPSTrackPoint } from '../../database/entities';
import { BadRequestException } from '@nestjs/common';

describe('TracksService', () => {
  let tracksService: TracksService;
  let trackRepository: jest.Mocked<Repository<GPSTrack>>;
  let trackPointRepository: jest.Mocked<Repository<GPSTrackPoint>>;
  let dataSource: jest.Mocked<DataSource>;

  const mockOfficerId = 'user-uuid';
  const mockTrackData = {
    projectId: 'project-uuid',
    taskId: 'task-uuid',
    startedAt: '2026-06-18T10:00:00Z',
    endedAt: '2026-06-18T10:15:00Z',
    points: [
      {
        latitude: -6.18,
        longitude: 35.75,
        altitude: 1120.5,
        accuracy: 5.2,
        speed: 4.5,
        capturedAt: '2026-06-18T10:00:00Z',
      },
      {
        latitude: -6.185,
        longitude: 35.755,
        altitude: 1122.0,
        accuracy: 4.8,
        speed: 5.0,
        capturedAt: '2026-06-18T10:15:00Z',
      },
    ],
  };

  beforeEach(async () => {
    const mockTrackRepo = {
      find: jest.fn(),
    };

    const mockTrackPointRepo = {
      find: jest.fn(),
    };

    const mockEntityManager = {
      query: jest.fn().mockResolvedValue([{ length: 0.85 }]), // mock 0.85 km track length
      create: jest.fn().mockImplementation((entityClass, properties) => properties),
      save: jest.fn().mockImplementation((entityClass, entities) => Promise.resolve(entities)),
    };

    const mockDataSource = {
      transaction: jest.fn().mockImplementation((cb) => cb(mockEntityManager)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TracksService,
        {
          provide: getRepositoryToken(GPSTrack),
          useValue: mockTrackRepo,
        },
        {
          provide: getRepositoryToken(GPSTrackPoint),
          useValue: mockTrackPointRepo,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    tracksService = module.get<TracksService>(TracksService);
    trackRepository = module.get(getRepositoryToken(GPSTrack));
    trackPointRepository = module.get(getRepositoryToken(GPSTrackPoint));
    dataSource = module.get(DataSource);
  });

  describe('uploadTrack', () => {
    it('should throw BadRequestException if points array is empty', async () => {
      await expect(
        tracksService.uploadTrack(mockOfficerId, { ...mockTrackData, points: [] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should calculate track distance and save track and points in a transaction', async () => {
      const result = await tracksService.uploadTrack(mockOfficerId, mockTrackData);

      expect(dataSource.transaction).toHaveBeenCalled();
      expect(result).toBeDefined();
      expect(result.officerId).toBe(mockOfficerId);
      expect(result.projectId).toBe(mockTrackData.projectId);
      expect(result.taskId).toBe(mockTrackData.taskId);
      expect(result.totalDistanceKm).toBe(0.85);
      expect(result.pointCount).toBe(2);
      expect(result.trackLine).toEqual({
        type: 'LineString',
        coordinates: [
          [35.75, -6.18],
          [35.755, -6.185],
        ],
      });
    });
  });
});
