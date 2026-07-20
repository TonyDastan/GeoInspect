import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  MapPin, 
  User, 
  Calendar, 
  Cpu, 
  FileText, 
  Image as ImageIcon, 
  Volume2, 
  ArrowLeft,
  Check,
  AlertTriangle,
  XCircle
} from 'lucide-react';
import { inspectionsApi } from '../../api/inspections.api';
import type { InspectionRecord } from '../../api/inspections.api';
import GisMap from '../../components/map/GisMap';
import MediaImage from '../../components/media/MediaImage';
import MediaAudio from '../../components/media/MediaAudio';

export default function InspectionDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [inspection, setInspection] = useState<InspectionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Supervisor Review form state
  const [reviewStatus, setReviewStatus] = useState('approved');
  const [supervisorNotes, setSupervisorNotes] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  // AI Flag resolution state
  const [resolvingFlagId, setResolvingFlagId] = useState<string | null>(null);
  const [resolutionNotesText, setResolutionNotesText] = useState('');
  const [submittingResolution, setSubmittingResolution] = useState(false);

  const handleResolveFlag = async (flagId: string) => {
    if (!resolutionNotesText.trim()) {
      alert('Please enter resolution notes.');
      return;
    }
    try {
      setSubmittingResolution(true);
      await inspectionsApi.resolveFlag(flagId, resolutionNotesText.trim());
      setResolvingFlagId(null);
      setResolutionNotesText('');
      loadInspectionDetails();
    } catch (err) {
      alert('Failed to resolve this AI flag.');
      console.error(err);
    } finally {
      setSubmittingResolution(false);
    }
  };

  const loadInspectionDetails = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await inspectionsApi.getInspection(id);
      setInspection(data);
      if (data.status) {
        setReviewStatus(data.status === 'submitted' || data.status === 'under_review' ? 'approved' : data.status);
      }
      if (data.supervisorNotes) {
        setSupervisorNotes(data.supervisorNotes);
      }
    } catch (err) {
      setError('Failed to load inspection details.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInspectionDetails();
  }, [id]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      setSubmittingReview(true);
      await inspectionsApi.reviewInspection(id, {
        status: reviewStatus,
        supervisorNotes: supervisorNotes.trim() || undefined,
      });
      setReviewSuccess(true);
      setTimeout(() => {
        setReviewSuccess(false);
        loadInspectionDetails();
      }, 2000);
    } catch (err) {
      alert('Failed to save review decisions.');
      console.error(err);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4" />
        Loading inspection details...
      </div>
    );
  }

  if (error || !inspection) {
    return (
      <div className="space-y-4">
        <button 
          onClick={() => navigate('/inspections')}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to List
        </button>
        <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl text-rose-700 text-sm">
          {error || 'Inspection report not found.'}
        </div>
      </div>
    );
  }

  // Get centroid coordinates for MapLibre map [longitude, latitude]
  const mapCenter: [number, number] = inspection.location?.coordinates
    ? [inspection.location.coordinates[0], inspection.location.coordinates[1]]
    : [35.75, -6.18]; // Dodoma fallback

  const boundaryGeoJson = inspection.project?.boundary || null;

  // Render virtual markers on GIS map for current inspection point
  const mapAssets = inspection.location?.coordinates ? [{
    id: inspection.id,
    assetCode: inspection.asset?.assetCode || 'INSPECTION',
    location: inspection.location,
    status: 'active',
    assetType: {
      code: 'INSPECTION_POINT',
      colorHex: '#dc2626', // Red color indicator
    }
  } as any] : [];

  // AI Checks Status variables
  const aiFlags = inspection.aiFlags || [];

  // GPS checks status
  const gpsFlags = aiFlags.filter(f => f.flagType === 'invalid_gps' || f.flagType === 'outside_project_area');
  const activeGpsFlags = gpsFlags.filter(f => !f.isResolved);
  let gpsStatus = 'Passed';
  let gpsColor = 'text-emerald-600 bg-emerald-50';
  if (activeGpsFlags.length > 0) {
    gpsStatus = 'Failed';
    gpsColor = 'text-rose-600 bg-rose-50';
  } else if (gpsFlags.length > 0) {
    gpsStatus = 'Resolved';
    gpsColor = 'text-amber-600 bg-amber-50';
  }

  // Image integrity status
  const imageFlags = aiFlags.filter(f => f.flagType === 'blurry_photo' || f.flagType === 'missing_photo' || f.flagType === 'wrong_asset_type');
  const activeImageFlags = imageFlags.filter(f => !f.isResolved);
  let imageStatus = 'Passed';
  let imageColor = 'text-emerald-600 bg-emerald-50';
  if (activeImageFlags.length > 0) {
    imageStatus = 'Flagged';
    imageColor = 'text-rose-600 bg-rose-50';
  } else if (imageFlags.length > 0) {
    imageStatus = 'Resolved';
    imageColor = 'text-amber-600 bg-amber-50';
  }

  // Duplicate check status
  const duplicateFlags = aiFlags.filter(f => f.flagType === 'duplicate_record');
  const activeDuplicateFlags = duplicateFlags.filter(f => !f.isResolved);
  let duplicateStatus = 'Unique';
  let duplicateColor = 'text-emerald-600 bg-emerald-50';
  if (activeDuplicateFlags.length > 0) {
    duplicateStatus = 'Duplicate';
    duplicateColor = 'text-rose-600 bg-rose-50';
  } else if (duplicateFlags.length > 0) {
    duplicateStatus = 'Resolved';
    duplicateColor = 'text-amber-600 bg-amber-50';
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top action bar */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <button 
          onClick={() => navigate('/inspections')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to List
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-mono">ID: {inspection.id.substring(0, 8)}...</span>
        </div>
      </div>

      {/* Grid Layout: Map & Main info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Summary and Form Responses */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Header Card */}
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 uppercase">
                  {inspection.recordType.replace('_', ' ')}
                </span>
                <h2 className="text-xl font-bold text-slate-900 mt-2">
                  {inspection.title || `Asset Survey ${inspection.asset?.assetCode || ''}`}
                </h2>
                <p className="text-slate-500 text-xs mt-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Inspection Date:{' '}
                  {new Date(inspection.inspectedAt).toLocaleString('en-US')}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 font-medium block">Status</span>
                <span className="mt-1 inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 uppercase">
                  {inspection.status}
                </span>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <span className="text-xs text-slate-400 block font-medium">Project</span>
                <span className="font-semibold text-slate-900 text-sm">{inspection.project?.name}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block font-medium">Field Officer</span>
                <span className="font-semibold text-slate-900 text-sm flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  {inspection.officer?.fullName}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block font-medium">Overall Condition</span>
                <span className="font-semibold text-slate-900 text-sm">
                  {inspection.overallCondition?.toUpperCase() || '-'}
                </span>
              </div>
            </div>
            
            {inspection.description && (
              <div className="border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-400 block font-medium mb-1">Officer Comments</span>
                <p className="text-slate-700 text-sm bg-slate-50 rounded-xl p-3 border border-slate-100">
                  {inspection.description}
                </p>
              </div>
            )}
          </div>

          {/* Dynamic Checklist Responses Card */}
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileText className="w-5 h-5 text-blue-600" />
              Field Survey Responses (Dynamic Form Fields)
            </h3>

            {inspection.responses && inspection.responses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inspection.responses.map((resp) => (
                  <div key={resp.id} className="border border-slate-100 rounded-xl p-3 bg-slate-50/50">
                    <span className="text-slate-400 text-xs font-semibold block uppercase tracking-wider mb-1">
                      {resp.fieldKey.replace('_', ' ')}
                    </span>
                    <span className="text-slate-800 text-sm font-semibold">
                      {resp.responseText !== null && resp.responseText !== undefined ? resp.responseText :
                       resp.responseNumber !== null && resp.responseNumber !== undefined ? resp.responseNumber.toString() :
                       resp.responseBoolean !== null && resp.responseBoolean !== undefined ? (resp.responseBoolean ? 'Yes' : 'No') :
                       resp.responseDate !== null && resp.responseDate !== undefined ? resp.responseDate :
                       '-'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 text-center text-slate-400 text-sm">
                No form responses recorded for this inspection.
              </div>
            )}
          </div>

          {/* Media Section: Photos and Audios */}
          <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <ImageIcon className="w-5 h-5 text-blue-600" />
                Geotagged Survey Photos
              </h3>
              {inspection.photos && inspection.photos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  {inspection.photos.map((photo) => (
                    <div key={photo.id} className="group border border-slate-100 rounded-2xl overflow-hidden shadow-sm relative bg-slate-50">
                      <MediaImage 
                        bucket="photos" 
                        storageKey={photo.storageKey} 
                        className="w-full h-48 object-cover group-hover:scale-[1.02] transition-transform duration-200" 
                      />
                      <div className="p-3 bg-white border-t border-slate-50">
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                          <span className="capitalize font-semibold text-slate-700">{photo.photoType.replace('_', ' ')}</span>
                          <span>{(photo.fileSizeBytes ? photo.fileSizeBytes / 1024 : 0).toFixed(0)} KB</span>
                        </div>
                        {photo.caption && (
                          <p className="text-xs text-slate-600 italic font-medium">"{photo.caption}"</p>
                        )}
                        {/* AI Blur result overlay if present */}
                        <div className="flex flex-wrap gap-1 mt-2">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${photo.isBlurry ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                            {photo.isBlurry ? 'Blurry' : 'Sharp'}
                          </span>
                          {photo.aiConfidence && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-blue-50 text-blue-600 border border-blue-100">
                              AI: {(photo.aiConfidence * 100).toFixed(0)}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-slate-400 text-sm mt-2">
                  No photos submitted for this inspection.
                </div>
              )}
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Volume2 className="w-5 h-5 text-blue-600" />
                Voice Notes
              </h3>
              {inspection.voiceNotes && inspection.voiceNotes.length > 0 ? (
                <div className="space-y-4 mt-4">
                  {inspection.voiceNotes.map((vn) => (
                    <div key={vn.id} className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center border border-slate-100 rounded-2xl p-4 bg-slate-50/50">
                      <MediaAudio bucket="voiceNotes" storageKey={vn.storageKey} />
                      <div className="space-y-2">
                        <span className="text-xs text-slate-400 block font-semibold uppercase tracking-wider">
                          AI Voice Transcription
                        </span>
                        {vn.transcription ? (
                          <p className="text-sm text-slate-700 font-medium italic bg-white border border-slate-100 rounded-xl p-3">
                            "{vn.transcription}"
                          </p>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Transcription pending...</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-slate-400 text-sm mt-2">
                  No voice notes submitted.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Map & Review Form */}
        <div className="space-y-6">
          
          {/* GIS Location map */}
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
              <MapPin className="w-4 h-4 text-rose-500" />
              Geospatial Location (GPS)
            </h3>
            {inspection.location?.coordinates ? (
              <>
                <GisMap 
                  center={mapCenter} 
                  zoom={14} 
                  boundaryGeoJson={boundaryGeoJson} 
                  assets={mapAssets} 
                  height="220px" 
                />
                <div className="text-xs text-slate-500 space-y-1 mt-2">
                  <div className="flex justify-between">
                    <span>Latitude:</span>
                    <span className="font-semibold text-slate-800">{mapCenter[1].toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Longitude:</span>
                    <span className="font-semibold text-slate-800">{mapCenter[0].toFixed(6)}</span>
                  </div>
                  {inspection.altitudeM && (
                    <div className="flex justify-between">
                      <span>Altitude:</span>
                      <span className="font-semibold text-slate-800">{inspection.altitudeM} m</span>
                    </div>
                  )}
                  {inspection.gpsAccuracyM && (
                    <div className="flex justify-between">
                      <span>Accuracy:</span>
                      <span className="font-semibold text-slate-800">± {inspection.gpsAccuracyM} m</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-6 text-center text-slate-400 text-xs">
                No GPS coordinates submitted.
              </div>
            )}
          </div>

          {/* AI Plausibility check details */}
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
              <Cpu className="w-4 h-4 text-indigo-500" />
              AI Plausibility Checks
            </h3>
            <div className="text-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span>GPS Plausibility:</span>
                <span className={`font-bold px-2 py-0.5 rounded ${gpsColor}`}>{gpsStatus}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span>Image Integrity Check:</span>
                <span className={`font-bold px-2 py-0.5 rounded ${imageColor}`}>{imageStatus}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-50 pb-2">
                <span>Duplication Check:</span>
                <span className={`font-bold px-2 py-0.5 rounded ${duplicateColor}`}>{duplicateStatus}</span>
              </div>
            </div>

            {/* AI Flags List */}
            {aiFlags.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-3">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">AI Flags ({aiFlags.length})</h4>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {aiFlags.map((flag) => (
                    <div key={flag.id} className={`p-2.5 rounded-xl border text-xs space-y-1.5 ${flag.isResolved ? 'bg-slate-50 border-slate-100' : 'bg-amber-50/40 border-amber-100'}`}>
                      <div className="flex justify-between items-start">
                        <span className={`font-bold uppercase text-[10px] ${flag.isResolved ? 'text-slate-400' : 'text-amber-700'}`}>
                          {flag.flagType.replace(/_/g, ' ')}
                        </span>
                        <span className={`text-[9px] px-1 rounded font-bold uppercase ${
                          flag.isResolved ? 'bg-slate-200 text-slate-500' : 
                          flag.severity === 'error' || flag.severity === 'critical' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {flag.isResolved ? 'Resolved' : flag.severity}
                        </span>
                      </div>
                      <p className={`text-[11px] ${flag.isResolved ? 'text-slate-500 line-through' : 'text-slate-700 font-medium'}`}>
                        {flag.description}
                      </p>
                      
                      {flag.isResolved ? (
                        <div className="text-[10px] text-slate-400 bg-white border border-slate-100 p-1.5 rounded-md mt-1 italic">
                          Resolution Notes: "{flag.resolutionNotes}"
                        </div>
                      ) : (
                        <div>
                          {resolvingFlagId === flag.id ? (
                            <div className="space-y-2 mt-1.5 p-1 bg-white rounded-lg border border-slate-100">
                              <textarea
                                className="w-full text-xs p-1.5 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800"
                                placeholder="Enter resolution details (e.g. verified photo)..."
                                rows={2}
                                value={resolutionNotesText}
                                onChange={(e) => setResolutionNotesText(e.target.value)}
                              />
                              <div className="flex justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setResolvingFlagId(null)}
                                  className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-[10px] font-bold rounded"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={submittingResolution}
                                  onClick={() => handleResolveFlag(flag.id)}
                                  className="px-2 py-1 bg-slate-900 text-white hover:bg-slate-800 text-[10px] font-bold rounded"
                                >
                                  {submittingResolution ? 'Saving...' : 'Save'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setResolvingFlagId(flag.id);
                                setResolutionNotesText('');
                              }}
                              className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer"
                            >
                              Click to Resolve
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Supervisor Action Form */}
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-950 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-100 pb-2">
              Supervisor Review Decision
            </h3>
            
            {reviewSuccess ? (
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-emerald-700 text-sm flex items-center gap-2">
                <Check className="w-5 h-5 text-emerald-600" />
                Your decision has been saved successfully!
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                {/* Decision radio selector */}
                <div className="space-y-2">
                  <label className="text-xs text-slate-500 font-semibold block uppercase">Select Review Action</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewStatus('approved')}
                      className={`py-2 px-3 border rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${reviewStatus === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-500 shadow-sm' : 'border-slate-200 text-slate-500 bg-white'}`}
                    >
                      <Check className="w-4 h-4" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewStatus('flagged')}
                      className={`py-2 px-3 border rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${reviewStatus === 'flagged' ? 'bg-amber-50 text-amber-700 border-amber-500 shadow-sm' : 'border-slate-200 text-slate-500 bg-white'}`}
                    >
                      <AlertTriangle className="w-4 h-4" />
                      Flag
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewStatus('rejected')}
                      className={`py-2 px-3 border rounded-xl text-xs font-bold transition-all flex flex-col items-center gap-1 ${reviewStatus === 'rejected' ? 'bg-rose-50 text-rose-700 border-rose-500 shadow-sm' : 'border-slate-200 text-slate-500 bg-white'}`}
                    >
                      <XCircle className="w-4 h-4" />
                      Reject
                    </button>
                  </div>
                </div>

                {/* Supervisor feedback text */}
                <div className="space-y-1">
                  <label className="text-xs text-slate-500 font-semibold block uppercase">Feedback / Review Notes</label>
                  <textarea
                    rows={3}
                    placeholder="Enter supervisor comments or revision notes if flagged or rejected..."
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    value={supervisorNotes}
                    onChange={(e) => setSupervisorNotes(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-bold text-xs uppercase tracking-wider py-2.5 rounded-xl transition-colors shadow-md shadow-slate-950/10"
                >
                  {submittingReview ? 'Saving...' : 'SAVE DECISION'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
