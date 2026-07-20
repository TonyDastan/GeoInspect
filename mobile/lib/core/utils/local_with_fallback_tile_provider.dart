import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';

/// A TileProvider that tries to load tiles from the local file system first.
/// If a tile file is missing or unreadable, it silently falls back to
/// fetching from OpenStreetMap online. If that also fails (e.g. offline),
/// the tile is simply skipped — no crash, no log spam.
class LocalWithFallbackTileProvider extends TileProvider {
  final String localPathTemplate;
  final String onlineUrlTemplate;
  final Dio _dio = Dio(BaseOptions(
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 10),
  ));

  LocalWithFallbackTileProvider({
    required this.localPathTemplate,
    this.onlineUrlTemplate = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  });

  String _resolve(String template, TileCoordinates coords) {
    return template
        .replaceAll('{z}', coords.z.toString())
        .replaceAll('{x}', coords.x.toString())
        .replaceAll('{y}', coords.y.toString());
  }

  @override
  ImageProvider getImage(TileCoordinates coordinates, TileLayer options) {
    return _FallbackImageProvider(
      localPath: _resolve(localPathTemplate, coordinates),
      onlineUrl: _resolve(onlineUrlTemplate, coordinates),
      dio: _dio,
    );
  }

  @override
  void dispose() {
    _dio.close();
    super.dispose();
  }
}

/// ImageProvider that loads from local file first, then OSM network.
/// If both fail, silently throws so flutter_map skips the tile cleanly.
class _FallbackImageProvider extends ImageProvider<_FallbackImageProvider> {
  final String localPath;
  final String onlineUrl;
  final Dio dio;

  const _FallbackImageProvider({
    required this.localPath,
    required this.onlineUrl,
    required this.dio,
  });

  @override
  Future<_FallbackImageProvider> obtainKey(ImageConfiguration configuration) {
    return Future.value(this);
  }

  @override
  ImageStreamCompleter loadImage(
      _FallbackImageProvider key, ImageDecoderCallback decode) {
    return MultiFrameImageStreamCompleter(
      codec: _loadCodec(decode),
      scale: 1.0,
    );
  }

  Future<ui.Codec> _loadCodec(ImageDecoderCallback decode) async {
    // 1. Try local file ─────────────────────────────────────────────────────
    try {
      final file = File(localPath);
      if (await file.exists()) {
        final bytes = await file.readAsBytes();
        if (bytes.length > 8) {
          // Quick sanity-check: PNG magic bytes or JPEG SOI
          final isPng = bytes[0] == 0x89 && bytes[1] == 0x50;
          final isJpeg = bytes[0] == 0xFF && bytes[1] == 0xD8;
          if (isPng || isJpeg) {
            final buffer = await ui.ImmutableBuffer.fromUint8List(bytes);
            return decode(buffer);
          }
        }
      }
    } catch (_) {
      // File missing, unreadable, or corrupt — fall through silently
    }

    // 2. Fall back to OSM network ────────────────────────────────────────────
    try {
      final response = await dio.get<List<int>>(
        onlineUrl,
        options: Options(
          responseType: ResponseType.bytes,
          headers: {'User-Agent': 'go.rea.geoinspect/1.0'},
        ),
      );
      if (response.statusCode == 200 &&
          response.data != null &&
          response.data!.isNotEmpty) {
        final buffer = await ui.ImmutableBuffer.fromUint8List(
            Uint8List.fromList(response.data!));
        return decode(buffer);
      }
    } catch (_) {
      // Network failed — fall through
    }

    // 3. Both failed: throw so flutter_map skips this tile silently.
    //    This avoids any Codec/image decode error from bad fallback bytes.
    throw Exception('Tile unavailable: $localPath');
  }

  @override
  bool operator ==(Object other) =>
      other is _FallbackImageProvider && other.localPath == localPath;

  @override
  int get hashCode => localPath.hashCode;
}
