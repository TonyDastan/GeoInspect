import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;

class ApiConstants {
  static String get baseUrl {
    if (kIsWeb) {
      return 'http://localhost:3000/v1';
    }
    if (Platform.isAndroid) {
      return 'http://10.0.2.2:3000/v1'; // Android emulator local host mapping
    }
    return 'http://localhost:3000/v1'; // Default localhost for Windows, iOS, macOS, Linux
  }

  // Auth endpoints
  static const String login = '/auth/login';
  static const String profile = '/auth/me';
  static const String refresh = '/auth/refresh';

  // Core endpoints
  static const String projects = '/projects';
  static const String assets = '/assets';
  static const String inspections = '/inspections';
  static const String photos = '/media/photos';
  static const String voiceNotes = '/media/voice-notes';
  static const String syncPush = '/sync/push';
  static const String syncPull = '/sync/pull';
  static const String tracks = '/tracks';
}
