import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:drift/drift.dart' hide Column;
import 'package:geolocator/geolocator.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/database/database_provider.dart';
import '../../../assets/presentation/pages/asset_registration_page.dart';
import '../../../inspections/presentation/pages/inspection_wizard_page.dart';
import '../../../../core/utils/map_tile_manager.dart';
import '../../../../core/utils/local_with_fallback_tile_provider.dart';
import '../../../../core/utils/live_location_puck.dart';
import '../../../sync/presentation/providers/track_provider.dart';
import '../../../sync/presentation/providers/sync_provider.dart';

class ProjectDetailsPage extends ConsumerStatefulWidget {
  final Project project;

  const ProjectDetailsPage({super.key, required this.project});

  @override
  ConsumerState<ProjectDetailsPage> createState() => _ProjectDetailsPageState();
}

class _ProjectDetailsPageState extends ConsumerState<ProjectDetailsPage> {
  final MapController _mapController = MapController();
  List<LocalAsset> _projectAssets = [];
  List<LocalInspection> _projectInspections = [];
  List<LatLng> _gpsTrackPoints = [];
  List<LatLng> _boundaryPoints = [];
  LatLng _mapCenter = const LatLng(-6.18, 35.75); // Dodoma fallback
  bool _loadingAssets = true;
  bool _isMapExpanded = false;
  int _selectedTab = 0; // 0 for Assets, 1 for Reports
  String _assetTypeFilter = 'ALL';

  // Live Real-Time GPS Tracking State (Google Maps / Bolt style)
  Position? _livePosition;
  double _liveHeading = 0.0;
  bool _isFollowingGps = false;
  StreamSubscription<Position>? _livePositionSub;

  // Offline maps status
  bool _hasOfflineMap = false;
  double _downloadProgress = 0.0;
  bool _isDownloading = false;
  String _tileUrlTemplate = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  bool _useLocalTiles = false;

  @override
  void initState() {
    super.initState();
    _parseBoundary();
    _loadLocalAssets();
    _loadGpsTrackPoints();
    _checkOfflineMapStatus();
    _startLiveGpsStream();
  }

  @override
  void dispose() {
    _livePositionSub?.cancel();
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

      // Get initial position quickly
      final initial = await Geolocator.getLastKnownPosition() ?? await Geolocator.getCurrentPosition();
      if (mounted) {
        setState(() {
          _livePosition = initial;
          _liveHeading = initial.heading;
        });
      }

      // Start high-frequency live stream
      _livePositionSub = Geolocator.getPositionStream(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          distanceFilter: 1, // 1 meter sensitivity
        ),
      ).listen((pos) {
        if (mounted) {
          setState(() {
            _livePosition = pos;
            if (pos.heading > 0) _liveHeading = pos.heading;
          });

          // Auto-follow mode
          if (_isFollowingGps) {
            try {
              _mapController.move(
                LatLng(pos.latitude, pos.longitude),
                _mapController.camera.zoom,
              );
            } catch (_) {}
          }
        }
      });
    } catch (e) {
      debugPrint('Live GPS stream error: $e');
    }
  }

  Future<void> _checkOfflineMapStatus() async {
    final hasTiles = await MapTileManager.hasOfflineTiles(widget.project.id);
    if (hasTiles && mounted) {
      final localPath = await MapTileManager.getOfflineTilePath(widget.project.id);
      setState(() {
        _hasOfflineMap = true;
        _useLocalTiles = true;
        _tileUrlTemplate = localPath;
      });
    } else if (mounted) {
      setState(() {
        _hasOfflineMap = false;
        _useLocalTiles = false;
        _tileUrlTemplate = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
      });
    }
  }

  void _downloadMap() {
    setState(() {
      _isDownloading = true;
      _downloadProgress = 0.0;
    });

    MapTileManager.downloadProjectTiles(widget.project).listen(
      (progress) {
        if (mounted) {
          setState(() {
            _downloadProgress = progress;
          });
        }
      },
      onDone: () async {
        await _checkOfflineMapStatus();
        if (mounted) {
          setState(() {
            _isDownloading = false;
          });
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Offline map downloaded successfully!'),
              backgroundColor: Colors.green,
            ),
          );
        }
      },
      onError: (err) {
        if (mounted) {
          setState(() {
            _isDownloading = false;
          });
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Failed to download map: $err'),
              backgroundColor: Colors.red,
            ),
          );
        }
      },
    );
  }

  Future<void> _deleteOfflineMap() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Offline Map?'),
        content: const Text('Are you sure you want to delete the downloaded map tiles for this project to free up space?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Delete')),
        ],
      ),
    );

    if (confirm == true) {
      await MapTileManager.clearOfflineTiles(widget.project.id);
      await _checkOfflineMapStatus();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Map files deleted from device.')),
        );
      }
    }
  }

  // Parse GeoJSON boundary
  void _parseBoundary() {
    if (widget.project.boundaryJson == null) return;
    try {
      final geojson = jsonDecode(widget.project.boundaryJson!);
      if (geojson['type'] == 'Polygon') {
        final coordsList = geojson['coordinates'] as List<dynamic>;
        if (coordsList.isNotEmpty) {
          final outerRing = coordsList[0] as List<dynamic>;
          final points = outerRing.map((coord) {
            final lng = (coord[0] as num).toDouble();
            final lat = (coord[1] as num).toDouble();
            return LatLng(lat, lng);
          }).toList();

          setState(() {
            _boundaryPoints = points;
            if (points.isNotEmpty) {
              _mapCenter = points[0];
            }
          });
        }
      }
    } catch (e) {
      debugPrint('Error parsing project boundary GeoJSON: $e');
    }
  }

  // Load registered assets from local SQLite
  Future<void> _loadLocalAssets() async {
    try {
      final db = ref.read(databaseProvider);
      final assets = await (db.select(db.localAssets)
            ..where((tbl) => tbl.projectId.equals(widget.project.id)))
          .get();

      setState(() {
        _projectAssets = assets;
        _loadingAssets = false;
      });
      await _loadLocalInspections();
    } catch (e) {
      debugPrint('Error loading local assets: $e');
      setState(() {
        _loadingAssets = false;
      });
    }
  }

  // Load local inspection reports
  Future<void> _loadLocalInspections() async {
    try {
      final db = ref.read(databaseProvider);
      final inspections = await (db.select(db.localInspections)
            ..where((tbl) => tbl.projectId.equals(widget.project.id))
            ..orderBy([(tbl) => OrderingTerm(expression: tbl.inspectedAt, mode: OrderingMode.desc)]))
          .get();

      setState(() {
        _projectInspections = inspections;
      });
    } catch (e) {
      debugPrint('Error loading local inspections: $e');
    }
  }

  // Load GPS route track points
  Future<void> _loadGpsTrackPoints() async {
    try {
      final db = ref.read(databaseProvider);
      final points = await (db.select(db.localGpsPoints)
            ..where((tbl) => tbl.taskId.equals(widget.project.id))
            ..orderBy([(tbl) => OrderingTerm(expression: tbl.capturedAt, mode: OrderingMode.asc)]))
          .get();

      setState(() {
        _gpsTrackPoints = points.map((pt) => LatLng(pt.latitude, pt.longitude)).toList();
      });
    } catch (e) {
      debugPrint('Error loading GPS tracks: $e');
    }
  }

  Widget _buildFilterChip(String filterKey, String label) {
    final isSelected = _assetTypeFilter == filterKey;
    return GestureDetector(
      onTap: () => setState(() => _assetTypeFilter = filterKey),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFF0F172A) : const Color(0xFFF1F5F9),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: isSelected ? const Color(0xFF0F172A) : const Color(0xFFE2E8F0),
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: isSelected ? FontWeight.bold : FontWeight.w500,
            color: isSelected ? Colors.white : const Color(0xFF475569),
          ),
        ),
      ),
    );
  }

  Color _getConditionBgColor(String? condition) {
    switch (condition?.toLowerCase()) {
      case 'good':
        return const Color(0xFFECFDF5);
      case 'fair':
        return const Color(0xFFFEF3C7);
      case 'poor':
        return const Color(0xFFFFEDD5);
      case 'critical':
        return const Color(0xFFFEE2E2);
      default:
        return const Color(0xFFF1F5F9);
    }
  }

  Color _getConditionTextColor(String? condition) {
    switch (condition?.toLowerCase()) {
      case 'good':
        return const Color(0xFF047857);
      case 'fair':
        return const Color(0xFFB45309);
      case 'poor':
        return const Color(0xFFC2410C);
      case 'critical':
        return const Color(0xFFB91C1C);
      default:
        return const Color(0xFF475569);
    }
  }

  Color _getAssetColor(String typeCode) {
    switch (typeCode.toUpperCase()) {
      case 'POLE':
        return Colors.amber;
      case 'TRANSFORMER':
        return Colors.red;
      case 'POWER_LINE':
        return Colors.blue;
      case 'CONSTRUCTION_SITE':
        return Colors.green;
      default:
        return Colors.grey;
    }
  }

  String _translateStatus(String status) {
    switch (status.toLowerCase()) {
      case 'active':
        return 'Active';
      case 'planning':
        return 'Planning';
      case 'paused':
        return 'Paused';
      case 'completed':
        return 'Completed';
      default:
        return status;
    }
  }

  @override
  Widget build(BuildContext context) {
    // Listen to syncProvider changes to reload state automatically and notify user
    ref.listen<SyncStatus>(syncProvider, (previous, next) {
      if (next == SyncStatus.success) {
        _loadLocalAssets();
        _loadLocalInspections();
        _loadGpsTrackPoints();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Sync completed successfully!'),
            backgroundColor: Colors.green,
          ),
        );
      } else if (next == SyncStatus.error) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Sync failed. Please check your internet connection.'),
            backgroundColor: Colors.red,
          ),
        );
      }
    });

    // Listen to trackProvider changes to reload GPS track points
    ref.listen<TrackState>(trackProvider, (previous, next) {
      if (next.pointsCount != previous?.pointsCount) {
        _loadGpsTrackPoints();
      }
    });

    final trackState = ref.watch(trackProvider);
    // Generate markers for assets
    final assetMarkers = _projectAssets.map((asset) {
      final pos = LatLng(asset.latitude, asset.longitude);
      return Marker(
        point: pos,
        width: 32,
        height: 32,
        child: GestureDetector(
          onTap: () {
            showModalBottomSheet(
              context: context,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
              ),
              builder: (context) => Container(
                padding: const EdgeInsets.all(20),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          asset.name ?? 'Asset',
                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: _getAssetColor(asset.assetTypeCode).withOpacity(0.15),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(
                              color: _getAssetColor(asset.assetTypeCode).withOpacity(0.5),
                            ),
                          ),
                          child: Text(
                            asset.assetTypeCode,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: _getAssetColor(asset.assetTypeCode),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Text('Asset Code: ${asset.assetCode}',
                        style: const TextStyle(fontWeight: FontWeight.w500)),
                    const SizedBox(height: 6),
                    Text('GPS Altitude: ${asset.altitude ?? "N/A"} m'),
                    const SizedBox(height: 6),
                    Text('Status: ${asset.status}'),
                    if (asset.condition != null) ...[
                      const SizedBox(height: 6),
                      Text('Condition: ${asset.condition}'),
                    ],
                    if (asset.description != null && asset.description!.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      const Text('Description:', style: TextStyle(fontWeight: FontWeight.bold)),
                      const SizedBox(height: 4),
                      Text(asset.description!),
                    ],
                  ],
                ),
              ),
            );
          },
          child: Container(
            decoration: BoxDecoration(
              color: _getAssetColor(asset.assetTypeCode),
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white, width: 2),
              boxShadow: const [
                BoxShadow(color: Colors.black26, blurRadius: 4, offset: Offset(0, 2))
              ],
            ),
            child: const Icon(
              Icons.bolt, // generic electrical icon representation
              size: 14,
              color: Colors.black,
            ),
          ),
        ),
      );
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.project.name),
        actions: [
          IconButton(
            tooltip: trackState.isRecording ? 'Stop Tracking Route' : 'Start Tracking Route',
            icon: Icon(
              trackState.isRecording ? Icons.gps_fixed : Icons.gps_off,
              color: trackState.isRecording ? Colors.redAccent : null,
            ),
            onPressed: () async {
              if (trackState.isRecording) {
                await ref.read(trackProvider.notifier).stopRecording();
                _loadGpsTrackPoints();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Route tracking stopped.'),
                    backgroundColor: Colors.amber,
                  ),
                );
              } else {
                final success = await ref.read(trackProvider.notifier).startRecording(widget.project.id);
                if (success) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Tracking your location path...'),
                      backgroundColor: Colors.green,
                    ),
                  );
                } else {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('Failed to start tracking. Check GPS services!'),
                      backgroundColor: Colors.red,
                    ),
                  );
                }
              }
            },
          ),
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // GIS Map Section
            Container(
              height: _isMapExpanded ? 460.0 : 260.0,
              width: double.infinity,
              margin: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.grey.withOpacity(0.3)),
                boxShadow: _isMapExpanded
                    ? [BoxShadow(color: Colors.black.withOpacity(0.08), blurRadius: 10, offset: const Offset(0, 4))]
                    : [],
              ),
              clipBehavior: Clip.antiAlias,
              child: Stack(
                children: [
                  FlutterMap(
                    mapController: _mapController,
                    options: MapOptions(
                      initialCenter: _mapCenter,
                      initialZoom: 13.0,
                    ),
                    children: [
                      TileLayer(
                        urlTemplate: _tileUrlTemplate,
                        tileProvider: _useLocalTiles
                            ? LocalWithFallbackTileProvider(localPathTemplate: _tileUrlTemplate)
                            : NetworkTileProvider(),
                        userAgentPackageName: 'go.rea.geoinspect',
                      ),
                      if (_boundaryPoints.isNotEmpty)
                        PolygonLayer(
                          polygons: [
                            Polygon(
                              points: _boundaryPoints,
                              color: Colors.blue.withOpacity(0.12),
                              borderColor: Colors.blue,
                              borderStrokeWidth: 2.5,
                            ),
                          ],
                        ),
                      if (_gpsTrackPoints.isNotEmpty)
                        PolylineLayer(
                          polylines: [
                            Polyline(
                              points: _gpsTrackPoints,
                              color: const Color(0xFFF97316),
                              strokeWidth: 4.0,
                            ),
                          ],
                        ),
                      // Live GPS Accuracy Halo Circle (Google Maps / Bolt style)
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
                          ...assetMarkers,
                          // Live Location Puck Marker
                          if (_livePosition != null)
                            Marker(
                              point: LatLng(_livePosition!.latitude, _livePosition!.longitude),
                              width: 56,
                              height: 56,
                              child: LiveLocationPuck(
                                heading: _liveHeading,
                                size: 26,
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),

                  // Top-Right Map Controls (Fullscreen + Live Follow Mode)
                  Positioned(
                    top: 12,
                    right: 12,
                    child: Column(
                      children: [
                        CircleAvatar(
                          radius: 18,
                          backgroundColor: Colors.white.withOpacity(0.95),
                          child: IconButton(
                            iconSize: 18,
                            padding: EdgeInsets.zero,
                            icon: Icon(
                              _isMapExpanded ? Icons.fullscreen_exit : Icons.fullscreen,
                              color: const Color(0xFF0F172A),
                            ),
                            onPressed: () {
                              setState(() {
                                _isMapExpanded = !_isMapExpanded;
                              });
                            },
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Bottom-Right "My Location" Recenter FAB (Google Maps / Bolt style)
                  Positioned(
                    bottom: 12,
                    right: 12,
                    child: FloatingActionButton.small(
                      heroTag: 'recenter_project_map',
                      elevation: 3,
                      backgroundColor: _isFollowingGps ? const Color(0xFF2563EB) : Colors.white,
                      foregroundColor: _isFollowingGps ? Colors.white : const Color(0xFF0F172A),
                      onPressed: () {
                        if (_livePosition != null) {
                          _mapController.move(
                            LatLng(_livePosition!.latitude, _livePosition!.longitude),
                            16.5,
                          );
                          setState(() {
                            _isFollowingGps = !_isFollowingGps;
                          });
                          ScaffoldMessenger.of(context).hideCurrentSnackBar();
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              duration: const Duration(seconds: 2),
                              content: Text(_isFollowingGps ? 'Auto-following live GPS' : 'Centered on live position'),
                            ),
                          );
                        } else {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Acquiring live GPS fix...')),
                          );
                        }
                      },
                      child: Icon(
                        _isFollowingGps ? Icons.my_location : Icons.location_searching,
                        size: 20,
                      ),
                    ),
                  ),

                  // Bottom-Left Live GPS Accuracy HUD Pill
                  if (_livePosition != null)
                    Positioned(
                      bottom: 12,
                      left: 12,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: const Color(0xFF0F172A).withOpacity(0.85),
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: const [
                            BoxShadow(color: Colors.black26, blurRadius: 4, offset: Offset(0, 1)),
                          ],
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                shape: BoxShape.circle,
                                color: Color(0xFF10B981), // Live active pulse green
                              ),
                            ),
                            const SizedBox(width: 6),
                            Text(
                              'Live GPS: ±${_livePosition!.accuracy.toStringAsFixed(1)}m',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            if (_livePosition!.altitude > 0) ...[
                              const SizedBox(width: 4),
                              Text(
                                '• ${_livePosition!.altitude.toStringAsFixed(0)}m',
                                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 10.5),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),

            // Offline map status and downloader controls
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.surfaceVariant.withOpacity(0.3),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.grey.withOpacity(0.2)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Icon(
                            _hasOfflineMap ? Icons.offline_pin_outlined : Icons.offline_bolt_outlined,
                            color: _hasOfflineMap ? Colors.green : Colors.grey,
                            size: 20,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            _hasOfflineMap
                                ? 'Offline Map: Available'
                                : 'Offline Map: Not Downloaded',
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13.5),
                          ),
                        ],
                      ),
                      if (_hasOfflineMap)
                        TextButton.icon(
                          onPressed: _deleteOfflineMap,
                          icon: const Icon(Icons.delete_outline, size: 16, color: Colors.red),
                          label: const Text('Delete', style: TextStyle(color: Colors.red, fontSize: 12)),
                        ),
                    ],
                  ),
                  if (_isDownloading) ...[
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: LinearProgressIndicator(
                            value: _downloadProgress,
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          '${(_downloadProgress * 100).toStringAsFixed(0)}%',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Downloading project map tiles... Please wait.',
                      style: TextStyle(color: Colors.grey, fontSize: 11),
                    ),
                  ] else if (!_hasOfflineMap) ...[
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          padding: const EdgeInsets.symmetric(vertical: 8),
                        ),
                        onPressed: _downloadMap,
                        icon: const Icon(Icons.download, size: 18),
                        label: const Text('Download Offline Map'),
                      ),
                    ),
                  ],
                ],
              ),
            ),

            // Route tracking card
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: trackState.isRecording ? const Color(0xFFFEF2F2) : const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: trackState.isRecording ? const Color(0xFFFCA5A5) : const Color(0xFFE2E8F0),
                  ),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      backgroundColor: trackState.isRecording ? const Color(0xFFEF4444) : const Color(0xFF64748B),
                      child: Icon(
                        trackState.isRecording ? Icons.directions_walk : Icons.gps_off,
                        color: Colors.white,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            trackState.isRecording ? 'Route Tracking: Active' : 'Route Tracking: Off',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13.5,
                              color: trackState.isRecording ? const Color(0xFF991B1B) : const Color(0xFF0F172A),
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            trackState.isRecording
                                ? 'Recording path breadcrumbs (${trackState.pointsCount} points)...'
                                : 'Start tracking to capture your geospatial route breadcrumbs.',
                            style: TextStyle(
                              fontSize: 11.5,
                              color: trackState.isRecording ? const Color(0xFFB91C1C) : const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: trackState.isRecording ? const Color(0xFFEF4444) : const Color(0xFF0F172A),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                        elevation: 0,
                      ),
                      onPressed: () async {
                        if (trackState.isRecording) {
                          await ref.read(trackProvider.notifier).stopRecording();
                          _loadGpsTrackPoints();
                        } else {
                          await ref.read(trackProvider.notifier).startRecording(widget.project.id);
                        }
                      },
                      child: Text(trackState.isRecording ? 'Stop' : 'Start', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
                    ),
                  ],
                ),
              ),
            ),

            // Metadata card
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Project Code',
                            style: TextStyle(color: Colors.grey, fontSize: 12, fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            widget.project.projectCode,
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                          ),
                        ],
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          const Text(
                            'Project Status',
                            style: TextStyle(color: Colors.grey, fontSize: 12, fontWeight: FontWeight.bold),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            _translateStatus(widget.project.status),
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: Colors.green),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const Divider(height: 24),
                  const Text(
                    'Project Location',
                    style: TextStyle(color: Colors.grey, fontSize: 12, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      const Icon(Icons.location_on, color: Colors.red, size: 18),
                      const SizedBox(width: 4),
                      Text(
                        '${widget.project.region} Region',
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
                      ),
                    ],
                  ),
                  if (widget.project.description != null && widget.project.description!.isNotEmpty) ...[
                    const Divider(height: 24),
                    const Text(
                      'Work Description',
                      style: TextStyle(color: Colors.grey, fontSize: 12, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.project.description!,
                      style: const TextStyle(fontSize: 14, height: 1.4),
                    ),
                  ],
                ],
              ),
            ),

            const Divider(height: 32),

            // Tabs for Assets vs Reports/Inspections
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _selectedTab == 0 ? const Color(0xFF0F172A) : const Color(0xFFF1F5F9),
                        foregroundColor: _selectedTab == 0 ? Colors.white : const Color(0xFF475569),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        elevation: 0,
                      ),
                      onPressed: () => setState(() => _selectedTab = 0),
                      child: Text('Assets (${_projectAssets.length})', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _selectedTab == 1 ? const Color(0xFF0F172A) : const Color(0xFFF1F5F9),
                        foregroundColor: _selectedTab == 1 ? Colors.white : const Color(0xFF475569),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        elevation: 0,
                      ),
                      onPressed: () => setState(() => _selectedTab = 1),
                      child: Text('Reports (${_projectInspections.length})', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // Tab 0: Registered Assets List
            if (_selectedTab == 0) ...[
              // Asset Type Filter Chips
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _buildFilterChip('ALL', 'All (${_projectAssets.length})'),
                      const SizedBox(width: 8),
                      _buildFilterChip('POLE', 'Poles (${_projectAssets.where((a) => a.assetTypeCode.toUpperCase() == 'POLE').length})'),
                      const SizedBox(width: 8),
                      _buildFilterChip('TRANSFORMER', 'Transformers (${_projectAssets.where((a) => a.assetTypeCode.toUpperCase() == 'TRANSFORMER').length})'),
                      const SizedBox(width: 8),
                      _buildFilterChip('OTHER', 'Other (${_projectAssets.where((a) => !['POLE', 'TRANSFORMER'].contains(a.assetTypeCode.toUpperCase())).length})'),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 10),

              // Filtered asset list
              Builder(builder: (ctx) {
                final filtered = _projectAssets.where((asset) {
                  if (_assetTypeFilter == 'ALL') return true;
                  if (_assetTypeFilter == 'OTHER') {
                    return !['POLE', 'TRANSFORMER'].contains(asset.assetTypeCode.toUpperCase());
                  }
                  return asset.assetTypeCode.toUpperCase() == _assetTypeFilter;
                }).toList();

                if (filtered.isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.all(24.0),
                    child: Center(
                      child: Text(
                        'No assets matching filter in this project.',
                        style: TextStyle(color: Colors.grey, fontSize: 13, fontStyle: FontStyle.italic),
                      ),
                    ),
                  );
                }

                return ListView.separated(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: filtered.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final asset = filtered[index];

                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x040F172A),
                            blurRadius: 6,
                            offset: Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // Header: Asset Code + Condition badge
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      asset.name ?? asset.assetCode,
                                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Color(0xFF0F172A)),
                                    ),
                                    Text(
                                      'Tag: ${asset.assetCode} • ${asset.assetTypeCode}',
                                      style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                                    ),
                                  ],
                                ),
                              ),
                              // Condition badge
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: _getConditionBgColor(asset.condition),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  (asset.condition ?? 'Good').toUpperCase(),
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                    color: _getConditionTextColor(asset.condition),
                                  ),
                                ),
                              ),
                            ],
                          ),

                          const SizedBox(height: 10),

                          // Location & status info
                          Row(
                            children: [
                              const Icon(Icons.location_on_outlined, size: 14, color: Color(0xFF94A3B8)),
                              const SizedBox(width: 4),
                              Expanded(
                                child: Text(
                                  'GPS: ${asset.latitude.toStringAsFixed(4)}, ${asset.longitude.toStringAsFixed(4)}',
                                  style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontFamily: 'monospace'),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: asset.isSynced ? const Color(0xFFECFDF5) : const Color(0xFFFEF3C7),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  asset.isSynced ? 'Synced' : 'Local',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                    color: asset.isSynced ? const Color(0xFF047857) : const Color(0xFFB45309),
                                  ),
                                ),
                              ),
                            ],
                          ),

                          const Divider(height: 20, color: Color(0xFFF1F5F9)),

                          // Action: Quick 1-Tap Inspect Button
                          SizedBox(
                            width: double.infinity,
                            child: ElevatedButton.icon(
                              style: ElevatedButton.styleFrom(
                                backgroundColor: const Color(0xFFEAB308),
                                foregroundColor: const Color(0xFF0F172A),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                padding: const EdgeInsets.symmetric(vertical: 9),
                                elevation: 0,
                              ),
                              icon: const Icon(Icons.checklist, size: 18),
                              label: const Text(
                                'Inspect Asset',
                                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                              ),
                              onPressed: () async {
                                final result = await Navigator.push<bool>(
                                  context,
                                  MaterialPageRoute(
                                    builder: (context) => InspectionWizardPage(
                                      project: widget.project,
                                      asset: asset,
                                    ),
                                  ),
                                );
                                if (result == true) {
                                  _loadLocalAssets();
                                }
                              },
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                );
              }),
            ],

            // Tab 1: Inspection Reports List
            if (_selectedTab == 1) ...[
              if (_projectInspections.isEmpty)
                const Padding(
                  padding: EdgeInsets.all(24.0),
                  child: Center(
                    child: Text(
                      'No reports submitted for this project yet.',
                      style: TextStyle(color: Colors.grey, fontSize: 13, fontStyle: FontStyle.italic),
                    ),
                  ),
                )
              else
                ListView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: _projectInspections.length,
                  itemBuilder: (context, index) {
                    final report = _projectInspections[index];
                    return ListTile(
                      leading: CircleAvatar(
                        backgroundColor: Colors.blue.withOpacity(0.1),
                        child: const Icon(Icons.assignment, color: Colors.blue),
                      ),
                      title: Text(report.title ?? 'Inspection Report'),
                      subtitle: Text('Condition: ${report.overallCondition ?? "N/A"} · Date: ${report.inspectedAt.toString().split(' ')[0]}'),
                      trailing: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: report.isSynced ? const Color(0xFFECFDF5) : const Color(0xFFFEF3C7),
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: report.isSynced ? const Color(0xFF10B981) : const Color(0xFFF59E0B),
                            width: 0.5,
                          ),
                        ),
                        child: Text(
                          report.isSynced ? 'Synced' : 'Pending Sync',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: report.isSynced ? const Color(0xFF047857) : const Color(0xFFB45309),
                          ),
                        ),
                      ),
                    );
                  },
                ),
            ],

            const SizedBox(height: 100), // padding for bottom floating actions
          ],
        ),
      ),
      floatingActionButton: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            FloatingActionButton.extended(
              heroTag: 'inspect_btn',
              backgroundColor: Colors.black,
              foregroundColor: Colors.white,
              onPressed: () async {
                await Navigator.push<bool>(
                  context,
                  MaterialPageRoute(
                    builder: (context) => InspectionWizardPage(project: widget.project),
                  ),
                );
              },
              icon: const Icon(Icons.add_task),
              label: const Text(
                'New Report',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(width: 8),
            FloatingActionButton.extended(
              heroTag: 'register_btn',
              backgroundColor: Theme.of(context).colorScheme.primary,
              foregroundColor: Colors.black,
              onPressed: () async {
                final result = await Navigator.push<bool>(
                  context,
                  MaterialPageRoute(
                    builder: (context) => AssetRegistrationPage(project: widget.project),
                  ),
                );
                if (result == true) {
                  _loadLocalAssets();
                }
              },
              icon: const Icon(Icons.add_location_alt_outlined),
              label: const Text(
                'Register Asset',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
