import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { GPSTrack, GPSTrackPoint } from '../../database/entities';

@Injectable()
export class TracksService {
  constructor(
    @InjectRepository(GPSTrack)
    private readonly trackRepository: Repository<GPSTrack>,
    @InjectRepository(GPSTrackPoint)
    private readonly trackPointRepository: Repository<GPSTrackPoint>,
    private readonly dataSource: DataSource,
  ) {}

  // Upload and store an officer's GPS walk track logs
  async uploadTrack(
    officerId: string,
    data: {
      projectId?: string;
      taskId?: string;
      startedAt: string;
      endedAt?: string;
      points: Array<{
        latitude: number;
        longitude: number;
        altitude?: number;
        accuracy?: number;
        speed?: number;
        capturedAt: string;
      }>;
    },
  ): Promise<GPSTrack> {
    if (!data.points || data.points.length === 0) {
      throw new BadRequestException('Kumbukumbu ya njia lazima iwe na angalau nukta moja ya GPS (points).');
    }

    return this.dataSource.transaction(async (entityManager) => {
      // 1. Build LineString geometry if multiple points are present
      let trackLine: any = null;
      let totalDistanceKm = 0;

      if (data.points.length >= 2) {
        const coords = data.points.map((p) => [p.longitude, p.latitude]);
        trackLine = {
          type: 'LineString',
          coordinates: coords,
        };

        // Query PostGIS length of LineString in kilometers
        try {
          const result = await entityManager.query(
            `SELECT ST_Length(ST_SetSRID(ST_GeomFromGeoJSON($1), 4326)::geography) / 1000.0 as length`,
            [JSON.stringify(trackLine)]
          );
          totalDistanceKm = result[0]?.length ? parseFloat(result[0].length) : 0;
        } catch (err) {
          console.error('[TracksService] Failed to calculate track distance using PostGIS:', err);
        }
      }

      // 2. Save GPSTrack metadata
      const track = entityManager.create(GPSTrack, {
        officerId,
        projectId: data.projectId || null,
        taskId: data.taskId || null,
        trackDate: new Date(data.startedAt).toISOString().split('T')[0],
        startedAt: new Date(data.startedAt),
        endedAt: data.endedAt ? new Date(data.endedAt) : new Date(),
        trackLine,
        totalDistanceKm,
        pointCount: data.points.length,
      } as any);

      const savedTrack = await entityManager.save(GPSTrack, track);

      // 3. Bulk save GPSTrackPoints
      const pointEntities = data.points.map((p, index) => {
        const location = {
          type: 'Point',
          coordinates: [p.longitude, p.latitude],
        };
        return entityManager.create(GPSTrackPoint, {
          trackId: savedTrack.id,
          location,
          altitudeM: p.altitude || null,
          accuracyM: p.accuracy || null,
          speedKmh: p.speed || null,
          capturedAt: new Date(p.capturedAt),
          sequence: index + 1,
        } as any);
      });

      savedTrack.points = await entityManager.save(GPSTrackPoint, pointEntities);
      return savedTrack;
    });
  }

  // Get active tracks for dashboard mapping
  async getTracksForProject(projectId: string): Promise<GPSTrack[]> {
    return this.trackRepository.find({
      where: { projectId },
      relations: { officer: true },
      order: { startedAt: 'DESC' },
    });
  }
}
