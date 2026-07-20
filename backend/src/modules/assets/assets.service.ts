import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Asset, AssetType } from '../../database/entities';
import { CreateAssetDto } from './dto/create-asset.dto';

@Injectable()
export class AssetsService {
  constructor(
    @InjectRepository(Asset)
    private readonly assetsRepository: Repository<Asset>,
    @InjectRepository(AssetType)
    private readonly assetTypesRepository: Repository<AssetType>,
  ) {}

  async create(createAssetDto: CreateAssetDto, registeredByUserId: string): Promise<Asset> {
    // Check asset code uniqueness
    const existing = await this.assetsRepository.findOne({
      where: { assetCode: createAssetDto.assetCode },
    });

    if (existing) {
      throw new ConflictException(`Asset with code ${createAssetDto.assetCode} already registered`);
    }

    // Verify Asset Type exists
    const assetType = await this.assetTypesRepository.findOne({
      where: { id: createAssetDto.assetTypeId },
    });

    if (!assetType) {
      throw new NotFoundException(`Asset Type with ID ${createAssetDto.assetTypeId} not found`);
    }

    const { latitude, longitude, ...assetData } = createAssetDto;

    // Create GeoJSON geometry point
    const location = {
      type: 'Point',
      coordinates: [longitude, latitude], // GeoJSON standard: [longitude, latitude]
    };

    const asset = this.assetsRepository.create({
      ...assetData,
      location,
      registeredByUserId,
    });

    return this.assetsRepository.save(asset);
  }

  async findAll(projectId?: string): Promise<Asset[]> {
    const whereClause: any = {};
    if (projectId) {
      whereClause.projectId = projectId;
    }
    return this.assetsRepository.find({
      where: whereClause,
      relations: { assetType: true },
      order: { registeredAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Asset> {
    const asset = await this.assetsRepository.findOne({
      where: { id },
      relations: { assetType: true, project: true },
    });

    if (!asset) {
      throw new NotFoundException(`Asset with ID ${id} not found`);
    }

    return asset;
  }

  async findByCode(assetCode: string): Promise<Asset> {
    const asset = await this.assetsRepository.findOne({
      where: { assetCode },
      relations: { assetType: true, project: true },
    });

    if (!asset) {
      throw new NotFoundException(`Asset with tag code ${assetCode} not found`);
    }

    return asset;
  }

  async update(id: string, updateAssetDto: Partial<CreateAssetDto>): Promise<Asset> {
    const asset = await this.findOne(id);
    
    const { latitude, longitude, ...assetData } = updateAssetDto;

    if (latitude !== undefined && longitude !== undefined) {
      asset.location = {
        type: 'Point',
        coordinates: [longitude, latitude],
      };
    }

    Object.assign(asset, assetData);
    return this.assetsRepository.save(asset);
  }

  async remove(id: string): Promise<void> {
    const asset = await this.findOne(id);
    await this.assetsRepository.softRemove(asset);
  }

  // GIS Spatial Query: find assets within radius (meters) using PostGIS ST_DWithin
  async findNearby(latitude: number, longitude: number, radiusMeters: number): Promise<Asset[]> {
    // Construct WKT Point representation or bind parameters
    return this.assetsRepository
      .createQueryBuilder('asset')
      .leftJoinAndSelect('asset.assetType', 'assetType')
      .where(
        `ST_DWithin(
          asset.location,
          ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326),
          :radiusDegrees
        )`,
        {
          longitude,
          latitude,
          // PostGIS ST_DWithin uses degree units for SRID 4326.
          // Rough conversion: 1 meter = 0.000009 degrees
          radiusDegrees: radiusMeters * 0.000009,
        },
      )
      .getMany();
  }

  // Fetch asset types list
  async getAssetTypes(): Promise<AssetType[]> {
    return this.assetTypesRepository.find({ where: { isActive: true } });
  }
}
