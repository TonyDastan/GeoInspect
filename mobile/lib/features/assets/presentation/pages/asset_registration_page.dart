import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:uuid/uuid.dart';
import 'package:geolocator/geolocator.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/database/database_provider.dart';
import 'qr_scanner_page.dart';
import '../../../inspections/presentation/pages/ar_survey_page.dart';
import '../../../../core/utils/map_tile_manager.dart';
import '../../../../core/utils/local_with_fallback_tile_provider.dart';
import '../../../../core/utils/live_location_puck.dart';

class AssetRegistrationPage extends ConsumerStatefulWidget {
  final Project project;

  const AssetRegistrationPage({super.key, required this.project});

  @override
  ConsumerState<AssetRegistrationPage> createState() => _AssetRegistrationPageState();
}

class _AssetRegistrationPageState extends ConsumerState<AssetRegistrationPage> {
  final _formKey = GlobalKey<FormState>();
  final _codeController = TextEditingController();
  final _nameController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _latController = TextEditingController();
  final _lngController = TextEditingController();
  final _altController = TextEditingController();

  // Focus Nodes for text fields to auto-select on click
  final FocusNode _latFocusNode = FocusNode();
  final FocusNode _lngFocusNode = FocusNode();

  String _selectedType = 'POLE';
  String _selectedStatus = 'active';
  String _selectedCondition = 'good';
  LatLng _selectedPosition = const LatLng(-6.18, 35.75); // Dodoma fallback
  final MapController _mapController = MapController();
  final _uuid = const Uuid();

  // Live Real-Time GPS Tracking State (Google Maps / Bolt style)
  Position? _livePosition;
  double _liveHeading = 0.0;
  StreamSubscription<Position>? _livePositionSub;

  // Offline maps status
  bool _useLocalTiles = false;
  String _tileUrlTemplate = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  @override
  void initState() {
    super.initState();
    _setCentroidCenter();
    _checkOfflineMapStatus();
    _startLiveGpsStream();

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

  @override
  void dispose() {
    _livePositionSub?.cancel();
    _codeController.dispose();
    _nameController.dispose();
    _descriptionController.dispose();
    _latController.dispose();
    _lngController.dispose();
    _altController.dispose();
    _latFocusNode.dispose();
    _lngFocusNode.dispose();
    super.dispose();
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
      debugPrint('Live GPS stream error in registration: $e');
    }
  }

  void _snapToLiveGps() {
    if (_livePosition != null) {
      setState(() {
        _selectedPosition = LatLng(_livePosition!.latitude, _livePosition!.longitude);
        _latController.text = _livePosition!.latitude.toString();
        _lngController.text = _livePosition!.longitude.toString();
        _altController.text = _livePosition!.altitude.toString();
      });
      try {
        _mapController.move(_selectedPosition, 16.5);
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

  void _setCentroidCenter() {
    // Attempt to read center of project boundary
    if (widget.project.boundaryJson != null) {
      try {
        final geojson = jsonDecode(widget.project.boundaryJson!);
        if (geojson['type'] == 'Polygon') {
          final coordsList = geojson['coordinates'] as List<dynamic>;
          if (coordsList.isNotEmpty) {
            final outerRing = coordsList[0] as List<dynamic>;
            if (outerRing.isNotEmpty) {
              final lng = (outerRing[0][0] as num).toDouble();
              final lat = (outerRing[0][1] as num).toDouble();
              setState(() {
                _selectedPosition = LatLng(lat, lng);
                _latController.text = lat.toString();
                _lngController.text = lng.toString();
                _altController.text = '0.0';
              });
            }
          }
        }
      } catch (e) {
        debugPrint('Centroid parse error: $e');
      }
    }
  }

  // Scan QR Code Action
  Future<void> _scanQrCode() async {
    final result = await Navigator.push<String>(
      context,
      MaterialPageRoute(builder: (context) => const QrScannerPage()),
    );

    if (result != null && mounted) {
      setState(() {
        _codeController.text = result;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Code scanned: $result')),
      );
    }
  }

  // Save to SQLite
  Future<void> _saveAsset() async {
    if (!_formKey.currentState!.validate()) return;

    try {
      final db = ref.read(databaseProvider);
      final assetId = _uuid.v4();

      final newAsset = LocalAsset(
        id: assetId,
        assetCode: _codeController.text.trim(),
        assetTypeCode: _selectedType,
        projectId: widget.project.id,
        name: _nameController.text.trim().isEmpty ? null : _nameController.text.trim(),
        description: _descriptionController.text.trim().isEmpty ? null : _descriptionController.text.trim(),
        latitude: double.parse(_latController.text),
        longitude: double.parse(_lngController.text),
        altitude: double.tryParse(_altController.text),
        status: _selectedStatus,
        condition: _selectedCondition,
        specificationsJson: jsonEncode({'village': widget.project.region}), // generic placeholder village
        qrCodeData: _codeController.text.trim(),
        localId: assetId,
        isSynced: false,
      );

      await db.into(db.localAssets).insert(newAsset);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Asset registered successfully!'),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to register: $e'),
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
        title: const Text('Register Asset'),
      ),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Section 1: General Info
              _buildSectionCard(
                title: 'General Information',
                icon: Icons.info_outline,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: _codeController,
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(
                            labelText: 'Asset Code (Barcode/QR)*',
                            hintText: 'REA-POL-XXXX',
                          ),
                          validator: (value) {
                            if (value == null || value.trim().isEmpty) {
                              return 'Please enter the asset code';
                            }
                            return null;
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      SizedBox(
                        height: 48,
                        child: ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF0F172A),
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                          ),
                          onPressed: _scanQrCode,
                          icon: const Icon(Icons.qr_code_scanner, size: 18),
                          label: const Text('Scan', style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold)),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: _nameController,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Asset Name (Optional)',
                      hintText: 'Pole Number 42',
                    ),
                  ),
                  const SizedBox(height: 16),
                  DropdownButtonFormField<String>(
                    initialValue: _selectedType,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(labelText: 'Asset Type*'),
                    items: const [
                      DropdownMenuItem(value: 'POLE', child: Text('Pole')),
                      DropdownMenuItem(value: 'TRANSFORMER', child: Text('Transformer')),
                      DropdownMenuItem(value: 'POWER_LINE', child: Text('Power Line')),
                      DropdownMenuItem(value: 'CONSTRUCTION_SITE', child: Text('Construction Site')),
                    ],
                    onChanged: (val) {
                      if (val != null) setState(() => _selectedType = val);
                    },
                  ),
                ],
              ),

              // Section 2: Status & Condition
              _buildSectionCard(
                title: 'Status & Health',
                icon: Icons.health_and_safety_outlined,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: _selectedStatus,
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(labelText: 'Status*'),
                          items: const [
                            DropdownMenuItem(value: 'active', child: Text('Active')),
                            DropdownMenuItem(value: 'under_construction', child: Text('Under Construction')),
                            DropdownMenuItem(value: 'damaged', child: Text('Damaged')),
                            DropdownMenuItem(value: 'decommissioned', child: Text('Decommissioned')),
                          ],
                          onChanged: (val) {
                            if (val != null) setState(() => _selectedStatus = val);
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: DropdownButtonFormField<String>(
                          initialValue: _selectedCondition,
                          style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                          decoration: _buildInputDecoration(labelText: 'Condition*'),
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
                      ),
                    ],
                  ),
                ],
              ),

              // Section 3: Location Details
              _buildSectionCard(
                title: 'Geospatial Location',
                icon: Icons.location_on_outlined,
                children: [
                  const Text(
                    'Tap on the map to pin the asset, or input details manually.',
                    style: TextStyle(color: Color(0xFF64748B), fontSize: 12),
                  ),
                  const SizedBox(height: 12),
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
                            initialCenter: _selectedPosition,
                            initialZoom: 14.0,
                            onTap: (tapPosition, point) {
                              setState(() {
                                _selectedPosition = point;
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
                                // Selected Pinned Asset Pin
                                Marker(
                                  point: _selectedPosition,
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
                            if (value == null || double.tryParse(value) == null) {
                              return 'Enter a number';
                            }
                            return null;
                          },
                          onChanged: (val) {
                            final lat = double.tryParse(val);
                            final lng = double.tryParse(_lngController.text);
                            if (lat != null && lng != null) {
                              setState(() {
                                _selectedPosition = LatLng(lat, lng);
                              });
                              _mapController.move(_selectedPosition, _mapController.camera.zoom);
                            }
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
                            if (value == null || double.tryParse(value) == null) {
                              return 'Enter a number';
                            }
                            return null;
                          },
                          onChanged: (val) {
                            final lat = double.tryParse(_latController.text);
                            final lng = double.tryParse(val);
                            if (lat != null && lng != null) {
                              setState(() {
                                _selectedPosition = LatLng(lat, lng);
                              });
                              _mapController.move(_selectedPosition, _mapController.camera.zoom);
                            }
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
                            _selectedPosition = LatLng(lat, lng);
                          });
                          _mapController.move(_selectedPosition, 16.0);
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
                  TextFormField(
                    controller: _altController,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Altitude (Optional)',
                      hintText: '1150.2',
                    ),
                  ),
                ],
              ),

              // Section 4: Additional Details
              _buildSectionCard(
                title: 'Additional Specifications',
                icon: Icons.description_outlined,
                children: [
                  TextFormField(
                    controller: _descriptionController,
                    maxLines: 3,
                    style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                    decoration: _buildInputDecoration(
                      labelText: 'Additional Details (Optional)',
                      hintText: 'Wiring installation or extra specifications...',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),

              // Submit Button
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
                  onPressed: _saveAsset,
                  child: const Text(
                    'SAVE ASSET',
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
}
