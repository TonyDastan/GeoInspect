import { apiClient } from './client';
import type { Project } from './projects.api';

export interface SurveyResponse {
  id: string;
  recordId: string;
  fieldId: string;
  fieldKey: string;
  responseText?: string;
  responseNumber?: number;
  responseBoolean?: boolean;
  responseDate?: string;
  responseJson?: any;
  createdAt: string;
}

export interface Photo {
  id: string;
  recordId?: string;
  assetId?: string;
  storageKey: string;
  thumbnailKey?: string;
  originalFilename?: string;
  mimeType: string;
  fileSizeBytes?: number;
  location?: any;
  altitudeM?: number;
  capturedAt?: string;
  photoType: string;
  caption?: string;
  isBlurry: boolean;
  blurScore?: number;
  aiLabels?: any;
  aiConfidence?: number;
  uploadedAt: string;
}

export interface VoiceNote {
  id: string;
  recordId?: string;
  storageKey: string;
  originalFilename?: string;
  mimeType: string;
  fileSizeBytes?: number;
  durationSeconds?: number;
  transcription?: string;
  transcriptionLanguage?: string;
  transcriptionConfidence?: number;
  caption?: string;
  recordedAt: string;
}

export interface AIFlag {
  id: string;
  recordId: string;
  photoId?: string;
  flagType: string;
  severity: string;
  description: string;
  details?: any;
  isResolved: boolean;
  resolvedByUserId?: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  createdAt: string;
}

export interface InspectionRecord {
  id: string;
  assetId?: string;
  projectId: string;
  taskId?: string;
  officerId: string;
  formId?: string;
  recordType: string; // asset_inspection | progress_report | registration | re_inspection
  title?: string;
  description?: string;
  overallCondition?: string; // good | fair | poor | critical
  issuesFound?: any;
  location?: any; // PostGIS Point
  altitudeM?: number;
  gpsAccuracyM?: number;
  locationMethod: string;
  inspectedAt: string;
  deviceId?: string;
  status: string; // draft | submitted | under_review | approved | flagged | rejected
  supervisorNotes?: string;
  reviewedByUserId?: string;
  reviewedAt?: string;
  aiValidationStatus: string;
  aiValidatedAt?: string;
  aiFlags?: AIFlag[];
  createdAt: string;
  updatedAt: string;
  project?: Project;
  officer?: {
    id: string;
    fullName: string;
    employeeNumber: string;
    email: string;
  };
  asset?: {
    id: string;
    assetCode: string;
    name?: string;
    assetType?: {
      code: string;
      name: string;
    };
  };
  form?: {
    id: string;
    name: string;
    description?: string;
    fields?: Array<{
      id: string;
      fieldKey: string;
      fieldName: string;
      fieldType: string;
      isRequired: boolean;
      displayOrder: number;
    }>;
  };
  responses?: SurveyResponse[];
  photos?: Photo[];
  voiceNotes?: VoiceNote[];
}

export const inspectionsApi = {
  getInspections: async (filters?: { projectId?: string; status?: string; officerId?: string }) => {
    const response = await apiClient.get<InspectionRecord[]>('/inspections', { params: filters });
    return response.data;
  },

  getInspection: async (id: string) => {
    const response = await apiClient.get<InspectionRecord>(`/inspections/${id}`);
    return response.data;
  },

  reviewInspection: async (id: string, data: { status: string; supervisorNotes?: string }) => {
    const response = await apiClient.post<InspectionRecord>(`/inspections/${id}/review`, data);
    return response.data;
  },

  // Get media file blob with Bearer token header
  getMediaBlob: async (bucket: string, key: string): Promise<Blob> => {
    const response = await apiClient.get(`/media/file/${bucket}/${key}`, {
      responseType: 'blob',
    });
    return response.data;
  },

  resolveFlag: async (flagId: string, notes: string) => {
    const response = await apiClient.post(`/validation/flags/${flagId}/resolve`, { notes });
    return response.data;
  },
};
