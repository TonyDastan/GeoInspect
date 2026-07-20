import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InspectionRecord, SurveyResponse, Photo, VoiceNote, AIFlag } from '../../database/entities';
import { CreateInspectionDto, ReviewInspectionDto } from './dto/create-inspection.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class InspectionsService {
  constructor(
    @InjectRepository(InspectionRecord)
    private readonly inspectionRepository: Repository<InspectionRecord>,
    @InjectRepository(SurveyResponse)
    private readonly surveyResponseRepository: Repository<SurveyResponse>,
    @InjectRepository(Photo)
    private readonly photoRepository: Repository<Photo>,
    @InjectRepository(VoiceNote)
    private readonly voiceNoteRepository: Repository<VoiceNote>,
    @InjectRepository(AIFlag)
    private readonly aiFlagRepository: Repository<AIFlag>,
    @InjectQueue('ai-validation')
    private readonly validationQueue: Queue,
    private readonly dataSource: DataSource,
  ) {}

  // Create/Submit an inspection record transactionally
  async create(createDto: CreateInspectionDto, officerId: string): Promise<InspectionRecord> {
    // Check if localId already exists to ensure idempotency
    const existing = await this.inspectionRepository.findOne({
      where: { localId: createDto.localId },
    });

    if (existing) {
      return existing; // Idempotent support: return already saved inspection
    }

    const result = await this.dataSource.transaction(async (entityManager) => {
      // Setup spatial coordinates format
      let location: any = null;
      if (createDto.latitude !== undefined && createDto.longitude !== undefined) {
        location = {
          type: 'Point',
          coordinates: [createDto.longitude, createDto.latitude], // GeoJSON standard: [longitude, latitude]
        };
      }

      // Create the record
      const inspectionRecord = entityManager.create(InspectionRecord, {
        projectId: createDto.projectId,
        assetId: createDto.assetId || null,
        taskId: createDto.taskId || null,
        formId: createDto.formId || null,
        officerId,
        recordType: createDto.recordType,
        title: createDto.title || null,
        description: createDto.description || null,
        overallCondition: createDto.overallCondition || null,
        issuesFound: createDto.issuesFound || null,
        location,
        altitudeM: createDto.altitudeM || null,
        gpsAccuracyM: createDto.gpsAccuracyM || null,
        locationMethod: createDto.locationMethod || 'gps',
        inspectionStartedAt: createDto.inspectionStartedAt ? new Date(createDto.inspectionStartedAt) : null,
        inspectionFinishedAt: createDto.inspectionFinishedAt ? new Date(createDto.inspectionFinishedAt) : null,
        inspectedAt: createDto.inspectedAt ? new Date(createDto.inspectedAt) : new Date(),
        deviceId: createDto.deviceId || null,
        appVersion: createDto.appVersion || null,
        osVersion: createDto.osVersion || null,
        localId: createDto.localId,
        status: 'submitted',
        syncStatus: 'synced',
        syncedAt: new Date(),
      } as any);

      const savedRecord = await entityManager.save(InspectionRecord, inspectionRecord);

      // Create nested Survey Responses if present
      if (createDto.responses && createDto.responses.length > 0) {
        const responseEntities = createDto.responses.map((resp) => 
          entityManager.create(SurveyResponse, {
            recordId: savedRecord.id,
            fieldId: resp.fieldId,
            fieldKey: resp.fieldKey,
            responseText: resp.responseText || null,
            responseNumber: resp.responseNumber || null,
            responseBoolean: resp.responseBoolean !== undefined ? resp.responseBoolean : null,
            responseDate: resp.responseDate || null,
            responseJson: resp.responseJson || null,
          } as any)
        );
        savedRecord.responses = await entityManager.save(SurveyResponse, responseEntities);
      } else {
        savedRecord.responses = [];
      }

      // Associate orphaned media uploaded with the same localId or recordId
      // We search for photos and voice notes matching either localId of inspection
      await entityManager.update(
        Photo,
        { localId: createDto.localId },
        { recordId: savedRecord.id }
      );

      await entityManager.update(
        VoiceNote,
        { localId: createDto.localId },
        { recordId: savedRecord.id }
      );

      return savedRecord;
    });

    try {
      await this.validationQueue.add('validate-inspection', { recordId: result.id });
    } catch (err) {
      console.error(`Failed to enqueue validation job for record ${result.id}:`, err);
    }

    return result;
  }

  // Find all inspection records based on filters
  async findAll(filters: {
    projectId?: string;
    officerId?: string;
    status?: string;
    assetId?: string;
  }): Promise<InspectionRecord[]> {
    const query = this.inspectionRepository
      .createQueryBuilder('inspection')
      .leftJoinAndSelect('inspection.project', 'project')
      .leftJoinAndSelect('inspection.officer', 'officer')
      .leftJoinAndSelect('inspection.asset', 'asset')
      .leftJoinAndSelect('inspection.form', 'form');

    if (filters.projectId) {
      query.andWhere('inspection.projectId = :projectId', { projectId: filters.projectId });
    }
    if (filters.officerId) {
      query.andWhere('inspection.officerId = :officerId', { officerId: filters.officerId });
    }
    if (filters.status) {
      query.andWhere('inspection.status = :status', { status: filters.status });
    }
    if (filters.assetId) {
      query.andWhere('inspection.assetId = :assetId', { assetId: filters.assetId });
    }

    query.orderBy('inspection.inspectedAt', 'DESC');
    return query.getMany();
  }

  // Find single inspection record details with responses and media
  async findOne(id: string): Promise<any> {
    const record = await this.inspectionRepository.findOne({
      where: { id },
      relations: {
        project: true,
        officer: true,
        asset: true,
        form: {
          fields: true
        },
        responses: true,
      },
    });

    if (!record) {
      throw new NotFoundException(`Inspection record with ID ${id} not found`);
    }

    // Fetch related photos, voice notes, and AI flags manually
    const photos = await this.photoRepository.find({ where: { recordId: id } });
    const voiceNotes = await this.voiceNoteRepository.find({ where: { recordId: id } });
    const aiFlags = await this.aiFlagRepository.find({ where: { recordId: id }, order: { createdAt: 'ASC' } });

    return {
      ...record,
      photos,
      voiceNotes,
      aiFlags,
    };
  }

  // Submit supervisor review
  async review(id: string, reviewDto: ReviewInspectionDto, reviewerUserId: string): Promise<InspectionRecord> {
    const record = await this.inspectionRepository.findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(`Inspection record with ID ${id} not found`);
    }

    record.status = reviewDto.status;
    record.supervisorNotes = (reviewDto.supervisorNotes || null) as any;
    record.reviewedByUserId = reviewerUserId;
    record.reviewedAt = new Date();

    return this.inspectionRepository.save(record);
  }
}
