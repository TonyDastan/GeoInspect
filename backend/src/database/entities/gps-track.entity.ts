import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, OneToMany } from 'typeorm';
import { User } from './user.entity';
import { Project } from './project.entity';
import { Task } from './task.entity';
import { GPSTrackPoint } from './gps-track-point.entity';

@Entity('gps_tracks')
export class GPSTrack {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'officer_id', type: 'uuid' })
  officerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'officer_id' })
  officer: User;

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  projectId: string;

  @ManyToOne(() => Project)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @Column({ name: 'task_id', type: 'uuid', nullable: true })
  taskId: string;

  @ManyToOne(() => Task)
  @JoinColumn({ name: 'task_id' })
  task: Task;

  @Column({ name: 'track_date', type: 'date' })
  trackDate: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'LineString',
    srid: 4326,
    nullable: true,
  })
  trackLine: any; // LineString geometry

  @Column({ name: 'total_distance_km', type: 'decimal', precision: 10, scale: 3, nullable: true })
  totalDistanceKm: number;

  @Column({ name: 'point_count', type: 'integer', nullable: true })
  pointCount: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => GPSTrackPoint, (point) => point.track, { cascade: true })
  points: GPSTrackPoint[];
}
