import 'package:flutter/foundation.dart' show debugPrint;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/database/database_provider.dart';
import '../../data/sources/sync_manager.dart';

enum SyncStatus { idle, syncing, success, offline, partial, error }

class SyncState {
  final SyncStatus status;
  final String? errorMessage;

  const SyncState({required this.status, this.errorMessage});
}

class SyncNotifier extends StateNotifier<SyncStatus> {
  final Ref _ref;
  String? lastError;

  SyncNotifier(this._ref) : super(SyncStatus.idle);

  Future<void> syncNow() async {
    if (state == SyncStatus.syncing) return;

    state = SyncStatus.syncing;
    lastError = null;

    try {
      final db = _ref.read(databaseProvider);
      final syncManager = SyncManager(db);
      await syncManager.runSyncCycle();
      state = SyncStatus.success;

      // Return to idle after a few seconds
      Future.delayed(const Duration(seconds: 4), () {
        if (state == SyncStatus.success) state = SyncStatus.idle;
      });
    } catch (e) {
      final msg = e.toString();
      lastError = msg;

      // Distinguish error types for better UX
      final isOffline = msg.contains('Cannot reach') ||
          msg.contains('timed out') ||
          msg.contains('SocketException') ||
          msg.contains('connection refused') ||
          msg.contains('Network is unreachable');

      final isSessionExpired = msg.contains('SESSION_EXPIRED') ||
          msg.contains('session has expired');

      if (isSessionExpired) {
        lastError = 'Your session has expired.\nPlease log out and log in again to continue syncing.';
        state = SyncStatus.error;
      } else if (isOffline) {
        state = SyncStatus.offline;
      } else {
        state = SyncStatus.error;
      }

      Future.delayed(const Duration(seconds: 8), () {
        if (state == SyncStatus.offline || state == SyncStatus.error) {
          state = SyncStatus.idle;
        }
      });
    }
  }

  /// Silent background pull — fetches newly assigned projects without
  /// showing a sync spinner. Errors are swallowed (no UI disruption).
  Future<void> pullOnly() async {
    if (state == SyncStatus.syncing) return;
    try {
      final db = _ref.read(databaseProvider);
      final syncManager = SyncManager(db);
      await syncManager.pullProjectsNow();
    } catch (e) {
      // Silent — don't disrupt the UI for a background pull failure
      debugPrint('Background pull error (silent): $e');
    }
  }
}

final syncProvider = StateNotifierProvider<SyncNotifier, SyncStatus>((ref) {
  return SyncNotifier(ref);
});
