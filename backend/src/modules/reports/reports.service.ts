import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project, Asset, InspectionRecord, AIFlag, User } from '../../database/entities';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(Asset)
    private readonly assetRepository: Repository<Asset>,
    @InjectRepository(InspectionRecord)
    private readonly inspectionRepository: Repository<InspectionRecord>,
    @InjectRepository(AIFlag)
    private readonly aiFlagRepository: Repository<AIFlag>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  // 1. Get stats overview for dashboard KPIs and charts
  async getSummary(projectId?: string): Promise<any> {
    const assetQuery = this.assetRepository.createQueryBuilder('asset');
    const inspectionQuery = this.inspectionRepository.createQueryBuilder('inspection');
    const aiFlagQuery = this.aiFlagRepository.createQueryBuilder('flag')
      .leftJoin('flag.record', 'record')
      .where('flag.isResolved = :isResolved', { isResolved: false });

    if (projectId) {
      assetQuery.andWhere('asset.projectId = :projectId', { projectId });
      inspectionQuery.andWhere('inspection.projectId = :projectId', { projectId });
      aiFlagQuery.andWhere('record.projectId = :projectId', { projectId });
    }

    const totalAssets = await assetQuery.getCount();
    const completedInspections = await inspectionQuery
      .andWhere('inspection.status != :status', { status: 'draft' })
      .getCount();
    const activeAiFlags = await aiFlagQuery.getCount();

    // Online officers count (logged in during past 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const activeOfficersCount = await this.userRepository.createQueryBuilder('user')
      .leftJoinAndSelect('user.userRoles', 'userRole')
      .leftJoinAndSelect('userRole.role', 'role')
      .where('user.lastLoginAt >= :oneDayAgo', { oneDayAgo })
      .andWhere('role.name = :roleCode', { roleCode: 'field_officer' })
      .getCount();

    // Condition breakdown
    const rawConditions = await assetQuery
      .select('asset.condition', 'condition')
      .addSelect('COUNT(asset.id)', 'count')
      .groupBy('asset.condition')
      .getRawMany();

    const conditionBreakdown = {
      good: 0,
      fair: 0,
      poor: 0,
      critical: 0,
    };

    rawConditions.forEach((item) => {
      if (item.condition && conditionBreakdown.hasOwnProperty(item.condition)) {
        conditionBreakdown[item.condition] = parseInt(item.count, 10);
      }
    });

    // AI validation breakdown
    const rawAiValidation = await inspectionQuery
      .select('inspection.aiValidationStatus', 'status')
      .addSelect('COUNT(inspection.id)', 'count')
      .groupBy('inspection.aiValidationStatus')
      .getRawMany();

    const aiValidationBreakdown = {
      pending: 0,
      validated: 0,
      flagged: 0,
      skipped: 0,
    };

    rawAiValidation.forEach((item) => {
      if (item.status && aiValidationBreakdown.hasOwnProperty(item.status)) {
        aiValidationBreakdown[item.status] = parseInt(item.count, 10);
      }
    });

    // Active officers list with sync and inspection counts
    const activeOfficers = await this.userRepository.createQueryBuilder('user')
      .leftJoin('user.userRoles', 'userRole')
      .leftJoin('userRole.role', 'role')
      .where('role.name = :roleCode', { roleCode: 'field_officer' })
      .select([
        'user.id as id',
        'user.fullName as fullName',
        'user.email as email',
        'user.lastLoginAt as lastLoginAt',
        'user.lastSyncAt as lastSyncAt'
      ])
      .getRawMany();

    const officersList = await Promise.all(activeOfficers.map(async (officer) => {
      const inspectionsCount = await this.inspectionRepository.count({
        where: { officerId: officer.id },
      });
      const assetsCount = await this.assetRepository.count({
        where: { registeredByUserId: officer.id },
      });
      return {
        ...officer,
        inspectionsCount,
        assetsCount,
      };
    }));

    return {
      totalAssets,
      completedInspections,
      activeAiFlags,
      activeOfficersCount,
      conditionBreakdown,
      aiValidationBreakdown,
      officers: officersList,
    };
  }

  // 2. Export assets map layer as GeoJSON FeatureCollection
  async getGeoJson(projectId?: string): Promise<any> {
    const query = this.assetRepository.createQueryBuilder('asset')
      .leftJoinAndSelect('asset.assetType', 'assetType');

    if (projectId) {
      query.where('asset.projectId = :projectId', { projectId });
    }

    const assets = await query.getMany();

    const features = assets.map((asset) => {
      const isPoint = asset.location && asset.location.type === 'Point';
      return {
        type: 'Feature',
        geometry: isPoint ? asset.location : null,
        properties: {
          id: asset.id,
          assetCode: asset.assetCode,
          name: asset.name,
          description: asset.description,
          type: asset.assetType?.code || 'UNKNOWN',
          typeName: asset.assetType?.name || 'Unknown',
          color: asset.assetType?.colorHex || '#94a3b8',
          condition: asset.condition,
          status: asset.status,
          altitudeM: asset.altitudeM,
          registeredAt: asset.registeredAt,
        },
      };
    }).filter(f => f.geometry !== null);

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  // 3. Generate detailed CSV report of assets
  async getCsv(projectId?: string): Promise<string> {
    const query = this.assetRepository.createQueryBuilder('asset')
      .leftJoinAndSelect('asset.assetType', 'assetType')
      .leftJoinAndSelect('asset.project', 'project')
      .leftJoinAndSelect('asset.registeredByUser', 'user');

    if (projectId) {
      query.where('asset.projectId = :projectId', { projectId });
    }

    const assets = await query.getMany();

    const headers = [
      'Asset ID',
      'Asset Code',
      'Asset Type',
      'Project Code',
      'Project Name',
      'Name',
      'Latitude',
      'Longitude',
      'Altitude (m)',
      'Status',
      'Condition',
      'Registered By',
      'Registered At'
    ];

    const rows = assets.map((asset) => {
      const lat = asset.location && asset.location.coordinates ? asset.location.coordinates[1] : '';
      const lng = asset.location && asset.location.coordinates ? asset.location.coordinates[0] : '';
      
      const fields = [
        asset.id,
        asset.assetCode,
        asset.assetType?.name || 'N/A',
        asset.project?.projectCode || 'N/A',
        asset.project?.name || 'N/A',
        asset.name || '',
        lat.toString(),
        lng.toString(),
        asset.altitudeM ? asset.altitudeM.toString() : '',
        asset.status,
        asset.condition || 'good',
        asset.registeredByUser?.fullName || 'N/A',
        asset.registeredAt.toISOString()
      ];

      // Escape fields containing double quotes or commas
      return fields.map((field) => {
        const text = field.replace(/"/g, '""');
        return text.includes(',') || text.includes('"') || text.includes('\n') ? `"${text}"` : text;
      }).join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }
}
