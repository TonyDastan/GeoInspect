import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:camera/camera.dart';
import 'package:geolocator/geolocator.dart';

class ARSurveyPage extends StatefulWidget {
  const ARSurveyPage({super.key});

  @override
  State<ARSurveyPage> createState() => _ARSurveyPageState();
}

class _ARSurveyPageState extends State<ARSurveyPage> {
  CameraController? _cameraController;
  bool _isCameraInitialized = false;
  Position? _currentPosition;
  double _simulatedDistance = 12.5; // distance to asset in meters
  final double _simulatedBearing = 45.0; // bearing heading in degrees (NE)
  final double _simulatedPitch = -5.0; // camera angle pitch

  @override
  void initState() {
    super.initState();
    _initCamera();
    _initGPS();
  }

  Future<void> _initCamera() async {
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) return;

      _cameraController = CameraController(
        cameras.first,
        ResolutionPreset.high,
        enableAudio: false,
      );

      await _cameraController!.initialize();
      if (mounted) {
        setState(() {
          _isCameraInitialized = true;
        });
      }
    } catch (e) {
      print('Camera initialization failed: $e');
    }
  }

  Future<void> _initGPS() async {
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      if (mounted) {
        setState(() {
          _currentPosition = pos;
        });
      }
    } catch (e) {
      print('GPS initialization failed in AR page: $e');
    }
  }

  // Calculate target coordinate projected from current position with bearing + distance
  Map<String, double> _calculateProjectedCoordinates() {
    if (_currentPosition == null) {
      return {'latitude': -6.18, 'longitude': 35.75}; // Default Dodoma fallback
    }

    const double earthRadius = 6371000.0; // meters
    final double distRatio = _simulatedDistance / earthRadius;
    final double bearingRad = _simulatedBearing * math.pi / 180.0;

    final double lat1 = _currentPosition!.latitude * math.pi / 180.0;
    final double lng1 = _currentPosition!.longitude * math.pi / 180.0;

    final double lat2 = math.asin(
      math.sin(lat1) * math.cos(distRatio) +
      math.cos(lat1) * math.sin(distRatio) * math.cos(bearingRad),
    );

    final double lng2 = lng1 + math.atan2(
      math.sin(bearingRad) * math.sin(distRatio) * math.cos(lat1),
      math.cos(distRatio) - math.sin(lat1) * math.sin(lat2),
    );

    return {
      'latitude': lat2 * 180.0 / math.pi,
      'longitude': lng2 * 180.0 / math.pi,
      'altitude': (_currentPosition!.altitude + (_simulatedDistance * math.sin(_simulatedPitch * math.pi / 180.0))),
    };
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        fit: StackFit.expand,
        children: [
          // 1. Camera View Finder Preview
          _isCameraInitialized && _cameraController != null
              ? CameraPreview(_cameraController!)
              : const Center(
                  child: CircularProgressIndicator(color: Colors.white),
                ),

          // 2. AR Instrument HUD Overlays
          Positioned.fill(
            child: SafeArea(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  // Top HUD: Heading Compass & Info
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        // Swahili compass status
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.black.withOpacity(0.6),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: Colors.white12),
                          ),
                          child: Row(
                            children: [
                              const Icon(Icons.explore, color: Colors.blueAccent, size: 16),
                              const SizedBox(width: 6),
                              Text(
                                'KIKAMPASI: ${_simulatedBearing.toStringAsFixed(0)}° NE',
                                style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                              ),
                            ],
                          ),
                        ),
                        // Pitch roll HUD
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.black.withOpacity(0.6),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: Colors.white12),
                          ),
                          child: Text(
                            'PITCH: ${_simulatedPitch.toStringAsFixed(0)}°',
                            style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Center: Crosshair Target HUD
                  Center(
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        // Outer ring
                        Container(
                          width: 140,
                          height: 140,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.blueAccent.withOpacity(0.4), width: 1.5),
                          ),
                        ),
                        // Inner ring
                        Container(
                          width: 30,
                          height: 30,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.redAccent, width: 2.0),
                          ),
                        ),
                        // Horizontal line
                        Container(width: 180, height: 1.0, color: Colors.blueAccent.withOpacity(0.4)),
                        // Vertical line
                        Container(width: 1.0, height: 180, color: Colors.blueAccent.withOpacity(0.4)),
                        // Distance HUD Tag
                        Positioned(
                          bottom: 20,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: Colors.black.withOpacity(0.7),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              'UMBALI: ${_simulatedDistance.toStringAsFixed(1)}m',
                              style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Bottom HUD Actions
                  Padding(
                    padding: const EdgeInsets.all(20.0),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Projected coordinates preview
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(12),
                          margin: const EdgeInsets.only(bottom: 12),
                          decoration: BoxDecoration(
                            color: Colors.black.withOpacity(0.7),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: Colors.white12),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'VIWIANISHI VYA LENGO (PROJECTED TARGET COORDS):',
                                style: TextStyle(color: Colors.blueAccent, fontSize: 9, fontWeight: FontWeight.bold),
                              ),
                              const SizedBox(height: 6),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    'Lat: ${_calculateProjectedCoordinates()['latitude']!.toStringAsFixed(6)}',
                                    style: const TextStyle(color: Colors.white, fontSize: 11, fontFamily: 'monospace'),
                                  ),
                                  Text(
                                    'Lng: ${_calculateProjectedCoordinates()['longitude']!.toStringAsFixed(6)}',
                                    style: const TextStyle(color: Colors.white, fontSize: 11, fontFamily: 'monospace'),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),

                        // Actions: Adjust Distance slider + Capture Button
                        Row(
                          children: [
                            // Distance Adjustment Slider
                            Expanded(
                              child: Container(
                                height: 50,
                                padding: const EdgeInsets.symmetric(horizontal: 12),
                                decoration: BoxDecoration(
                                  color: Colors.black.withOpacity(0.6),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: Colors.white12),
                                ),
                                child: Row(
                                  children: [
                                    const Text('D:', style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold)),
                                    Expanded(
                                      child: Slider(
                                        min: 1.0,
                                        max: 50.0,
                                        value: _simulatedDistance,
                                        activeColor: Colors.blueAccent,
                                        inactiveColor: Colors.white24,
                                        onChanged: (val) {
                                          setState(() {
                                            _simulatedDistance = val;
                                          });
                                        },
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),

                            // Capture & Submit button
                            ElevatedButton(
                              onPressed: () {
                                Navigator.pop(context, _calculateProjectedCoordinates());
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Colors.redAccent,
                                shape: const CircleBorder(),
                                padding: const EdgeInsets.all(16),
                              ),
                              child: const Icon(Icons.check, color: Colors.white, size: 24),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          
          // Back button
          Positioned(
            top: 16,
            left: 16,
            child: SafeArea(
              child: IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.arrow_back, color: Colors.white),
                style: IconButton.styleFrom(
                  backgroundColor: Colors.black.withOpacity(0.5),
                  shape: const CircleBorder(),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _cameraController?.dispose();
    super.dispose();
  }
}
