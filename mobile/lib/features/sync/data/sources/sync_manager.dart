import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:drift/drift.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path/path.dart' as p;
import '../../../../core/constants/api_constants.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/network/dio_client.dart';

class SyncManager {
  final AppDatabase _db;
  final Dio _dio = DioClient().dio;
  final _secureStorage = const FlutterSecureStorage();

  SyncManager(this._db);

  // ── Connectivity check ───────────────────────────────────────────────────
  /// Checks real connectivity by looking up a public DNS host AND by
  /// making a quick HTTP call to the backend. Throws a user-friendly
  /// exception if either fails so sync is aborted cleanly.
  Future<void> _assertServerReachable() async {
    // Step 1: Check for internet/network access via DNS
    try {
      final result = await InternetAddress.lookup('connectivitycheck.gstatic.com')
          .timeout(const Duration(seconds: 5));
      if (result.isEmpty || result[0].rawAddress.isEmpty) {
        throw const SocketException('No internet');
      }
    } on SocketException {
      throw Exception(
        'No internet connection. '
        'Your data is saved offline and will sync automatically when you reconnect.',
      );
    } on TimeoutException {
      throw Exception(
        'Network timeout. '
        'Please check your internet connection and try again.',
      );
    }

    // Step 2: Check if our backend server is reachable
    try {
      await Dio(BaseOptions(
        baseUrl: ApiConstants.baseUrl,
        connectTimeout: const Duration(seconds: 8),
        receiveTimeout: const Duration(seconds: 8),
      )).get('/auth/me',
          options: Options(
            headers: {'Authorization': 'Bearer ping'},
            validateStatus: (s) => s != null && s < 500, // 401 is fine — server is up
          ));
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionError ||
          e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.unknown) {
        throw Exception(
          'Cannot reach the GeoInspect server. '
          'Please check your connection and try again.',
        );
      }
      // Any HTTP response (401, 404, etc.) means the server is UP → continue
    }
  }

  // Core Sync sequence: connectivity check → uploads → pull ─────────────────
  Future<void> runSyncCycle() async {
    debugPrint('=== Starting GeoInspect sync cycle ===');

    // 0. Verify server is reachable before doing anything
    await _assertServerReachable();

    // 1. Upload unsynced photos
    await _uploadUnsyncedPhotos();

    // 2. Upload unsynced voice notes
    await _uploadUnsyncedVoiceNotes();

    // 3. Batch push unsynced metadata (Assets & Inspections)
    await _pushUnsyncedMetadata();

    // 3.5. Upload unsynced GPS tracks
    await _uploadUnsyncedTracks();

    // 4. Delta pull updates (Projects, AssetTypes, Forms)
    await _pullServerDeltas();

    debugPrint('=== GeoInspect sync cycle completed ===');
  }

  /// Lightweight pull-only refresh — used on app start so newly assigned
  /// projects appear immediately without triggering a full upload cycle.
  Future<void> pullProjectsNow() async {
    await _assertServerReachable();
    debugPrint('🔄 Background project pull started.');
    await _pullServerDeltas();
    debugPrint('🔄 Background project pull complete.');
  }

  // Upload individual photo files to MinIO and mark them synced in Drift
  Future<void> _uploadUnsyncedPhotos() async {
    final unsyncedPhotos = await (_db.select(_db.localPhotos)
          ..where((t) => t.isSynced.equals(false)))
        .get();

    for (final photo in unsyncedPhotos) {
      final file = File(photo.localFilePath);
      if (!await file.exists()) {
        debugPrint('Photo file not found locally: ${photo.localFilePath}');
        continue;
      }

      try {
        final formData = FormData.fromMap({
          'file': await MultipartFile.fromFile(
            photo.localFilePath,
            filename: p.basename(photo.localFilePath),
          ),
          'recordId': photo.recordId,
          'assetId': photo.assetId,
          'photoType': photo.photoType,
          'caption': photo.caption,
          'latitude': photo.latitude?.toString(),
          'longitude': photo.longitude?.toString(),
          'capturedAt': photo.capturedAt.toIso8601String(),
          'localId': photo.id,
        });

        final response = await _dio.post('/media/upload/photo', data: formData);

        if (response.statusCode == 200 || response.statusCode == 201) {
          await (_db.update(_db.localPhotos)..where((t) => t.id.equals(photo.id))).write(
            LocalPhotosCompanion(
              isSynced: const Value(true),
              syncedAt: Value(DateTime.now()),
            ),
          );
          debugPrint('Photo ${photo.id} uploaded and synced.');
        }
      } catch (e) {
        debugPrint('Failed to upload photo ${photo.id}: ${_formatError(e)}');
        // Continue — other files still upload
      }
    }
  }

  // Upload individual voice note files to MinIO and mark them synced in Drift
  Future<void> _uploadUnsyncedVoiceNotes() async {
    final unsyncedVoiceNotes = await (_db.select(_db.localVoiceNotes)
          ..where((t) => t.isSynced.equals(false)))
        .get();

    for (final vn in unsyncedVoiceNotes) {
      final file = File(vn.localFilePath);
      if (!await file.exists()) {
        debugPrint('Voice note file not found locally: ${vn.localFilePath}');
        continue;
      }

      try {
        final formData = FormData.fromMap({
          'file': await MultipartFile.fromFile(
            vn.localFilePath,
            filename: p.basename(vn.localFilePath),
          ),
          'recordId': vn.recordId,
          'durationSeconds': vn.durationSeconds?.toString(),
          'transcription': vn.transcription,
          'localId': vn.id,
        });

        final response = await _dio.post('/media/upload/voice-note', data: formData);

        if (response.statusCode == 200 || response.statusCode == 201) {
          await (_db.update(_db.localVoiceNotes)..where((t) => t.id.equals(vn.id))).write(
            LocalVoiceNotesCompanion(
              isSynced: const Value(true),
              syncedAt: Value(DateTime.now()),
            ),
          );
          debugPrint('Voice note ${vn.id} uploaded and synced.');
        }
      } catch (e) {
        debugPrint('Failed to upload voice note ${vn.id}: ${_formatError(e)}');
      }
    }
  }

  // Push local assets and inspections to server
  Future<void> _pushUnsyncedMetadata() async {
    final unsyncedAssets = await (_db.select(_db.localAssets)
          ..where((t) => t.isSynced.equals(false)))
        .get();

    final unsyncedInspections = await (_db.select(_db.localInspections)
          ..where((t) => t.isSynced.equals(false)))
        .get();

    if (unsyncedAssets.isEmpty && unsyncedInspections.isEmpty) {
      debugPrint('No metadata to push.');
      return;
    }

    debugPrint('Pushing ${unsyncedAssets.length} assets and ${unsyncedInspections.length} inspections...');

    // Map assets to payload
    final assetsPayload = unsyncedAssets.map((asset) => {
      'localId': asset.id,
      'assetCode': asset.assetCode,
      'assetTypeCode': asset.assetTypeCode,
      'projectId': asset.projectId,
      'name': asset.name,
      'description': asset.description,
      'latitude': asset.latitude,
      'longitude': asset.longitude,
      'altitude': asset.altitude,
      'status': asset.status,
      'condition': asset.condition,
      'qrCodeData': asset.qrCodeData,
    }).toList();

    // Map inspections (with responses) to payload
    final List<Map<String, dynamic>> inspectionsList = [];
    for (final inspection in unsyncedInspections) {
      final responses = await (_db.select(_db.localSurveyResponses)
            ..where((t) => t.recordId.equals(inspection.id)))
          .get();

      final responsesPayload = responses.map((resp) => {
        'fieldKey': resp.fieldKey,
        'responseText': resp.responseText,
        'responseNumber': resp.responseNumber,
        'responseBoolean': resp.responseBoolean,
      }).toList();

      inspectionsList.add({
        'localId': inspection.id,
        'assetId': inspection.assetId,
        'projectId': inspection.projectId,
        'taskId': inspection.taskId,
        'recordType': inspection.recordType,
        'title': inspection.title,
        'description': inspection.description,
        'overallCondition': inspection.overallCondition,
        'latitude': inspection.latitude,
        'longitude': inspection.longitude,
        'altitude': inspection.altitude,
        'gpsAccuracy': inspection.gpsAccuracy,
        'locationMethod': inspection.locationMethod,
        'inspectedAt': inspection.inspectedAt.toIso8601String(),
        'responses': responsesPayload,
      });
    }

    final batchPayload = {
      'assets': assetsPayload,
      'inspections': inspectionsList,
    };

    try {
      final response = await _dio.post(ApiConstants.syncPush, data: batchPayload);

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = response.data as Map<String, dynamic>?;
        final serverSyncedAssets = data?['assetsSynced'] ?? 0;
        final serverSyncedInspections = data?['inspectionsSynced'] ?? 0;

        debugPrint('Server synced: $serverSyncedAssets assets, $serverSyncedInspections inspections.');

        // Mark all assets as synced
        for (final asset in unsyncedAssets) {
          await (_db.update(_db.localAssets)..where((t) => t.id.equals(asset.id))).write(
            LocalAssetsCompanion(
              isSynced: const Value(true),
              syncedAt: Value(DateTime.now()),
            ),
          );
        }

        // Mark all inspections as synced
        for (final ins in unsyncedInspections) {
          await (_db.update(_db.localInspections)..where((t) => t.id.equals(ins.id))).write(
            LocalInspectionsCompanion(
              isSynced: const Value(true),
              syncedAt: Value(DateTime.now()),
              status: const Value('submitted'),
            ),
          );
        }
        debugPrint('Marked ${unsyncedAssets.length} assets and ${unsyncedInspections.length} inspections as synced locally.');
      } else {
        debugPrint('Sync push returned unexpected status: ${response.statusCode}. Body: ${response.data}');
        throw Exception('Sync push failed with status ${response.statusCode}');
      }
    } on DioException catch (e) {
      // Log the full server error so we can diagnose
      final statusCode = e.response?.statusCode;
      final responseBody = e.response?.data;
      debugPrint('❌ Sync push DioException — Status: $statusCode');
      debugPrint('❌ Server error body: ${jsonEncode(responseBody)}');
      debugPrint('❌ Error message: ${e.message}');
      rethrow; // propagate so syncProvider sets error state
    } catch (e) {
      debugPrint('❌ Sync push unexpected error: $e');
      rethrow;
    }
  }

  // Pull delta updates from backend since lastSyncedAt
  Future<void> _pullServerDeltas() async {
    try {
      final lastSyncedStr = await _secureStorage.read(key: 'last_synced_at');
      final queryParams = lastSyncedStr != null ? {'lastSyncedAt': lastSyncedStr} : null;

      final response = await _dio.get(ApiConstants.syncPull, queryParameters: queryParams);

      if (response.statusCode == 200) {
        final data = response.data;
        final projectsData = (data['projects'] as List<dynamic>?) ?? [];
        final assetsData = (data['assets'] as List<dynamic>?) ?? [];
        final tasksData = (data['tasks'] as List<dynamic>?) ?? [];

        // 1. Map pulled projects to Drift projects companions
        final List<ProjectsCompanion> projectCompanions = projectsData.map((json) {
          String? boundaryJsonStr;
          if (json['boundary'] != null) {
            boundaryJsonStr = jsonEncode(json['boundary']);
          }
          return ProjectsCompanion(
            id: Value(json['id']),
            projectCode: Value(json['projectCode']),
            name: Value(json['name']),
            description: Value(json['description']),
            region: Value(json['region']),
            status: Value(json['status']),
            boundaryJson: Value(boundaryJsonStr),
            createdAt: Value(DateTime.parse(json['createdAt'] ?? DateTime.now().toIso8601String())),
          );
        }).toList();

        // 2. Map pulled assets (Poles, Transformers, etc.) to Drift LocalAssets
        final List<LocalAssetsCompanion> assetCompanions = assetsData.map((json) {
          String? specsJson;
          if (json['specifications'] != null) {
            specsJson = jsonEncode(json['specifications']);
          }
          return LocalAssetsCompanion(
            id: Value(json['id']),
            assetCode: Value(json['assetCode'] ?? ''),
            assetTypeCode: Value(json['assetTypeCode'] ?? 'POLE'),
            projectId: Value(json['projectId']),
            name: Value(json['name']),
            description: Value(json['description']),
            latitude: Value((json['latitude'] as num?)?.toDouble() ?? 0.0),
            longitude: Value((json['longitude'] as num?)?.toDouble() ?? 0.0),
            altitude: Value((json['altitude'] as num?)?.toDouble()),
            status: Value(json['status'] ?? 'active'),
            condition: Value(json['condition'] ?? 'good'),
            specificationsJson: Value(specsJson),
            qrCodeData: Value(json['qrCodeData']),
            isSynced: const Value(true),
            syncedAt: Value(DateTime.now()),
          );
        }).toList();

        // 3. Map pulled tasks to Drift LocalTasks
        final List<LocalTasksCompanion> taskCompanions = tasksData.map((json) {
          return LocalTasksCompanion(
            id: Value(json['id']),
            projectId: Value(json['projectId'] ?? ''),
            assignedToUserId: Value(json['assignedToUserId'] ?? ''),
            title: Value(json['title'] ?? 'Task'),
            description: Value(json['description']),
            taskType: Value(json['taskType'] ?? 'inspection'),
            assetId: Value(json['assetId']),
            priority: Value(json['priority'] ?? 'normal'),
            status: Value(json['status'] ?? 'pending'),
            dueDate: Value(json['dueDate'] != null ? DateTime.tryParse(json['dueDate']) : null),
            notes: Value(json['notes']),
            isSynced: const Value(true),
            createdAt: Value(DateTime.tryParse(json['createdAt'] ?? '') ?? DateTime.now()),
          );
        }).toList();

        // Write to SQLite inside batch
        await _db.batch((batch) {
          if (projectCompanions.isNotEmpty) {
            batch.insertAll(
              _db.projects,
              projectCompanions,
              mode: InsertMode.insertOrReplace,
            );
          }
          if (assetCompanions.isNotEmpty) {
            batch.insertAll(
              _db.localAssets,
              assetCompanions,
              mode: InsertMode.insertOrReplace,
            );
          }
          if (taskCompanions.isNotEmpty) {
            batch.insertAll(
              _db.localTasks,
              taskCompanions,
              mode: InsertMode.insertOrReplace,
            );
          }
        });

        // Save last synced timestamp in secure storage
        await _secureStorage.write(
          key: 'last_synced_at',
          value: DateTime.now().toIso8601String(),
        );
        debugPrint('Delta pull completed. Received ${projectsData.length} projects, ${assetsData.length} assets, ${tasksData.length} tasks.');
      }
    } on DioException catch (e) {
      debugPrint('❌ Pull delta DioException — Status: ${e.response?.statusCode}');
      debugPrint('❌ Pull error body: ${jsonEncode(e.response?.data)}');
      rethrow;
    }
  }


  // Upload unsynced GPS points, grouped as tracks
  Future<void> _uploadUnsyncedTracks() async {
    try {
      final unsyncedPoints = await (_db.select(_db.localGpsPoints)
            ..where((t) => t.isSynced.equals(false))
            ..orderBy([(t) => OrderingTerm(expression: t.capturedAt, mode: OrderingMode.asc)]))
          .get();

      if (unsyncedPoints.isEmpty) {
        debugPrint('No GPS track points to push.');
        return;
      }

      final Map<String?, List<LocalGpsPoint>> groups = {};
      for (final pt in unsyncedPoints) {
        final key = pt.taskId;
        groups.putIfAbsent(key, () => []).add(pt);
      }

      for (final entry in groups.entries) {
        final projectId = entry.key;
        final points = entry.value;

        if (points.isEmpty) continue;

        try {
          final startedAt = points.first.capturedAt.toIso8601String();
          final endedAt = points.last.capturedAt.toIso8601String();

          final pointsPayload = points.map((pt) => {
            'latitude': pt.latitude,
            'longitude': pt.longitude,
            'altitude': pt.altitude,
            'speed': pt.speed,
            'capturedAt': pt.capturedAt.toIso8601String(),
          }).toList();

          final payload = {
            'projectId': projectId,
            'startedAt': startedAt,
            'endedAt': endedAt,
            'points': pointsPayload,
          };

          final response = await _dio.post(ApiConstants.tracks, data: payload);
          if (response.statusCode == 200 || response.statusCode == 201) {
            final pointIds = points.map((p) => p.id).toList();
            await (_db.update(_db.localGpsPoints)
                  ..where((t) => t.id.isIn(pointIds)))
                .write(
              const LocalGpsPointsCompanion(
                isSynced: Value(true),
              ),
            );
            debugPrint('Synced GPS track group for project $projectId with ${points.length} points.');
          }
        } catch (e) {
          debugPrint('Failed to sync GPS track group for $projectId: ${_formatError(e)}');
        }
      }
    } catch (e) {
      debugPrint('Failed to sync GPS tracks: ${_formatError(e)}');
    }
  }

  /// Formats a DioException or generic error into a readable debug string
  String _formatError(Object e) {
    if (e is DioException) {
      final status = e.response?.statusCode;
      final body = e.response?.data;
      return 'DioException [Status: $status, Body: ${jsonEncode(body)}, Msg: ${e.message}]';
    }
    return e.toString();
  }
}
