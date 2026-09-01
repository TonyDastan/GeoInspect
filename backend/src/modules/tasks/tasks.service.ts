import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task, Project, User, Asset } from '../../database/entities';
import { CreateTaskDto, UpdateTaskStatusDto } from './dto/create-task.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly tasksRepository: Repository<Task>,
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Asset)
    private readonly assetsRepository: Repository<Asset>,
  ) {}

  async create(dto: CreateTaskDto, assignedByUserId: string): Promise<Task> {
    const project = await this.projectsRepository.findOne({ where: { id: dto.projectId } });
    if (!project) {
      throw new NotFoundException(`Project with ID ${dto.projectId} not found`);
    }

    const assignedToUser = await this.usersRepository.findOne({ where: { id: dto.assignedToUserId } });
    if (!assignedToUser) {
      throw new NotFoundException(`Officer with ID ${dto.assignedToUserId} not found`);
    }

    if (dto.assetId) {
      const asset = await this.assetsRepository.findOne({ where: { id: dto.assetId } });
      if (!asset) {
        throw new NotFoundException(`Asset with ID ${dto.assetId} not found`);
      }
    }

    const task = this.tasksRepository.create({
      projectId: dto.projectId,
      assignedToUserId: dto.assignedToUserId,
      assignedByUserId,
      title: dto.title,
      description: dto.description,
      taskType: dto.taskType || 'inspection',
      assetId: dto.assetId,
      priority: dto.priority || 'normal',
      status: 'pending',
      dueDate: dto.dueDate,
      notes: dto.notes,
    });

    return this.tasksRepository.save(task);
  }

  async findAll(filter?: { projectId?: string; assignedToUserId?: string; status?: string }): Promise<Task[]> {
    const query = this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.project', 'project')
      .leftJoinAndSelect('task.assignedToUser', 'assignedToUser')
      .leftJoinAndSelect('task.assignedByUser', 'assignedByUser')
      .leftJoinAndSelect('task.asset', 'asset')
      .leftJoinAndSelect('asset.assetType', 'assetType')
      .orderBy('task.createdAt', 'DESC');

    if (filter?.projectId) {
      query.andWhere('task.projectId = :projectId', { projectId: filter.projectId });
    }

    if (filter?.assignedToUserId) {
      query.andWhere('task.assignedToUserId = :assignedToUserId', { assignedToUserId: filter.assignedToUserId });
    }

    if (filter?.status) {
      query.andWhere('task.status = :status', { status: filter.status });
    }

    return query.getMany();
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.tasksRepository.findOne({
      where: { id },
      relations: {
        project: true,
        assignedToUser: true,
        assignedByUser: true,
        asset: {
          assetType: true,
        },
      },
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    return task;
  }

  async updateStatus(id: string, dto: UpdateTaskStatusDto): Promise<Task> {
    const task = await this.findOne(id);
    task.status = dto.status;
    if (dto.notes !== undefined) {
      task.notes = dto.notes;
    }
    if (dto.status === 'completed') {
      task.completedAt = new Date();
    }
    return this.tasksRepository.save(task);
  }

  async remove(id: string): Promise<void> {
    const task = await this.findOne(id);
    await this.tasksRepository.remove(task);
  }
}
