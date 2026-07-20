import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { SurveyForm, SurveyFormField, AssetType } from '../../database/entities';
import { CreateSurveyFormDto } from './dto/create-survey-form.dto';

@Injectable()
export class SurveysService {
  constructor(
    @InjectRepository(SurveyForm)
    private readonly surveyFormRepository: Repository<SurveyForm>,
    @InjectRepository(SurveyFormField)
    private readonly surveyFormFieldRepository: Repository<SurveyFormField>,
    @InjectRepository(AssetType)
    private readonly assetTypesRepository: Repository<AssetType>,
    private readonly dataSource: DataSource,
  ) {}

  async create(createSurveyFormDto: CreateSurveyFormDto, createdByUserId: string): Promise<SurveyForm> {
    const { fields, assetTypeId, isDefault, ...formData } = createSurveyFormDto;

    // Verify asset type exists if provided
    if (assetTypeId) {
      const assetType = await this.assetTypesRepository.findOne({ where: { id: assetTypeId } });
      if (!assetType) {
        throw new NotFoundException(`Asset Type with ID ${assetTypeId} not found`);
      }
    }

    return this.dataSource.transaction(async (entityManager) => {
      // If marked as default for an asset type, unset any existing default forms for that asset type
      if (isDefault && assetTypeId) {
        await entityManager.update(
          SurveyForm,
          { assetTypeId, isDefault: true },
          { isDefault: false },
        );
      }

      // Create Survey Form
      const form = entityManager.create(SurveyForm, {
        ...formData,
        assetTypeId,
        isDefault: !!isDefault,
        createdByUserId,
      });
      const savedForm = await entityManager.save(SurveyForm, form);

      // Create Form Fields if provided
      if (fields && fields.length > 0) {
        const fieldEntities = fields.map((f, index) =>
          entityManager.create(SurveyFormField, {
            ...f,
            formId: savedForm.id,
            displayOrder: f.displayOrder !== undefined ? f.displayOrder : index,
          }),
        );
        savedForm.fields = await entityManager.save(SurveyFormField, fieldEntities);
      } else {
        savedForm.fields = [];
      }

      return savedForm;
    });
  }

  async findAll(assetTypeId?: string, isActive?: boolean): Promise<SurveyForm[]> {
    const whereClause: any = {};
    
    if (assetTypeId) {
      whereClause.assetTypeId = assetTypeId;
    }
    if (isActive !== undefined) {
      whereClause.isActive = isActive;
    }

    return this.surveyFormRepository.find({
      where: whereClause,
      relations: { assetType: true },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<SurveyForm> {
    const form = await this.surveyFormRepository.findOne({
      where: { id },
      relations: { fields: true, assetType: true },
      order: {
        fields: {
          displayOrder: 'ASC',
        },
      },
    });

    if (!form) {
      throw new NotFoundException(`Survey Form with ID ${id} not found`);
    }

    return form;
  }

  async findDefaultByAssetType(assetTypeId: string): Promise<SurveyForm> {
    const form = await this.surveyFormRepository.findOne({
      where: { assetTypeId, isDefault: true, isActive: true },
      relations: { fields: true },
      order: {
        fields: {
          displayOrder: 'ASC',
        },
      },
    });

    if (!form) {
      throw new NotFoundException(`No default survey form found for Asset Type ${assetTypeId}`);
    }

    return form;
  }

  async update(id: string, updateSurveyFormDto: Partial<CreateSurveyFormDto>): Promise<SurveyForm> {
    const form = await this.findOne(id);
    const { fields, assetTypeId, isDefault, ...formData } = updateSurveyFormDto;

    if (assetTypeId !== undefined) {
      if (assetTypeId) {
        const assetType = await this.assetTypesRepository.findOne({ where: { id: assetTypeId } });
        if (!assetType) {
          throw new NotFoundException(`Asset Type with ID ${assetTypeId} not found`);
        }
        form.assetTypeId = assetTypeId;
      } else {
        form.assetTypeId = null;
      }
    }

    return this.dataSource.transaction(async (entityManager) => {
      // If changing default status to true, unset existing defaults for this asset type
      const targetAssetTypeId = assetTypeId !== undefined ? assetTypeId : form.assetTypeId;
      if (isDefault && targetAssetTypeId) {
        await entityManager.update(
          SurveyForm,
          { assetTypeId: targetAssetTypeId, isDefault: true },
          { isDefault: false },
        );
      }

      // Update basic form properties
      Object.assign(form, formData);
      if (isDefault !== undefined) {
        form.isDefault = isDefault;
      }
      
      const savedForm = await entityManager.save(SurveyForm, form);

      // Recreate fields if they are provided in the update payload
      if (fields !== undefined) {
        // Clear existing fields first
        await entityManager.delete(SurveyFormField, { formId: id });

        if (fields && fields.length > 0) {
          const fieldEntities = fields.map((f, index) =>
            entityManager.create(SurveyFormField, {
              ...f,
              formId: savedForm.id,
              displayOrder: f.displayOrder !== undefined ? f.displayOrder : index,
            }),
          );
          savedForm.fields = await entityManager.save(SurveyFormField, fieldEntities);
        } else {
          savedForm.fields = [];
        }
      }

      return savedForm;
    });
  }

  async deactivate(id: string): Promise<void> {
    const form = await this.findOne(id);
    form.isActive = false;
    await this.surveyFormRepository.save(form);
  }
}
