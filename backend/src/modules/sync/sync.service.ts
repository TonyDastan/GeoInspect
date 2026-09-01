import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, MoreThan, In } from 'typeorm';
import { 
  Asset, 
  InspectionRecord, 
  SurveyResponse, 
  Project, 
  AssetType, 
  SurveyForm,
  SurveyFormField,
  Photo,
  VoiceNote,
  AIFlag,
  ProjectOfficer,
  Task,
} from '../../database/entities';
import { SyncPushDto } from './dto/sync-push.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class SyncService {
  constructor(
    @InjectRepository(Asset)
    private readonly assetRepository: Repository<Asset>,
    @InjectRepository(InspectionRecord)
    private readonly inspectionRepository: Repository<InspectionRecord>,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(AssetType)
    private readonly assetTypeRepository: Repository<AssetType>,
    @InjectRepository(SurveyForm)
    private readonly surveyFormRepository: Repository<SurveyForm>,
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

  // Push local mobile records batch (idempotent + per-item error isolation)
  async push(dto: SyncPushDto, userId: string): Promise<{
    status: string;
    assetsSynced: number;
    inspectionsSynced: number;
    conflictsFound: number;
    errors: string[];
  }> {
    let assetsSynced = 0;
    let inspectionsSynced = 0;
    let conflictsFound = 0;
    const newlySyncedInspectionIds: string[] = [];
    const errors: string[] = [];

    // ── 1. Process each asset INDEPENDENTLY (no shared transaction) ──────────
    if (dto.assets && dto.assets.length > 0) {
      for (const localAsset of dto.assets) {
        try {
          // Idempotency: skip if already on server
          const existsById = await this.assetRepository.findOne({
            where: { localId: localAsset.localId },
          });
          if (existsById) {
            console.log(`Asset ${localAsset.localId} already synced, skipping.`);
            assetsSynced++; // count as synced so mobile marks it
            continue;
          }

          // Resolve assetTypeId from assetTypeCode
          let assetTypeId: string | undefined = localAsset.assetTypeId;
          if (!assetTypeId && localAsset.assetTypeCode) {
            const assetType = await this.assetTypeRepository.findOne({
              where: { code: localAsset.assetTypeCode },
            });
            if (assetType) {
              assetTypeId = assetType.id;
            } else {
              console.error(`❌ Asset ${localAsset.localId}: unknown assetTypeCode "${localAsset.assetTypeCode}"`);
              errors.push(`Asset ${localAsset.assetCode}: unknown asset type code "${localAsset.assetTypeCode}"`);
              continue; // skip this asset, don't crash others
            }
          }

          // Conflict detection: same asset code already exists
          const existsByCode = await this.assetRepository.findOne({
            where: { assetCode: localAsset.assetCode },
          });

          const location = {
            type: 'Point',
            coordinates: [localAsset.longitude, localAsset.latitude],
          };

          if (existsByCode) {
            conflictsFound++;
            const conflictAsset = this.assetRepository.create({
              assetCode: `${localAsset.assetCode}-CONFLICT-${Date.now()}`,
              assetTypeId,
              projectId: localAsset.projectId,
              name: localAsset.name,
              description: `Conflict: original tag ${localAsset.assetCode}`,
              location,
              altitudeM: localAsset.altitude,
              status: 'conflict',
              condition: localAsset.condition,
              qrCodeData: localAsset.qrCodeData,
              registeredByUserId: userId,
              localId: localAsset.localId,
            } as any);
            await this.assetRepository.save(conflictAsset);
            console.warn(`⚠️  Asset ${localAsset.assetCode} conflict. Saved as conflict copy.`);
          } else {
            const asset = this.assetRepository.create({
              assetCode: localAsset.assetCode,
              assetTypeId,
              projectId: localAsset.projectId,
              name: localAsset.name,
              description: localAsset.description,
              location,
              altitudeM: localAsset.altitude,
              status: localAsset.status || 'active',
              condition: localAsset.condition || 'good',
              qrCodeData: localAsset.qrCodeData,
              registeredByUserId: userId,
              localId: localAsset.localId,
            } as any);
            await this.assetRepository.save(asset);
            assetsSynced++;
            console.log(`✅ Asset ${localAsset.assetCode} (${localAsset.localId}) synced.`);
          }
        } catch (err: any) {
          const msg = `Asset ${localAsset.assetCode} (${localAsset.localId}): ${err?.message || err}`;
          console.error(`❌ Failed to sync asset: ${msg}`, err);
          errors.push(msg);
          // Continue processing remaining assets
        }
      }
    }

    // ── 2. Process each inspection INDEPENDENTLY ─────────────────────────────
    if (dto.inspections && dto.inspections.length > 0) {
      for (const localInspection of dto.inspections) {
        try {
          // Idempotency: skip if already on server
          const existsById = await this.inspectionRepository.findOne({
            where: { localId: localInspection.localId },
          });
          if (existsById) {
            console.log(`Inspection ${localInspection.localId} already synced, skipping.`);
            inspectionsSynced++;
            continue;
          }

          const location = localInspection.latitude && localInspection.longitude
            ? { type: 'Point', coordinates: [localInspection.longitude, localInspection.latitude] }
            : null;

          // Resolve assetId: try by server UUID first, then by localId
          let resolvedAssetId: string | null = null;
          let resolvedFormId: string | null = null;

          if (localInspection.assetId) {
            const assetOnServer = await this.assetRepository.findOne({
              where: [
                { id: localInspection.assetId },
                { localId: localInspection.assetId },
              ],
            });
            if (assetOnServer) {
              resolvedAssetId = assetOnServer.id;
              // Resolve survey form for this asset type
              const surveyForm = await this.surveyFormRepository.findOne({
                where: { assetTypeId: assetOnServer.assetTypeId, isActive: true },
                order: { version: 'DESC' },
              });
              if (surveyForm) {
                resolvedFormId = surveyForm.id;
              }
            } else {
              console.warn(`⚠️  Inspection ${localInspection.localId}: assetId "${localInspection.assetId}" not found on server. Saving without asset link.`);
            }
          }

          // Save the inspection record
          const inspectionRecord = this.inspectionRepository.create({
            projectId: localInspection.projectId,
            assetId: resolvedAssetId,
            taskId: localInspection.taskId || null,
            formId: resolvedFormId,
            officerId: userId,
            recordType: localInspection.recordType || 'asset_inspection',
            title: localInspection.title,
            description: localInspection.description,
            overallCondition: localInspection.overallCondition,
            location,
            altitudeM: localInspection.altitude,
            gpsAccuracyM: localInspection.gpsAccuracy,
            locationMethod: localInspection.locationMethod || 'gps',
            inspectedAt: new Date(localInspection.inspectedAt),
            status: 'submitted',
            syncStatus: 'synced',
            syncedAt: new Date(),
            localId: localInspection.localId,
          } as any);

          const savedRecord = (await this.inspectionRepository.save(inspectionRecord as any)) as unknown as InspectionRecord;
          newlySyncedInspectionIds.push(savedRecord.id);
          console.log(`✅ Inspection ${localInspection.localId} saved as ${savedRecord.id}.`);

          // Save survey responses (skip any whose fieldKey doesn't resolve)
          if (localInspection.responses && localInspection.responses.length > 0 && resolvedFormId) {
            const responses: SurveyResponse[] = [];
            for (const resp of localInspection.responses) {
              try {
                // Look up the matching SurveyFormField by formId + fieldKey
                const formField = await this.dataSource
                  .getRepository(SurveyFormField)
                  .findOne({ where: { formId: resolvedFormId, fieldKey: resp.fieldKey } });

                if (formField) {
                  const newResp = new SurveyResponse();
                  (newResp as any).recordId = savedRecord.id;
                  (newResp as any).fieldId = formField.id;
                  (newResp as any).fieldKey = resp.fieldKey;
                  (newResp as any).responseText = resp.responseText || null;
                  (newResp as any).responseNumber = resp.responseNumber ?? null;
                  (newResp as any).responseBoolean = resp.responseBoolean !== undefined ? resp.responseBoolean : null;
                  responses.push(newResp);
                } else {
                  console.warn(`⚠️  No SurveyFormField found for fieldKey="${resp.fieldKey}", formId="${resolvedFormId}". Response skipped.`);
                }
              } catch (respErr: any) {
                console.error(`❌ Error building response for key ${resp.fieldKey}:`, respErr?.message);
              }
            }

            if (responses.length > 0) {
              await this.dataSource.getRepository(SurveyResponse).save(responses);
              console.log(`   Saved ${responses.length} survey responses.`);
            }
          }

          // Link any already-uploaded photos/voice notes to this inspection
          await this.photoRepository.update({ localId: localInspection.localId }, { recordId: savedRecord.id });
          await this.voiceNoteRepository.update({ localId: localInspection.localId }, { recordId: savedRecord.id });

          inspectionsSynced++;

          // Flag conflict assets for AI review
          if (resolvedAssetId) {
            const conflictAssetCheck = await this.assetRepository.findOne({
              where: { id: resolvedAssetId, status: 'conflict' },
            });
            if (conflictAssetCheck) {
              const aiFlag = this.aiFlagRepository.create({
                recordId: savedRecord.id,
                flagType: 'duplicate_record',
                severity: 'warning',
                description: `Asset code (${conflictAssetCheck.assetCode}) conflict detected. Server record preserved.`,
                details: { conflictAssetId: conflictAssetCheck.id },
              } as any);
              await this.aiFlagRepository.save(aiFlag);
            }
          }
        } catch (err: any) {
          const msg = `Inspection ${localInspection.localId}: ${err?.message || err}`;
          console.error(`❌ Failed to sync inspection: ${msg}`, err);
          errors.push(msg);
          // Continue processing remaining inspections
        }
      }
    }

    // ── 3. Enqueue newly synced inspections for AI validation ─────────────────
    for (const recordId of newlySyncedInspectionIds) {
      try {
        await this.validationQueue.add('validate-inspection', { recordId });
      } catch (err) {
        console.error(`Failed to enqueue validation job for synced record ${recordId}:`, err);
      }
    }

    console.log(`Sync push complete: ${assetsSynced} assets, ${inspectionsSynced} inspections, ${conflictsFound} conflicts, ${errors.length} errors.`);

    return {
      status: errors.length === 0 ? 'success' : 'partial',
      assetsSynced,
      inspectionsSynced,
      conflictsFound,
      errors,
    };
  }

  // Pull updates from server since lastSyncedAt
  async pull(lastSyncedAt?: string, user?: any): Promise<{
    projects: Project[];
    assets: any[];
    tasks: any[];
    assetTypes: AssetType[];
    surveyForms: SurveyForm[];
  }> {
    const filterDate = lastSyncedAt ? new Date(lastSyncedAt) : new Date(0);

    let projects: Project[] = [];
    let assignedProjectIds: string[] = [];

    // Filter projects for field officers (non-admin, non-supervisor, non-manager)
    const isSpecialRole = user?.roles?.some((r: string) => ['admin', 'supervisor', 'manager'].includes(r));
    
    if (user && !isSpecialRole) {
      const projectOfficerRepository = this.dataSource.getRepository(ProjectOfficer);
      const assignments = await projectOfficerRepository.find({
        where: { officerId: user.id, isActive: true },
      });
      assignedProjectIds = assignments.map((a) => a.projectId);

      if (assignedProjectIds.length > 0) {
        // Always return ALL assigned projects — don't filter by updatedAt.
        // When a new assignment is created, the project.updatedAt doesn't change,
        // so date-filtering would miss newly assigned projects entirely.
        projects = await this.projectRepository.find({
          where: { id: In(assignedProjectIds) },
        });
      } else {
        projects = [];
      }
    } else {
      // Admins / supervisors / managers get delta (only changed projects)
      projects = await this.projectRepository.find({
        where: { updatedAt: MoreThan(filterDate) },
      });
      assignedProjectIds = projects.map((p) => p.id);
    }

    // ── 2. Pull Assets for assigned projects ───────────────────────────────
    let rawAssets: Asset[] = [];
    if (isSpecialRole) {
      rawAssets = await this.assetRepository.find({
        relations: { assetType: true },
        take: 500,
      });
    } else if (assignedProjectIds.length > 0) {
      rawAssets = await this.assetRepository.find({
        where: { projectId: In(assignedProjectIds) },
        relations: { assetType: true },
      });
    }

    const assets = rawAssets.map((asset) => {
      let lat = 0.0;
      let lng = 0.0;

      if (asset.location) {
        if (Array.isArray(asset.location.coordinates)) {
          lng = Number(asset.location.coordinates[0]) || 0.0;
          lat = Number(asset.location.coordinates[1]) || 0.0;
        } else if (typeof asset.location === 'object') {
          lat = Number(asset.location.latitude || asset.location.lat) || 0.0;
          lng = Number(asset.location.longitude || asset.location.lng) || 0.0;
        }
      }

      return {
        id: asset.id,
        assetCode: asset.assetCode,
        assetTypeId: asset.assetTypeId,
        assetTypeCode: asset.assetType?.code || 'POLE',
        projectId: asset.projectId,
        name: asset.name || asset.assetCode,
        description: asset.description,
        latitude: lat,
        longitude: lng,
        altitude: asset.altitudeM ? Number(asset.altitudeM) : null,
        status: asset.status || 'active',
        condition: asset.condition || 'good',
        specifications: asset.specifications,
        qrCodeData: asset.qrCodeData || asset.assetCode,
        address: asset.address,
        village: asset.village,
        ward: asset.ward,
        district: asset.district,
        region: asset.region,
        registeredAt: asset.registeredAt,
      };
    });

    // ── 3. Pull Tasks for this officer or assigned projects ─────────────────
    const taskRepository = this.dataSource.getRepository(Task);
    let tasks: Task[] = [];
    if (isSpecialRole) {
      tasks = await taskRepository.find({
        relations: { asset: { assetType: true }, project: true },
        order: { createdAt: 'DESC' },
        take: 200,
      });
    } else if (user) {
      const taskQuery = taskRepository.createQueryBuilder('task')
        .leftJoinAndSelect('task.asset', 'asset')
        .leftJoinAndSelect('asset.assetType', 'assetType')
        .leftJoinAndSelect('task.project', 'project')
        .where('task.assignedToUserId = :userId', { userId: user.id });

      if (assignedProjectIds.length > 0) {
        taskQuery.orWhere('task.projectId IN (:...projectIds)', { projectIds: assignedProjectIds });
      }

      tasks = await taskQuery.orderBy('task.createdAt', 'DESC').getMany();
    }

    const assetTypes = await this.assetTypeRepository.find({
      where: { createdAt: MoreThan(filterDate) },
    });

    const surveyForms = await this.surveyFormRepository.find({
      where: { updatedAt: MoreThan(filterDate) },
      relations: { fields: true },
    });

    return {
      projects,
      assets,
      tasks,
      assetTypes,
      surveyForms,
    };
  }
}

