import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:uuid/uuid.dart';
import 'package:audioplayers/audioplayers.dart';
import 'package:drift/drift.dart' hide Column;
import 'package:geolocator/geolocator.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/database/database_provider.dart';
import '../../data/models/survey_form_field_model.dart';
import '../widgets/audio_recorder_widget.dart';
import 'camera_capture_page.dart';
import 'ar_survey_page.dart';
import '../../../../core/utils/map_tile_manager.dart';
import '../../../../core/utils/local_with_fallback_tile_provider.dart';
import '../../../../core/utils/live_location_puck.dart';

class InspectionWizardPage extends ConsumerStatefulWidget {
  final Project project;
  final LocalAsset? asset;

  const InspectionWizardPage({
    super.key,
    required this.project,
    this.asset,
  });

  @override
  ConsumerState<InspectionWizardPage> createState() => _InspectionWizardPageState();
}

class _InspectionWizardPageState extends ConsumerState<InspectionWizardPage> {
  final _formKey = GlobalKey<FormState>();
  final _uuid = const Uuid();

  // Coordinates and Location details
  LatLng _inspectedPosition = const LatLng(-6.18, 35.75); // Dodoma fallback
  final MapController _mapController = MapController();
  final _latController = TextEditingController();
  final _lngController = TextEditingController();
  final _altController = TextEditingController();
  final _accuracyController = TextEditingController();

  // Focus Nodes for text fields to auto-select on click
  final FocusNode _latFocusNode = FocusNode();
  final FocusNode _lngFocusNode = FocusNode();

  // Basic info form controllers
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  String _selectedCondition = 'good';

  // Target Asset State
  LocalAsset? _selectedAsset;
  List<LocalAsset> _availableAssets = [];
  bool _loadingAssets = true;

  // Future Recommendations state
  String _recommendationAction = 'none';
  final _recommendationNotesController = TextEditingController();

  // Dynamic responses state
  final Map<String, dynamic> _dynamicFieldValues = {};

  // Media attachments
  final List<String> _snappedPhotoPaths = [];
  final List<Map<String, dynamic>> _recordedVoiceNotes = []; // [{'path': String, 'duration': int}]

  // Audio player for playing recorded voice notes in listing
  final AudioPlayer _uiAudioPlayer = AudioPlayer();
  String? _currentlyPlayingPath;
  bool _isUiPlaying = false;

  // Live Real-Time GPS Tracking State (Google Maps / Bolt style)
  Position? _livePosition;
  double _liveHeading = 0.0;
  StreamSubscription<Position>? _livePositionSub;

  // Offline maps status
  bool _useLocalTiles = false;
  String _tileUrlTemplate = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  // Fallback survey fields based on type
  List<SurveyFormFieldModel> _surveyFields = [];

  @override
  void initState() {
    super.initState();
    _selectedAsset = widget.asset;
    _setCentroidCenter();
    _loadSurveyFields();
    _loadAvailableAssets();
    _checkOfflineMapStatus();
    _startLiveGpsStream();
    if (widget.asset != null) {
      _onAssetSelected(widget.asset);
    }

    // Setup focus node listeners to auto-select text
    _latFocusNode.addListener(() {
      if (_latFocusNode.hasFocus) {
        _latController.selection = TextSelection(
          baseOffset: 0,
          extentOffset: _latController.text.length,
        );
      }
    });
    _lngFocusNode.addListener(() {
      if (_lngFocusNode.hasFocus) {
        _lngController.selection = TextSelection(
          baseOffset: 0,
          extentOffset: _lngController.text.length,
        );
      }
    });
  }

  Future<void> _startLiveGpsStream() async {
    try {
      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return;

      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) return;
      }
      if (permission == LocationPermission.deniedForever) return;

      final initial = await Geolocator.getLastKnownPosition() ?? await Geolocator.getCurrentPosition();
      if (mounted) {
        setState(() {
          _livePosition = initial;
          _liveHeading = initial.heading;
        });
      }

      _livePositionSub = Geolocator.getPositionStream(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 1,
        ),
      ).listen((pos) {
        if (mounted) {
          setState(() {
            _livePosition = pos;
            if (pos.heading > 0) _liveHeading = pos.heading;
          });
        }
      });
    } catch (e) {
      debugPrint('Live GPS stream error in wizard: $e');
    }
  }

  void _snapToLiveGps() {
    if (_livePosition != null) {
      setState(() {
        _inspectedPosition = LatLng(_livePosition!.latitude, _livePosition!.longitude);
        _latController.text = _livePosition!.latitude.toString();
        _lngController.text = _livePosition!.longitude.toString();
        _altController.text = _livePosition!.altitude.toString();
        _accuracyController.text = _livePosition!.accuracy.toString();
      });
      try {
        _mapController.move(_inspectedPosition, 16.5);
      } catch (_) {}
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          duration: const Duration(seconds: 2),
          content: Text('Coordinates snapped to live GPS (±${_livePosition!.accuracy.toStringAsFixed(1)}m precision)'),
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Acquiring live GPS fix... Please wait.')),
      );
    }
  }

  Future<void> _loadAvailableAssets() async {
    try {
      final db = ref.read(databaseProvider);
      final assets = await (db.select(db.localAssets)
            ..where((tbl) => tbl.projectId.equals(widget.project.id)))
          .get();
      if (mounted) {
        setState(() {
          _availableAssets = assets;
          _loadingAssets = false;
        });
        if (_selectedAsset == null && widget.asset != null) {
          _onAssetSelected(widget.asset);
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() => _loadingAssets = false);
      }
    }
  }

  void _onAssetSelected(LocalAsset? asset) {
    setState(() {
      _selectedAsset = asset;
      if (asset != null) {
        _inspectedPosition = LatLng(asset.latitude, asset.longitude);
        _latController.text = asset.latitude.toString();
        _lngController.text = asset.longitude.toString();
        _altController.text = asset.altitude?.toString() ?? '0.0';
        _accuracyController.text = '5.0';
        _selectedCondition = asset.condition ?? 'good';
        
        final nameDisplay = (asset.name != null && asset.name!.isNotEmpty) ? asset.name! : asset.assetCode;
        _titleController.text = 'Inspection: $nameDisplay';
        
        if (asset.description != null && asset.description!.isNotEmpty && _descriptionController.text.isEmpty) {
          _descriptionController.text = asset.description!;
        }

        // Auto-populate dynamic field values if pre-defined specifications exist
        if (asset.specificationsJson != null && asset.specificationsJson!.isNotEmpty) {
          try {
            final specs = jsonDecode(asset.specificationsJson!);
            if (specs is Map<String, dynamic>) {
              specs.forEach((k, v) {
                if (v != null) {
                  _dynamicFieldValues[k] = v;
                }
              });
            }
          } catch (_) {}
        }
      }
    });
    _loadSurveyFields();
    try {
      if (asset != null) {
        _mapController.move(LatLng(asset.latitude, asset.longitude), 16.0);
      }
    } catch (_) {}
  }

  Future<void> _checkOfflineMapStatus() async {
    final hasTiles = await MapTileManager.hasOfflineTiles(widget.project.id);
    if (hasTiles && mounted) {
      final localPath = await MapTileManager.getOfflineTilePath(widget.project.id);
      setState(() {
        _useLocalTiles = true;
        _tileUrlTemplate = localPath;
      });
    }
  }

  @override
  void dispose() {
    _livePositionSub?.cancel();
    _latController.dispose();
    _lngController.dispose();
    _altController.dispose();
    _accuracyController.dispose();
    _titleController.dispose();
    _descriptionController.dispose();
    _recommendationNotesController.dispose();
    _latFocusNode.dispose();
    _lngFocusNode.dispose();
    _uiAudioPlayer.dispose();
    super.dispose();
  }

  void _setCentroidCenter() {
    final target = _selectedAsset ?? widget.asset;
    if (target != null) {
      setState(() {
        _inspectedPosition = LatLng(target.latitude, target.longitude);
        _latController.text = target.latitude.toString();
        _lngController.text = target.longitude.toString();
        _altController.text = target.altitude?.toString() ?? '0.0';
        _accuracyController.text = '5.0';
      });
    } else if (widget.project.boundaryJson != null) {
      _latController.text = _inspectedPosition.latitude.toString();
      _lngController.text = _inspectedPosition.longitude.toString();
      _altController.text = '0.0';
      _accuracyController.text = '10.0';
    }
  }

  void _loadSurveyFields() {
    final assetType = (_selectedAsset?.assetTypeCode ?? widget.asset?.assetTypeCode ?? 'GENERIC').toUpperCase();

    
    // Define standard Swahili field templates for offline mode
    if (assetType == 'POLE') {
      _surveyFields = [
        SurveyFormFieldModel(
          id: 'f-pole-1',
          fieldKey: 'pole_height',
          label: 'Pole Height (Meters)',
          labelSw: 'Urefu wa Nguzo (Mita)',
          fieldType: 'number',
          isRequired: true,
          hint: 'Mfano: 9, 11, 12',
        ),
        SurveyFormFieldModel(
          id: 'f-pole-2',
          fieldKey: 'pole_material',
          label: 'Material',
          labelSw: 'Malighafi ya Nguzo',
          fieldType: 'select',
          options: ['Mbao (Wood)', 'Zege (Concrete)', 'Chuma (Steel)'],
          isRequired: true,
        ),
        SurveyFormFieldModel(
          id: 'f-pole-3',
          fieldKey: 'is_grounded',
          label: 'Is Grounded Check',
          labelSw: 'Mfumo wa Grounding Upo?',
          fieldType: 'boolean',
        ),
        SurveyFormFieldModel(
          id: 'f-pole-4',
          fieldKey: 'cracks_present',
          label: 'Are cracks/damage present?',
          labelSw: 'Je, kuna ufa au uharibifu wowote?',
          fieldType: 'boolean',
        ),
      ];
    } else if (assetType == 'TRANSFORMER') {
      _surveyFields = [
        SurveyFormFieldModel(
          id: 'f-tr-1',
          fieldKey: 'serial_number',
          label: 'Serial Number',
          labelSw: 'Nambari ya Usajili (Serial Number)',
          fieldType: 'text',
          isRequired: true,
        ),
        SurveyFormFieldModel(
          id: 'f-tr-2',
          fieldKey: 'oil_leakage',
          label: 'Oil Leakage Present',
          labelSw: 'Kuna Uvujaji wa Mafuta?',
          fieldType: 'boolean',
        ),
        SurveyFormFieldModel(
          id: 'f-tr-3',
          fieldKey: 'fence_present',
          label: 'Security Fence Present',
          labelSw: 'Uzio wa Usalama Upo?',
          fieldType: 'boolean',
        ),
      ];
    } else {
      // Generic default survey checklist
      _surveyFields = [
        SurveyFormFieldModel(
          id: 'f-gen-1',
          fieldKey: 'progress_percentage',
          label: 'Progress Percentage',
          labelSw: 'Asilimia ya Maendeleo (%)',
          fieldType: 'number',
          isRequired: true,
          hint: 'Weka namba kati ya 0 hadi 100',
        ),
        SurveyFormFieldModel(
          id: 'f-gen-2',
          fieldKey: 'general_status',
          label: 'Status Comment',
          labelSw: 'Maelezo ya Hali ya Ujenzi',
          fieldType: 'text',
        ),
      ];
    }

    // Initialize state mapping
    for (final field in _surveyFields) {
      if (field.fieldType == 'boolean') {
        _dynamicFieldValues[field.fieldKey] = false;
      } else if (field.fieldType == 'select') {
        _dynamicFieldValues[field.fieldKey] = field.options?.first ?? '';
      } else {
        _dynamicFieldValues[field.fieldKey] = '';
      }
    }
  }

  // Handle snapping photo from camera
  Future<void> _snapPhoto() async {
    final result = await Navigator.push<String>(
      context,
      MaterialPageRoute(builder: (context) => const CameraCapturePage()),
    );

    if (result != null && mounted) {
      setState(() {
        _snappedPhotoPaths.add(result);
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Photo saved for inspection')),
      );
    }
  }

  // Save full transaction offline to Drift SQLite
  Future<void> _saveInspectionOffline() async {
    if (!_formKey.currentState!.validate()) return;

    try {
      final db = ref.read(databaseProvider);
      final recordId = _uuid.v4(); // Unique generated offline ID

      // Build full description including recommendations
      String fullDescription = _descriptionController.text.trim();
      if (_recommendationAction != 'none' || _recommendationNotesController.text.trim().isNotEmpty) {
        final recNote = _recommendationNotesController.text.trim();
        final recText = '\n[Future Recommendation: ${_recommendationAction.replaceAll('_', ' ').toUpperCase()}${recNote.isNotEmpty ? ' - $recNote' : ''}]';
        fullDescription = fullDescription.isEmpty ? recText.trim() : '$fullDescription$recText';
      }

      // Create LocalInspection row
      final localInspection = LocalInspection(
        id: recordId,
        assetId: widget.asset?.id,
        projectId: widget.project.id,
        recordType: widget.asset != null ? 'asset_inspection' : 'progress_report',
        title: _titleController.text.trim().isEmpty 
            ? 'Inspection: ${widget.asset?.assetCode ?? widget.project.name}' 
            : _titleController.text.trim(),
        description: fullDescription.isEmpty ? null : fullDescription,
        overallCondition: _selectedCondition,
        latitude: double.parse(_latController.text),
        longitude: double.parse(_lngController.text),
        altitude: double.tryParse(_altController.text),
        gpsAccuracy: double.tryParse(_accuracyController.text),
        locationMethod: 'gps',
        inspectedAt: DateTime.now(),
        status: 'draft', // Saved offline as local draft
        isSynced: false,
      );

      // Save inspection to SQLite
      await db.into(db.localInspections).insert(localInspection);

      // Save recommendation as a survey response row
      if (_recommendationAction != 'none') {
        final recResponse = LocalSurveyResponse(
          id: _uuid.v4(),
          recordId: recordId,
          fieldKey: 'future_recommendation_action',
          responseText: _recommendationAction,
          responseNumber: null,
          responseBoolean: null,
        );
        await db.into(db.localSurveyResponses).insert(recResponse);
      }

      // Create nested LocalSurveyResponse rows
      for (final field in _surveyFields) {
        final val = _dynamicFieldValues[field.fieldKey];
        String? responseText;
        double? responseNumber;
        bool? responseBoolean;

        if (field.fieldType == 'boolean') {
          responseBoolean = val as bool?;
        } else if (field.fieldType == 'number') {
          responseNumber = double.tryParse(val.toString());
          responseText = val.toString();
        } else {
          responseText = val.toString();
        }

        final localResponse = LocalSurveyResponse(
          id: _uuid.v4(),
          recordId: recordId,
          fieldKey: field.fieldKey,
          responseText: responseText,
          responseNumber: responseNumber,
          responseBoolean: responseBoolean,
        );

        await db.into(db.localSurveyResponses).insert(localResponse);
      }

      // Save Photo attachments links
      for (final photoPath in _snappedPhotoPaths) {
        final localPhoto = LocalPhoto(
          id: _uuid.v4(),
          recordId: recordId,
          assetId: widget.asset?.id,
          localFilePath: photoPath,
          photoType: 'inspection',
          capturedAt: DateTime.now(),
          isSynced: false,
        );
        await db.into(db.localPhotos).insert(localPhoto);
      }

      // Save Voice note attachments links
      for (final note in _recordedVoiceNotes) {
        final localAudio = LocalVoiceNote(
          id: _uuid.v4(),
          recordId: recordId,
          localFilePath: note['path'] as String,
          durationSeconds: note['duration'] as int,
          recordedAt: DateTime.now(),
          isSynced: false,
        );
        await db.into(db.localVoiceNotes).insert(localAudio);
      }

      // Update LocalAsset condition and status in local SQLite database
      if (widget.asset != null) {
        String newStatus = 'active';
        if (_selectedCondition == 'critical' || _selectedCondition == 'poor' || _recommendationAction == 'urgent_repair' || _recommendationAction == 'replacement_required') {
          newStatus = 'maintenance_required';
        }
        await (db.update(db.localAssets)..where((t) => t.id.equals(widget.asset!.id))).write(
          LocalAssetsCompanion(
            condition: Value(_selectedCondition),
            status: Value(newStatus),
            isSynced: const Value(false), // queue for sync push
          ),
        );
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Inspection & recommendations saved offline!'),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to save inspection: $e'),
          backgroundColor: Colors.red,
        ),
      );
    }
  }


  Widget _buildSectionCard({required String title, required IconData icon, required List<Widget> children}) {
    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x020F172A),
            blurRadius: 8,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 20, color: const Color(0xFFEAB308)),
              const SizedBox(width: 8),
              Text(
                title,
                style: const TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 14.5,
                  color: Color(0xFF0F172A),
                ),
              ),
            ],
          ),
          const Divider(height: 24, color: Color(0xFFF1F5F9)),
          ...children,
        ],
      ),
    );
  }

  InputDecoration _buildInputDecoration({required String labelText, String? hintText, Widget? prefixIcon, Widget? suffixIcon}) {
    return InputDecoration(
      labelText: labelText,
      hintText: hintText,
      prefixIcon: prefixIcon,
      suffixIcon: suffixIcon,
      filled: true,
      fillColor: const Color(0xFFF8FAFC),
      labelStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
      hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: Color(0xFFEAB308), width: 1.5),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.asset != null ? 'Inspect: ${widget.asset!.assetCode}' : 'New Report'),
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Section 0: Select Target Asset (Poles / Transformers Dropdown)
              _buildSectionCard(
                title: 'Target Asset (Pole / Transformer)',
                icon: Icons.electric_bolt_outlined,
                children: [
                  if (_loadingAssets)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        children: [
                          SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
                          SizedBox(width: 8),
                          Text('Loading project assets...', style: TextStyle(fontSize: 12, color: Colors.grey)),
                        ],
                      ),
                    )
                  else
                    DropdownButtonFormField<String>(
                      initialValue: _selectedAsset?.id,
                      isExpanded: true,
                      style: const TextStyle(color: Color(0xFF0F172A), fontSize: 13.5),
                      decoration: _buildInputDecoration(
                        labelText: 'Select Assigned Pole / Transformer*',
                        prefixIcon: const Icon(Icons.hub_outlined, color: Color(0xFFEAB308), size: 20),
                      ),
                      items: [
                        const DropdownMenuItem<String>(
                          value: null,
                          child: Text(
                            '-- General / New Inspection (No Asset Linked) --',
                            style: TextStyle(color: Color(0xFF64748B), fontStyle: FontStyle.italic),
                          ),
                        ),
                        ..._availableAssets.map((asset) {
                          final nameStr = asset.name != null && asset.name != asset.assetCode ? ' — ${asset.name}' : '';
                          return DropdownMenuItem<String>(
                            value: asset.id,
                            child: Text(
                              '[${asset.assetTypeCode}] ${asset.assetCode}$nameStr',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                          );
                        }),
                      ],
                      onChanged: (val) {
                        if (val == null) {
                          _onAssetSelected(null);
                        } else {
                          final asset = _availableAssets.firstWhere((a) => a.id == val);
                          _onAssetSelected(asset);
                        }
                      },
                    ),

                  if (_selectedAsset != null) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF9C3),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFFDE047)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                _selectedAsset!.name ?? _selectedAsset!.assetCode,
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Color(0xFF713F12)),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFEAB308),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  _selectedAsset!.assetTypeCode,
                                  style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFF713F12)),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Tag Code: ${_selectedAsset!.assetCode} • Baseline Condition: ${(_selectedAsset!.condition ?? "Good").toUpperCase()}',
                            style: const TextStyle(fontSize: 12, color: Color(0xFF854D0E)),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Assigned Target GPS: ${_selectedAsset!.latitude.toStringAsFixed(6)}, ${_selectedAsset!.longitude.toStringAsFixed(6)} (Alt: ${_selectedAsset!.altitude ?? 0}m)',
                            style: const TextStyle(fontSize: 11, color: Color(0xFFA16207), fontFamily: 'monospace'),
                          ),
                          if (_selectedAsset!.description != null && _selectedAsset!.description!.isNotEmpty) ...[
                            const SizedBox(height: 6),
                            Text(
                              'Supervisor Notes: ${_selectedAsset!.description}',
                              style: const TextStyle(fontSize: 11.5, fontStyle: FontStyle.italic, color: Color(0xFF854D0E)),
                            ),
                          ],
                          const SizedBox(height: 8),
                          Row(
                            children: const [
                              Icon(Icons.check_circle_outline, size: 14, color: Color(0xFF854D0E)),
                              SizedBox(width: 4),
                              Text(
                                'Pre-defined specs loaded. Complete verification checklist below.',
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF854D0E)),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),

              // Section 1: General Details
              _buildSectionCard(
                title: 'General Report Details',
                icon: Icons.assignment_outlined,
                children: [
                  TextFormField(
                    controller: _titleController,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Report Title (Optional)',
                      hintText: 'Routine Pole Inspection',
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _descriptionController,
                    maxLines: 3,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Description / Observations',
                      hintText: 'Describe physical condition or key observations...',
                    ),
                  ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<String>(
                    initialValue: _selectedCondition,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(labelText: 'Overall Condition*'),
                    items: const [
                      DropdownMenuItem(value: 'good', child: Text('Good (Operational)')),
                      DropdownMenuItem(value: 'fair', child: Text('Fair (Minor Wear)')),
                      DropdownMenuItem(value: 'poor', child: Text('Poor (Maintenance Needed)')),
                      DropdownMenuItem(value: 'critical', child: Text('Critical (Hazard / Failure)')),
                    ],
                    onChanged: (val) {
                      if (val != null) setState(() => _selectedCondition = val);
                    },
                  ),
                ],
              ),

              // Section 2: Checklist
              _buildSectionCard(
                title: 'Inspection Checklist',
                icon: Icons.checklist_outlined,
                children: [
                  _buildDynamicFieldsList(),
                ],
              ),

              // Section 3: Future Recommendations & Maintenance Actions
              _buildSectionCard(
                title: 'Future Recommendations & Action',
                icon: Icons.lightbulb_outline,
                children: [
                  DropdownButtonFormField<String>(
                    value: _recommendationAction,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Recommended Next Action',
                      prefixIcon: const Icon(Icons.build_outlined, size: 18, color: Color(0xFFEAB308)),
                    ),
                    items: const [
                      DropdownMenuItem(value: 'none', child: Text('No Action Required (Normal)')),
                      DropdownMenuItem(value: 'routine_maintenance', child: Text('Routine Maintenance')),
                      DropdownMenuItem(value: 'vegetation_clearance', child: Text('Vegetation Clearance / Tree Trimming')),
                      DropdownMenuItem(value: 'urgent_repair', child: Text('Urgent Repair Required')),
                      DropdownMenuItem(value: 'replacement_required', child: Text('Asset Replacement Required')),
                      DropdownMenuItem(value: 'retensioning', child: Text('Line Re-tensioning / Realignment')),
                    ],
                    onChanged: (val) {
                      if (val != null) setState(() => _recommendationAction = val);
                    },
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _recommendationNotesController,
                    maxLines: 2,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Action Details & Recommendations',
                      hintText: 'e.g. Replace damaged insulator during next scheduled round...',
                    ),
                  ),
                ],
              ),

              // Section 3: Media Attachments
              _buildSectionCard(
                title: 'Media Attachments',
                icon: Icons.attachment_outlined,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Survey Photos',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Color(0xFF0F172A)),
                      ),
                      TextButton.icon(
                        style: TextButton.styleFrom(
                          foregroundColor: const Color(0xFFEAB308),
                        ),
                        onPressed: _snapPhoto,
                        icon: const Icon(Icons.add_a_photo, size: 18),
                        label: const Text('Take Photo', style: TextStyle(fontWeight: FontWeight.bold)),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (_snappedPhotoPaths.isNotEmpty)
                    SizedBox(
                      height: 90,
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        itemCount: _snappedPhotoPaths.length,
                        itemBuilder: (context, index) {
                          final path = _snappedPhotoPaths[index];
                          return Container(
                            margin: const EdgeInsets.only(right: 8),
                            width: 90,
                            height: 90,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: const Color(0xFFE2E8F0)),
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: Stack(
                              children: [
                                Positioned.fill(
                                  child: Image.file(
                                    File(path),
                                    fit: BoxFit.cover,
                                  ),
                                ),
                                Positioned(
                                  top: 2,
                                  right: 2,
                                  child: GestureDetector(
                                    onTap: () => setState(() => _snappedPhotoPaths.removeAt(index)),
                                    child: Container(
                                      padding: const EdgeInsets.all(2),
                                      decoration: const BoxDecoration(
                                        color: Colors.black54,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(Icons.close, color: Colors.white, size: 14),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    )
                  else
                    const Text('No photos captured yet', style: TextStyle(color: Colors.grey, fontSize: 12)),
                  const SizedBox(height: 20),
                  AudioRecorderWidget(
                    onRecordingComplete: (filePath, durationSeconds) {
                      setState(() {
                        _recordedVoiceNotes.add({
                          'path': filePath,
                          'duration': durationSeconds,
                        });
                      });
                    },
                  ),
                  if (_recordedVoiceNotes.isNotEmpty) ...[
                    const SizedBox(height: 16),
                    const Text(
                      'Recorded Voice Notes',
                      style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Color(0xFF0F172A)),
                    ),
                    const SizedBox(height: 8),
                    ListView.builder(
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      itemCount: _recordedVoiceNotes.length,
                      itemBuilder: (context, index) {
                        final note = _recordedVoiceNotes[index];
                        final path = note['path'] as String;
                        final duration = note['duration'] as int;
                        final isPlayingThis = _isUiPlaying && _currentlyPlayingPath == path;

                        return Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF8FAFC),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                          ),
                          child: Row(
                            children: [
                              const CircleAvatar(
                                radius: 14,
                                backgroundColor: Color(0xFFFEF08A),
                                child: Icon(Icons.mic, color: Color(0xFFEAB308), size: 14),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  'Voice Note ${index + 1} (${_formatDuration(duration)})',
                                  style: const TextStyle(fontSize: 13, color: Color(0xFF0F172A), fontWeight: FontWeight.w500),
                                ),
                              ),
                              IconButton(
                                constraints: const BoxConstraints(),
                                padding: EdgeInsets.zero,
                                icon: Icon(
                                  isPlayingThis ? Icons.pause_circle_filled : Icons.play_circle_fill,
                                  color: const Color(0xFFEAB308),
                                  size: 28,
                                ),
                                onPressed: () => _playVoiceNote(path),
                              ),
                              const SizedBox(width: 8),
                              IconButton(
                                constraints: const BoxConstraints(),
                                padding: EdgeInsets.zero,
                                icon: const Icon(Icons.delete, color: Colors.redAccent, size: 20),
                                onPressed: () {
                                  setState(() {
                                    if (isPlayingThis) {
                                      _uiAudioPlayer.stop();
                                      _isUiPlaying = false;
                                    }
                                    _recordedVoiceNotes.removeAt(index);
                                  });
                                },
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ],
                ],
              ),

              // Section 4: GPS Coordinates
              _buildSectionCard(
                title: 'Report Location (GPS)',
                icon: Icons.gps_fixed_outlined,
                children: [
                  Container(
                    height: 200,
                    width: double.infinity,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Stack(
                      children: [
                        FlutterMap(
                          mapController: _mapController,
                          options: MapOptions(
                            initialCenter: _inspectedPosition,
                            initialZoom: 14.0,
                            onTap: (tapPosition, point) {
                              setState(() {
                                _inspectedPosition = point;
                                _latController.text = point.latitude.toString();
                                _lngController.text = point.longitude.toString();
                              });
                            },
                          ),
                          children: [
                            TileLayer(
                              urlTemplate: _tileUrlTemplate,
                              tileProvider: _useLocalTiles
                                  ? LocalWithFallbackTileProvider(localPathTemplate: _tileUrlTemplate)
                                  : NetworkTileProvider(),
                              userAgentPackageName: 'go.rea.geoinspect',
                            ),
                            // Live GPS Accuracy Halo Circle
                            if (_livePosition != null)
                              CircleLayer(
                                circles: [
                                  CircleMarker(
                                    point: LatLng(_livePosition!.latitude, _livePosition!.longitude),
                                    radius: _livePosition!.accuracy > 0 ? _livePosition!.accuracy : 8,
                                    useRadiusInMeter: true,
                                    color: const Color(0xFF2563EB).withOpacity(0.14),
                                    borderColor: const Color(0xFF2563EB).withOpacity(0.4),
                                    borderStrokeWidth: 1.5,
                                  ),
                                ],
                              ),
                            MarkerLayer(
                              markers: [
                                // Selected / Inspected Location Target Pin
                                Marker(
                                  point: _inspectedPosition,
                                  width: 40,
                                  height: 40,
                                  child: const Icon(
                                    Icons.location_on,
                                    color: Colors.red,
                                    size: 36,
                                  ),
                                ),
                                // Live Location Blue Puck Marker (Google / Bolt style)
                                if (_livePosition != null)
                                  Marker(
                                    point: LatLng(_livePosition!.latitude, _livePosition!.longitude),
                                    width: 52,
                                    height: 52,
                                    child: LiveLocationPuck(
                                      heading: _liveHeading,
                                      size: 24,
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ),
                        // Quick Recenter button inside map
                        Positioned(
                          bottom: 8,
                          right: 8,
                          child: CircleAvatar(
                            radius: 16,
                            backgroundColor: Colors.white,
                            child: IconButton(
                              iconSize: 16,
                              padding: EdgeInsets.zero,
                              icon: const Icon(Icons.my_location, color: Color(0xFF2563EB)),
                              onPressed: _snapToLiveGps,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 10),

                  // Snap to Live GPS Quick Action Button
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFF1D4ED8),
                        side: const BorderSide(color: Color(0xFF93C5FD), width: 1.2),
                        backgroundColor: const Color(0xFFEFF6FF),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 14),
                      ),
                      icon: const Icon(Icons.gps_fixed, size: 18),
                      label: Text(
                        _livePosition != null
                            ? 'Snap to My Live Location (±${_livePosition!.accuracy.toStringAsFixed(1)}m)'
                            : 'Acquiring Live GPS Fix...',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                      ),
                      onPressed: _livePosition != null ? _snapToLiveGps : null,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: _latController,
                          focusNode: _latFocusNode,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(labelText: 'Latitude*'),
                          validator: (value) {
                            if (value == null || double.tryParse(value) == null) return 'Enter a number';
                            return null;
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: TextFormField(
                          controller: _lngController,
                          focusNode: _lngFocusNode,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(labelText: 'Longitude*'),
                          validator: (value) {
                            if (value == null || double.tryParse(value) == null) return 'Enter a number';
                            return null;
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () async {
                        final result = await Navigator.push<Map<String, double>>(
                          context,
                          MaterialPageRoute(builder: (context) => const ARSurveyPage()),
                        );
                        if (result != null && mounted) {
                          setState(() {
                            final lat = result['latitude']!;
                            final lng = result['longitude']!;
                            final alt = result['altitude']!;
                            _latController.text = lat.toStringAsFixed(6);
                            _lngController.text = lng.toStringAsFixed(6);
                            _altController.text = alt.toStringAsFixed(1);
                            _inspectedPosition = LatLng(lat, lng);
                          });
                          _mapController.move(_inspectedPosition, 16.0);
                        }
                      },
                      icon: const Icon(Icons.videocam, size: 18),
                      label: const Text('Locate Target Coordinates via AR', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF0F172A),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: _altController,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(labelText: 'Altitude (m)'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: TextFormField(
                          controller: _accuracyController,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(labelText: 'Accuracy (m)'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 24),

              // SAVE BUTTON
              SizedBox(
                width: double.infinity,
                height: 52,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFFEAB308), // REA Gold
                    foregroundColor: const Color(0xFF0F172A),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    elevation: 1,
                  ),
                  onPressed: _saveInspectionOffline,
                  child: const Text(
                    'SAVE INSPECTION REPORT',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // Dynamic Widgets builder helper based on SurveyFormFieldModel rules
  Widget _buildDynamicFieldsList() {
    if (_surveyFields.isEmpty) {
      return const Text('No additional questions to fill.', style: TextStyle(color: Colors.grey));
    }

    return ListView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: _surveyFields.length,
      itemBuilder: (context, index) {
        final field = _surveyFields[index];

        return Container(
          margin: const EdgeInsets.only(bottom: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${field.label}${field.isRequired ? ' *' : ''}',
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Color(0xFF0F172A)),
              ),
              const SizedBox(height: 8),

              if (field.fieldType == 'text' || field.fieldType == 'number')
                TextFormField(
                  keyboardType: field.fieldType == 'number' ? const TextInputType.numberWithOptions(decimal: true) : TextInputType.text,
                  style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                  decoration: _buildInputDecoration(
                    labelText: field.label,
                    hintText: field.hint ?? 'Type here...',
                  ),
                  validator: (value) {
                    if (field.isRequired && (value == null || value.trim().isEmpty)) {
                      return 'This field is required';
                    }
                    return null;
                  },
                  onChanged: (val) {
                    setState(() {
                      _dynamicFieldValues[field.fieldKey] = val;
                    });
                  },
                )
              else if (field.fieldType == 'select')
                DropdownButtonFormField<String>(
                  initialValue: _dynamicFieldValues[field.fieldKey],
                  style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                  decoration: _buildInputDecoration(labelText: field.label),
                  items: field.options!.map((opt) => DropdownMenuItem(
                    value: opt,
                    child: Text(opt),
                  )).toList(),
                  onChanged: (val) {
                    if (val != null) {
                      setState(() {
                        _dynamicFieldValues[field.fieldKey] = val;
                      });
                    }
                  },
                )
              else if (field.fieldType == 'boolean')
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Yes / No', style: TextStyle(fontSize: 13, color: Color(0xFF0F172A))),
                  value: _dynamicFieldValues[field.fieldKey] ?? false,
                  onChanged: (val) {
                    setState(() {
                      _dynamicFieldValues[field.fieldKey] = val;
                    });
                  },
                )
              else
                const Text('This type of field is not supported yet.', style: TextStyle(color: Colors.red)),
            ],
          ),
        );
      },
    );
  }

  Future<void> _playVoiceNote(String path) async {
    try {
      if (_isUiPlaying && _currentlyPlayingPath == path) {
        await _uiAudioPlayer.pause();
        setState(() {
          _isUiPlaying = false;
        });
      } else {
        await _uiAudioPlayer.stop();
        await _uiAudioPlayer.play(DeviceFileSource(path));
        setState(() {
          _currentlyPlayingPath = path;
          _isUiPlaying = true;
        });
        
        _uiAudioPlayer.onPlayerComplete.listen((event) {
          if (mounted) {
            setState(() {
              _isUiPlaying = false;
            });
          }
        });
      }
    } catch (e) {
      debugPrint('Playback error: $e');
    }
  }

  String _formatDuration(int totalSeconds) {
    final minutes = totalSeconds ~/ 60;
    final seconds = totalSeconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }
}
