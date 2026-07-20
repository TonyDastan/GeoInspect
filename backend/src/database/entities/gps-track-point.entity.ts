import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { GPSTrack } from './gps-track.entity';

@Entity('gps_track_points')
export class GPSTrackPoint {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'track_id', type: 'uuid' })
  trackId: string;

  @ManyToOne(() => GPSTrack, (track) => track.points, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'track_id' })
  track: GPSTrack;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
  })
  location: any; // Coordinate point

  @Column({ name: 'altitude_m', type: 'decimal', precision: 8, scale: 2, nullable: true })
  altitudeM: number;

  @Column({ name: 'accuracy_m', type: 'decimal', precision: 6, scale: 2, nullable: true })
  accuracyM: number;

  @Column({ name: 'speed_kmh', type: 'decimal', precision: 6, scale: 2, nullable: true })
  speedKmh: number;

  @Column({ name: 'captured_at', type: 'timestamptz' })
  capturedAt: Date;

  @Column({ type: 'integer' })
  sequence: number;
}
