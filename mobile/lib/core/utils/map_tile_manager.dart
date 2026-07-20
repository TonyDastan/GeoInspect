import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as p;
import '../../../core/database/app_database.dart';

class MapTileManager {
  static final Dio _dio = Dio();

  // Helper: check if offline folder has tiles
  static Future<bool> hasOfflineTiles(String projectId) async {
    try {
      final docDir = await getApplicationDocumentsDirectory();
      final projectDir = Directory(p.join(docDir.path, 'maps', projectId));
      if (!await projectDir.exists()) return false;
      
      final list = await projectDir.list(recursive: true).toList();
      return list.length > 5; // contains some tiles
    } catch (_) {
      return false;
    }
  }

  // Get local tile path
  static Future<String> getOfflineTilePath(String projectId) async {
    final docDir = await getApplicationDocumentsDirectory();
    return p.join(docDir.path, 'maps', projectId, '{z}', '{x}', '{y}.png');
  }

  // Lat/Lng projection to Slippy Map Tile coordinates (XYZ)
  static int lonToTileX(double lon, int zoom) {
    return ((lon + 180.0) / 360.0 * pow(2.0, zoom)).floor();
  }

  static int latToTileY(double lat, int zoom) {
    final latRad = lat * pi / 180.0;
    return ((1.0 - log(tan(latRad) + 1.0 / cos(latRad)) / pi) / 2.0 * pow(2.0, zoom)).floor();
  }

  // Download project area tiles (zooms 12 to 14)
  static Stream<double> downloadProjectTiles(Project project) async* {
    if (project.boundaryJson == null) {
      yield 1.0;
      return;
    }

    try {
      final geojson = jsonDecode(project.boundaryJson!);
      if (geojson['type'] != 'Polygon') {
        yield 1.0;
        return;
      }

      final coords = geojson['coordinates'][0] as List<dynamic>;
      if (coords.isEmpty) {
        yield 1.0;
        return;
      }

      // Calculate Bounding Box
      double minLng = coords[0][0].toDouble();
      double maxLng = coords[0][0].toDouble();
      double minLat = coords[0][1].toDouble();
      double maxLat = coords[0][1].toDouble();

      for (final pt in coords) {
        final lng = pt[0].toDouble();
        final lat = pt[1].toDouble();
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }

      final docDir = await getApplicationDocumentsDirectory();
      final baseDir = p.join(docDir.path, 'maps', project.id);

      // Collect all tile requests
      final List<Map<String, int>> tileRequests = [];
      for (int zoom = 12; zoom <= 14; zoom++) {
        final int minX = lonToTileX(minLng, zoom);
        final int maxX = lonToTileX(maxLng, zoom);
        // Note: Y coordinates are inverted in Mercator slippy maps
        final int maxY = latToTileY(minLat, zoom);
        final int minY = latToTileY(maxLat, zoom);

        for (int x = minX; x <= maxX; x++) {
          for (int y = minY; y <= maxY; y++) {
            tileRequests.add({'z': zoom, 'x': x, 'y': y});
          }
        }
      }

      // Max download limit to prevent lockouts / huge sizes
      final totalTiles = tileRequests.length;
      if (totalTiles == 0) {
        yield 1.0;
        return;
      }

      int downloaded = 0;
      for (final req in tileRequests) {
        final z = req['z']!;
        final x = req['x']!;
        final y = req['y']!;

        final tileUrl = 'https://tile.openstreetmap.org/$z/$x/$y.png';
        final savePath = p.join(baseDir, '$z', '$x', '$y.png');

        try {
          final file = File(savePath);
          if (!await file.exists()) {
            await file.create(recursive: true);
            await _dio.download(
              tileUrl,
              savePath,
              options: Options(headers: {'User-Agent': 'go.rea.geoinspect'}),
            );
          }
        } catch (e) {
          debugPrint('Failed to download tile: $tileUrl - $e');
        }

        downloaded++;
        yield downloaded / totalTiles;
      }
    } catch (e) {
      debugPrint('Error downloading map tiles: $e');
      yield 1.0;
    }
  }

  // Clear offline tiles for a project
  static Future<void> clearOfflineTiles(String projectId) async {
    try {
      final docDir = await getApplicationDocumentsDirectory();
      final projectDir = Directory(p.join(docDir.path, 'maps', projectId));
      if (await projectDir.exists()) {
        await projectDir.delete(recursive: true);
      }
    } catch (_) {}
  }
}
