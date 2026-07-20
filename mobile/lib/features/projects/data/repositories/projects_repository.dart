import 'dart:convert';
import 'package:dio/dio.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/constants/api_constants.dart';
import 'package:drift/drift.dart';

class ProjectsRepository {
  final AppDatabase _db;
  final Dio _dio = DioClient().dio;

  ProjectsRepository(this._db);

  // Load from local SQLite database
  Future<List<Project>> getLocalProjects() async {
    return _db.select(_db.projects).get();
  }

  // Fetch from backend and save/sync locally (offline-first pattern)
  Future<List<Project>> syncProjects() async {
    try {
      final response = await _dio.get('${ApiConstants.projects}/assigned');
      final List<dynamic> data = response.data;
      
      final List<ProjectsCompanion> companions = data.map((json) {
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

      // Batch insert or replace to local DB
      await _db.batch((batch) {
        batch.insertAll(
          _db.projects,
          companions,
          mode: InsertMode.insertOrReplace,
        );
      });

      // Delete any local projects that are no longer assigned on the server
      final List<String> serverProjectIds = data.map((json) => json['id'] as String).toList();
      if (serverProjectIds.isNotEmpty) {
        await (_db.delete(_db.projects)..where((t) => t.id.isNotIn(serverProjectIds))).go();
      } else {
        await _db.delete(_db.projects).go();
      }

      return getLocalProjects();
    } catch (e) {
      // Offline fallback: return whatever we already have cached locally
      return getLocalProjects();
    }
  }
}
