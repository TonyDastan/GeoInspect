import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import '../../../../core/database/database_provider.dart';
import '../../../../core/database/app_database.dart';
import 'package:drift/drift.dart';

class TrackState {
  final bool isRecording;
  final int pointsCount;
  final Position? lastPosition;
  final String? currentTaskId;

  TrackState({
    this.isRecording = false,
    this.pointsCount = 0,
    this.lastPosition,
    this.currentTaskId,
  });

  TrackState copyWith({
    bool? isRecording,
    int? pointsCount,
    Position? lastPosition,
    String? currentTaskId,
  }) {
    return TrackState(
      isRecording: isRecording ?? this.isRecording,
      pointsCount: pointsCount ?? this.pointsCount,
      lastPosition: lastPosition ?? this.lastPosition,
      currentTaskId: currentTaskId ?? this.currentTaskId,
    );
  }
}

class TrackNotifier extends StateNotifier<TrackState> {
  final Ref _ref;
  StreamSubscription<Position>? _positionSubscription;

  TrackNotifier(this._ref) : super(TrackState());

  // Start recording breadcrumb tracks
  Future<bool> startRecording(String? taskId) async {
    if (state.isRecording) return true;

    // Check & request GPS permissions
    bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      return false;
    }

    LocationPermission permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) {
        return false;
      }
    }

    if (permission == LocationPermission.deniedForever) {
      return false;
    }

    state = TrackState(
      isRecording: true,
      pointsCount: 0,
      currentTaskId: taskId,
    );

    // Listen to location breadcrumbs every 5 meters
    _positionSubscription = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 5, // Capture every 5 meters
      ),
    ).listen((Position position) async {
      await _logPoint(position);
    });

    return true;
  }

  // Stop recording
  Future<void> stopRecording() async {
    if (!state.isRecording) return;

    await _positionSubscription?.cancel();
    _positionSubscription = null;

    state = TrackState(
      isRecording: false,
      pointsCount: 0,
      lastPosition: null,
      currentTaskId: null,
    );
  }

  // Insert GPS point logs in Drift database
  Future<void> _logPoint(Position position) async {
    try {
      final db = _ref.read(databaseProvider);
      
      await db.into(db.localGpsPoints).insert(
        LocalGpsPointsCompanion.insert(
          taskId: Value(state.currentTaskId),
          latitude: position.latitude,
          longitude: position.longitude,
          altitude: Value(position.altitude),
          speed: Value(position.speed),
          capturedAt: DateTime.now(),
        ),
      );

      state = state.copyWith(
        pointsCount: state.pointsCount + 1,
        lastPosition: position,
      );
    } catch (e) {
      print('Failed to log GPS track point: $e');
    }
  }

  @override
  void dispose() {
    _positionSubscription?.cancel();
    super.dispose();
  }
}

final trackProvider = StateNotifierProvider<TrackNotifier, TrackState>((ref) {
  return TrackNotifier(ref);
});
