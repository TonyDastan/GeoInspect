import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Readable } from 'stream';
import { ValidationService } from './validation.service';
import { MediaService } from '../media/media.service';
import { InspectionRecord, AIFlag, Photo, Project, SurveyForm } from '../../database/entities';

// Setup mock variable accessible in Jest mock factory (prefixed with 'mock')
const mockSharpBuffer = {
  data: Buffer.alloc(100)
};

// Mock sharp module chain
jest.mock('sharp', () => {
  return jest.fn().mockImplementation(() => {
    return {
      resize: jest.fn().mockReturnThis(),
      greyscale: jest.fn().mockReturnThis(),
      convolve: jest.fn().mockReturnThis(),
      raw: jest.fn().mockReturnThis(),
      toBuffer: jest.fn().mockImplementation(() => Promise.resolve(mockSharpBuffer.data)),
    };
  });
});

describe('ValidationService', () => {
  let validationService: ValidationService;
  let inspectionRepository: jest.Mocked<Repository<InspectionRecord>>;
  let aiFlagRepository: jest.Mocked<Repository<AIFlag>>;
  let photoRepository: jest.Mocked<Repository<Photo>>;
  let mediaService: jest.Mocked<MediaService>;

  const mockRecordId = 'rec-1';
  
  const mockInspection = {
    id: mockRecordId,
    recordType: 'asset_inspection',
    location: {
      type: 'Point',
      coordinates: [35.75, -6.18], // Dodoma
    },
    inspectedAt: new Date(),
    projectId: 'proj-1',
    project: {
      id: 'proj-1',
      name: 'Dodoma Grid Expansion',
      boundary: {
        type: 'Polygon',
        coordinates: [[[35, -6], [36, -6], [36, -7], [35, -7], [35, -6]]],
      },
    },
    responses: [],
    asset: {
      id: 'asset-1',
      assetType: {
        code: 'POLE',
        name: 'Electric Pole',
      },
    },
  } as unknown as InspectionRecord;

  beforeEach(async () => {
    const mockInspectionRepo = {
      findOne: jest.fn().mockResolvedValue(mockInspection),
      save: jest.fn().mockResolvedValue(mockInspection),
      query: jest.fn().mockResolvedValue([{ contains: true }]),
      createQueryBuilder: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        setParameters: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      }),
    };

    const mockAiFlagRepo = {
      delete: jest.fn().mockResolvedValue(undefined),
      create: jest.fn().mockImplementation((dto) => dto),
      save: jest.fn().mockImplementation((dto) => dto),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    };

    const mockPhotoRepo = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation((dto) => dto),
    };

    const mockProjectRepo = {
      findOne: jest.fn(),
    };

    const mockSurveyFormRepo = {
      findOne: jest.fn(),
    };

    const mockMediaService = {
      getFileStream: jest.fn().mockResolvedValue(Readable.from([Buffer.from('dummy-image-data')])),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ValidationService,
        {
          provide: getRepositoryToken(InspectionRecord),
          useValue: mockInspectionRepo,
        },
        {
          provide: getRepositoryToken(AIFlag),
          useValue: mockAiFlagRepo,
        },
        {
          provide: getRepositoryToken(Photo),
          useValue: mockPhotoRepo,
        },
        {
          provide: getRepositoryToken(Project),
          useValue: mockProjectRepo,
        },
        {
          provide: getRepositoryToken(SurveyForm),
          useValue: mockSurveyFormRepo,
        },
        {
          provide: MediaService,
          useValue: mockMediaService,
        },
      ],
    }).compile();

    validationService = module.get<ValidationService>(ValidationService);
    inspectionRepository = module.get(getRepositoryToken(InspectionRecord));
    aiFlagRepository = module.get(getRepositoryToken(AIFlag));
    photoRepository = module.get(getRepositoryToken(Photo));
    mediaService = module.get(MediaService);

    // Default to a non-blurry high variance convolved buffer
    const nonBlurry = Buffer.alloc(100);
    for (let i = 0; i < nonBlurry.length; i++) {
      nonBlurry[i] = i % 2 === 0 ? 0 : 255;
    }
    mockSharpBuffer.data = nonBlurry;
  });

  describe('validateInspection', () => {
    it('should validate successfully and mark validated if no issues found', async () => {
      // Mock photo present with good quality (not blurry)
      const mockPhoto = { id: 'photo-1', storageKey: 'key-1', caption: 'POLE' } as Photo;
      photoRepository.find.mockResolvedValue([mockPhoto]);

      await validationService.validateInspection(mockRecordId);

      expect(inspectionRepository.findOne).toHaveBeenCalledWith(expect.any(Object));
      expect(aiFlagRepository.delete).toHaveBeenCalled();
      expect(inspectionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          aiValidationStatus: 'validated',
        })
      );
    });

    it('should flag outside_project_area if coordinates are outside Tanzania bounds', async () => {
      const outOfTanzaniaRecord = {
        ...mockInspection,
        location: {
          type: 'Point',
          coordinates: [-122.41, 37.77], // San Francisco
        },
      } as unknown as InspectionRecord;
      inspectionRepository.findOne.mockResolvedValue(outOfTanzaniaRecord);
      photoRepository.find.mockResolvedValue([{ id: 'p1', storageKey: 'k1', caption: 'POLE' } as Photo]);

      await validationService.validateInspection(mockRecordId);

      expect(aiFlagRepository.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            flagType: 'outside_project_area',
            severity: 'error',
          }),
        ])
      );
    });

    it('should flag outside_project_area warning if coordinates are outside project boundary polygon', async () => {
      inspectionRepository.findOne.mockResolvedValue(mockInspection);
      inspectionRepository.query.mockResolvedValue([{ contains: false }]); // outside boundary
      photoRepository.find.mockResolvedValue([{ id: 'p1', storageKey: 'k1', caption: 'POLE' } as Photo]);

      await validationService.validateInspection(mockRecordId);

      expect(aiFlagRepository.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            flagType: 'outside_project_area',
            severity: 'warning',
          }),
        ])
      );
    });

    it('should flag blurry_photo if Laplace variance is below the threshold', async () => {
      // Set to blurry buffer with zero variance
      mockSharpBuffer.data = Buffer.alloc(100, 128);
      
      const mockPhoto = { id: 'photo-1', storageKey: 'key-1', caption: 'POLE' } as Photo;
      photoRepository.find.mockResolvedValue([mockPhoto]);

      await validationService.validateInspection(mockRecordId);

      expect(aiFlagRepository.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            flagType: 'blurry_photo',
            severity: 'warning',
          }),
        ])
      );
    });

    it('should flag wrong_asset_type if caption context mismatches', async () => {
      // Inspection asset type code is POLE, mock photo caption contains TRANSFORMER keyword mismatch
      const mockPhoto = { id: 'photo-1', storageKey: 'key-1', caption: 'THIS IS A TRANSFORMER AT THE SITE' } as Photo;
      photoRepository.find.mockResolvedValue([mockPhoto]);

      await validationService.validateInspection(mockRecordId);

      expect(aiFlagRepository.save).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            flagType: 'wrong_asset_type',
            severity: 'warning',
          }),
        ])
      );
    });
  });
});
