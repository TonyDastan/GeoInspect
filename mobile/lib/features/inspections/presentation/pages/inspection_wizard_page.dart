import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:uuid/uuid.dart';
import 'package:audioplayers/audioplayers.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/database/database_provider.dart';
import '../../data/models/survey_form_field_model.dart';
import '../widgets/audio_recorder_widget.dart';
import 'camera_capture_page.dart';
import 'ar_survey_page.dart';
import '../../../../core/utils/map_tile_manager.dart';
import '../../../../core/utils/local_with_fallback_tile_provider.dart';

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

  // Dynamic responses state
  final Map<String, dynamic> _dynamicFieldValues = {};

  // Media attachments
  final List<String> _snappedPhotoPaths = [];
  final List<Map<String, dynamic>> _recordedVoiceNotes = []; // [{'path': String, 'duration': int}]

  // Audio player for playing recorded voice notes in listing
  final AudioPlayer _uiAudioPlayer = AudioPlayer();
  String? _currentlyPlayingPath;
  bool _isUiPlaying = false;

  // Offline maps status
  bool _useLocalTiles = false;
  String _tileUrlTemplate = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  // Fallback survey fields based on type
  List<SurveyFormFieldModel> _surveyFields = [];

  @override
  void initState() {
    super.initState();
    _setCentroidCenter();
    _loadSurveyFields();
    _checkOfflineMapStatus();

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
    _latController.dispose();
    _lngController.dispose();
    _altController.dispose();
    _accuracyController.dispose();
    _titleController.dispose();
    _descriptionController.dispose();
    _latFocusNode.dispose();
    _lngFocusNode.dispose();
    _uiAudioPlayer.dispose();
    super.dispose();
  }

  void _setCentroidCenter() {
    if (widget.asset != null) {
      setState(() {
        _inspectedPosition = LatLng(widget.asset!.latitude, widget.asset!.longitude);
        _latController.text = widget.asset!.latitude.toString();
        _lngController.text = widget.asset!.longitude.toString();
        _altController.text = widget.asset!.altitude?.toString() ?? '0.0';
        _accuracyController.text = '5.0';
      });
    } else if (widget.project.boundaryJson != null) {
      // Parse boundary fallback similar to asset picker
      // (Simplified: Dodoma default or centroids)
      _latController.text = _inspectedPosition.latitude.toString();
      _lngController.text = _inspectedPosition.longitude.toString();
      _altController.text = '0.0';
      _accuracyController.text = '10.0';
    }
  }

  void _loadSurveyFields() {
    final assetType = widget.asset?.assetTypeCode ?? 'GENERIC';
    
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

      // Create LocalInspection row
      final localInspection = LocalInspection(
        id: recordId,
        assetId: widget.asset?.id,
        projectId: widget.project.id,
        recordType: widget.asset != null ? 'asset_inspection' : 'progress_report',
        title: _titleController.text.trim().isEmpty 
            ? 'Inspection: ${widget.asset?.assetCode ?? widget.project.name}' 
            : _titleController.text.trim(),
        description: _descriptionController.text.trim().isEmpty ? null : _descriptionController.text.trim(),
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

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Inspection saved successfully on your device!'),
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
                      labelText: 'Description / Additional Notes',
                      hintText: 'Describe the general condition or recommendations...',
                    ),
                  ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<String>(
                    initialValue: _selectedCondition,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(labelText: 'Overall Condition*'),
                    items: const [
                      DropdownMenuItem(value: 'good', child: Text('Good')),
                      DropdownMenuItem(value: 'fair', child: Text('Fair')),
                      DropdownMenuItem(value: 'poor', child: Text('Poor')),
                      DropdownMenuItem(value: 'critical', child: Text('Critical')),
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
                    height: 180,
                    width: double.infinity,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: FlutterMap(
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
                        MarkerLayer(
                          markers: [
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
                          ],
                        ),
                      ],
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
