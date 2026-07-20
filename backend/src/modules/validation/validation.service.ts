import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Readable } from 'stream';
import sharp from 'sharp';
import { InspectionRecord, AIFlag, Photo, Project, SurveyForm } from '../../database/entities';
import { MediaService } from '../media/media.service';

function streamToBuffer(stream: Readable): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: any[] = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', (err) => reject(err));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

@Injectable()
export class ValidationService {
  constructor(
    @InjectRepository(InspectionRecord)
    private readonly inspectionRepository: Repository<InspectionRecord>,
    @InjectRepository(AIFlag)
    private readonly aiFlagRepository: Repository<AIFlag>,
    @InjectRepository(Photo)
    private readonly photoRepository: Repository<Photo>,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(SurveyForm)
    private readonly surveyFormRepository: Repository<SurveyForm>,
    private readonly mediaService: MediaService,
  ) {}

  // Run AI Validation check on an inspection record
  async validateInspection(recordId: string): Promise<void> {
    const record = await this.inspectionRepository.findOne({
      where: { id: recordId },
      relations: {
        project: true,
        responses: true,
        asset: {
          assetType: true,
        },
      },
    });

    if (!record) {
      console.error(`[AI-Validation] Inspection record with ID ${recordId} not found`);
      return;
    }

    // Load related photos manually
    const photos = await this.photoRepository.find({ where: { recordId } });

    // Clear existing unresolved AI flags for this record to avoid duplication on re-runs
    await this.aiFlagRepository.delete({ recordId, isResolved: false });

    const flagsToSave: any[] = [];

    // 1. GPS Plausibility & Tanzania boundary check
    let hasValidGPS = false;
    let longitude = 0;
    let latitude = 0;

    if (record.location && record.location.coordinates) {
      longitude = record.location.coordinates[0];
      latitude = record.location.coordinates[1];
      hasValidGPS = true;

      // Tanzania bounding box bounds check:
      // Longitude: 29.0 to 40.5
      // Latitude: -12.0 to -1.0
      if (longitude < 29.0 || longitude > 40.5 || latitude < -12.0 || latitude > -1.0) {
        flagsToSave.push(this.aiFlagRepository.create({
          recordId: record.id,
          flagType: 'outside_project_area',
          severity: 'error',
          description: `Viwianishi vya GPS viko nje ya eneo la Tanzania (Lat: ${latitude.toFixed(5)}, Long: ${longitude.toFixed(5)}).`,
          details: { latitude, longitude, boundary: 'Tanzania' },
        } as any));
      } else if (record.project && record.project.boundary) {
        // Project polygon containment check
        try {
          const result = await this.inspectionRepository.query(
            `SELECT ST_Contains(
              ST_SetSRID(ST_GeomFromGeoJSON($1), 4326),
              ST_SetSRID(ST_Point($2, $3), 4326)
            ) as contains`,
            [JSON.stringify(record.project.boundary), longitude, latitude]
          );
          const isInside = result[0]?.contains === true;

          if (!isInside) {
            flagsToSave.push(this.aiFlagRepository.create({
              recordId: record.id,
              flagType: 'outside_project_area',
              severity: 'warning',
              description: `Viwianishi vya GPS viko nje ya mipaka ya mradi wa "${record.project.name}".`,
              details: { latitude, longitude, projectId: record.projectId },
            } as any));
          }
        } catch (err) {
          console.error('[AI-Validation] Project boundary spatial check failed:', err);
        }
      }
    } else if (record.recordType === 'asset_inspection' || record.recordType === 'registration') {
      flagsToSave.push(this.aiFlagRepository.create({
        recordId: record.id,
        flagType: 'invalid_gps',
        severity: 'error',
        description: 'Viwianishi vya GPS havipo au si sahihi katika ripoti hii.',
        details: {},
      } as any));
    }

    // 2. Schema / Completeness Check
    if (record.formId) {
      const form = await this.surveyFormRepository.findOne({
        where: { id: record.formId },
        relations: { fields: true },
      });

      if (form && form.fields) {
        for (const field of form.fields) {
          if (field.isRequired) {
            const resp = record.responses.find(r => r.fieldId === field.id || r.fieldKey === field.fieldKey);
            const isEmpty = !resp || 
              (resp.responseText === null && resp.responseNumber === null && resp.responseBoolean === null && resp.responseDate === null);
            
            if (isEmpty) {
              flagsToSave.push(this.aiFlagRepository.create({
                recordId: record.id,
                flagType: 'missing_required_field',
                severity: 'warning',
                description: `Sehemu ya lazima ya fomu "${field.labelSw || field.label}" haijajazwa.`,
                details: { fieldKey: field.fieldKey, fieldId: field.id },
              } as any));
            }
          }
        }
      }
    }

    // 3. Duplicate submissions detection (within 5 meters in past 24 hours)
    if (hasValidGPS) {
      try {
        const timeLimit = new Date(record.inspectedAt.getTime() - 24 * 60 * 60 * 1000);
        const duplicates = await this.inspectionRepository
          .createQueryBuilder('other')
          .where('other.id != :id', { id: record.id })
          .andWhere('other.projectId = :projectId', { projectId: record.projectId })
          .andWhere('other.recordType = :recordType', { recordType: record.recordType })
          .andWhere('other.inspectedAt >= :timeLimit', { timeLimit })
          .andWhere('ST_DWithin(other.location::geography, ST_SetSRID(ST_Point(:lng, :lat), 4326)::geography, 5)')
          .setParameters({ lng: longitude, lat: latitude })
          .getMany();

        if (duplicates.length > 0) {
          flagsToSave.push(this.aiFlagRepository.create({
            recordId: record.id,
            flagType: 'duplicate_record',
            severity: 'warning',
            description: `Ripoti hii inaonekana kurudiwa. Ripoti nyingine inayofanana ipo ndani ya mita 5 na iliwasilishwa ndani ya saa 24 zilizopita.`,
            details: { duplicateRecordIds: duplicates.map(d => d.id) },
          } as any));
        }
      } catch (err) {
        console.error('[AI-Validation] Duplicate check query error:', err);
      }
    }

    // 4. Photo Quality (Blur) & Asset Type verification
    if (photos.length === 0 && (record.recordType === 'asset_inspection' || record.recordType === 'registration')) {
      flagsToSave.push(this.aiFlagRepository.create({
        recordId: record.id,
        flagType: 'missing_photo',
        severity: 'error',
        description: 'Ukaguzi huu hauna picha yoyote iliyoambatanishwa.',
        details: {},
      } as any));
    } else {
      for (const photo of photos) {
        let variance = 0;
        let isBlurry = false;

        try {
          const stream = await this.mediaService.getFileStream('photos', photo.storageKey);
          const buffer = await streamToBuffer(stream);

          // Calculate Laplace variance on resized greyscale image to optimize performance
          const convolved = await sharp(buffer)
            .resize(400, 400)
            .greyscale()
            .convolve({
              width: 3,
              height: 3,
              kernel: [
                0,  1, 0,
                1, -4, 1,
                0,  1, 0
              ]
            })
            .raw()
            .toBuffer();

          let sum = 0;
          for (let i = 0; i < convolved.length; i++) {
            sum += convolved[i];
          }
          const mean = sum / convolved.length;

          let temp = 0;
          for (let i = 0; i < convolved.length; i++) {
            temp += (convolved[i] - mean) ** 2;
          }
          variance = temp / convolved.length;
          isBlurry = variance < 15.0; // Blur threshold

          // Save blur score back to Photo entity
          photo.blurScore = variance;
          photo.isBlurry = isBlurry;
          await this.photoRepository.save(photo);

          if (isBlurry) {
            flagsToSave.push(this.aiFlagRepository.create({
              recordId: record.id,
              photoId: photo.id,
              flagType: 'blurry_photo',
              severity: 'warning',
              description: `Picha ina ukungu mwingi au haisomeki vizuri (Blur score: ${variance.toFixed(2)}).`,
              details: { blurScore: variance, storageKey: photo.storageKey },
            } as any));
          }
        } catch (err) {
          console.error(`[AI-Validation] Photo blur processing failed for photo ${photo.id}:`, err);
        }

        // Asset Type Verification (keyword matching)
        if (record.asset && record.asset.assetType) {
          const assetTypeCode = record.asset.assetType.code;
          const caption = (photo.caption || '').toLowerCase();
          const filename = (photo.originalFilename || '').toLowerCase();

          if (assetTypeCode === 'POLE' && (caption.includes('transformer') || caption.includes('transfoma') || filename.includes('transformer'))) {
            flagsToSave.push(this.aiFlagRepository.create({
              recordId: record.id,
              photoId: photo.id,
              flagType: 'wrong_asset_type',
              severity: 'warning',
              description: `Aina ya rasilimali (${record.asset.assetType.name}) hailingani na maelezo ya picha iliyowasilishwa.`,
              details: { assetType: assetTypeCode, photoCaption: photo.caption },
            } as any));
          } else if (assetTypeCode === 'TRANSFORMER' && (caption.includes('nguzo') || caption.includes('pole') || filename.includes('pole'))) {
            flagsToSave.push(this.aiFlagRepository.create({
              recordId: record.id,
              photoId: photo.id,
              flagType: 'wrong_asset_type',
              severity: 'warning',
              description: `Aina ya rasilimali (${record.asset.assetType.name}) hailingani na maelezo ya picha iliyowasilishwa.`,
              details: { assetType: assetTypeCode, photoCaption: photo.caption },
            } as any));
          }
        }
      }
    }

    // Save flags in DB
    if (flagsToSave.length > 0) {
      await this.aiFlagRepository.save(flagsToSave);
      record.aiValidationStatus = 'flagged';
    } else {
      record.aiValidationStatus = 'validated';
    }

    record.aiValidatedAt = new Date();
    await this.inspectionRepository.save(record);
    console.log(`[AI-Validation] Finished validation for record ${recordId}. Status: ${record.aiValidationStatus}. Flags raised: ${flagsToSave.length}`);
  }

  // Get unresolved flags
  async getUnresolvedFlags(): Promise<AIFlag[]> {
    return this.aiFlagRepository.find({
      where: { isResolved: false },
      relations: {
        record: {
          project: true,
          officer: true,
        },
      },
      order: { createdAt: 'DESC' },
    });
  }

  // Resolve a flag
  async resolveFlag(flagId: string, userId: string, notes: string): Promise<AIFlag> {
    const flag = await this.aiFlagRepository.findOne({
      where: { id: flagId },
      relations: { record: true },
    });

    if (!flag) {
      throw new NotFoundException(`AI Flag with ID ${flagId} not found`);
    }

    flag.isResolved = true;
    flag.resolvedByUserId = userId;
    flag.resolvedAt = new Date();
    flag.resolutionNotes = notes;

    const savedFlag = await this.aiFlagRepository.save(flag);

    // Recheck if there are any remaining unresolved flags for this record
    const unresolvedCount = await this.aiFlagRepository.count({
      where: { recordId: flag.recordId, isResolved: false },
    });

    if (unresolvedCount === 0) {
      await this.inspectionRepository.update(
        { id: flag.recordId },
        { aiValidationStatus: 'validated' }
      );
    }

    return savedFlag;
  }
}
