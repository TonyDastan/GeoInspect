import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/sync_provider.dart';

class SyncStatusWidget extends ConsumerWidget {
  const SyncStatusWidget({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(syncProvider);
    final notifier = ref.read(syncProvider.notifier);

    switch (status) {
      case SyncStatus.syncing:
        return const Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 14,
              height: 14,
              child: CircularProgressIndicator(
                strokeWidth: 2.0,
                color: Colors.white,
              ),
            ),
            SizedBox(width: 8),
            Text(
              'Syncing...',
              style: TextStyle(fontSize: 12, color: Colors.white70, fontWeight: FontWeight.bold),
            ),
          ],
        );

      case SyncStatus.success:
        return Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.check_circle_outline, color: Colors.greenAccent[100], size: 16),
            const SizedBox(width: 4),
            const Text(
              'Synced',
              style: TextStyle(fontSize: 12, color: Colors.white70, fontWeight: FontWeight.bold),
            ),
          ],
        );

      // ── Offline ────────────────────────────────────────────────────────────
      case SyncStatus.offline:
        return GestureDetector(
          onTap: () {
            showDialog(
              context: context,
              builder: (ctx) => AlertDialog(
                title: const Row(
                  children: [
                    Icon(Icons.wifi_off_rounded, color: Colors.blueGrey),
                    SizedBox(width: 8),
                    Text('Offline'),
                  ],
                ),
                content: const Text(
                  'Cannot reach the GeoInspect server.\n\n'
                  'Please check your internet connection and try again.',
                ),
                actions: [
                  TextButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      notifier.syncNow();
                    },
                    child: const Text('Retry'),
                  ),
                  TextButton(
                    onPressed: () => Navigator.pop(ctx),
                    child: const Text('Close'),
                  ),
                ],
              ),
            );
          },
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.wifi_off_rounded, color: Colors.blueGrey[200], size: 16),
              const SizedBox(width: 4),
              Text(
                'Offline',
                style: TextStyle(
                  fontSize: 11,
                  color: Colors.blueGrey[200],
                  decoration: TextDecoration.underline,
                ),
              ),
            ],
          ),
        );

      case SyncStatus.partial:
        return GestureDetector(
          onTap: () {
            final err = notifier.lastError ?? 'Some items failed to sync.';
            showDialog(
              context: context,
              builder: (ctx) => AlertDialog(
                title: const Row(
                  children: [
                    Icon(Icons.warning_amber_rounded, color: Colors.orange),
                    SizedBox(width: 8),
                    Text('Partial Sync'),
                  ],
                ),
                content: SingleChildScrollView(
                  child: Text(
                    err,
                    style: const TextStyle(fontSize: 13),
                  ),
                ),
                actions: [
                  TextButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      notifier.syncNow();
                    },
                    child: const Text('Retry'),
                  ),
                  TextButton(
                    onPressed: () => Navigator.pop(ctx),
                    child: const Text('Close'),
                  ),
                ],
              ),
            );
          },
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.warning_amber_rounded, color: Colors.orangeAccent, size: 16),
              const SizedBox(width: 4),
              Text(
                'Partial. Tap for details.',
                style: TextStyle(fontSize: 11, color: Colors.orangeAccent[100], decoration: TextDecoration.underline),
              ),
            ],
          ),
        );

      case SyncStatus.error:
        return GestureDetector(
          onTap: () {
            final err = notifier.lastError ?? 'Unknown error.';
            showDialog(
              context: context,
              builder: (ctx) => AlertDialog(
                title: const Row(
                  children: [
                    Icon(Icons.error_outline, color: Colors.red),
                    SizedBox(width: 8),
                    Text('Sync Failed'),
                  ],
                ),
                content: SingleChildScrollView(
                  child: Text(
                    err,
                    style: const TextStyle(fontSize: 13),
                  ),
                ),
                actions: [
                  TextButton(
                    onPressed: () {
                      Navigator.pop(ctx);
                      notifier.syncNow();
                    },
                    style: TextButton.styleFrom(foregroundColor: Colors.red),
                    child: const Text('Retry'),
                  ),
                  TextButton(
                    onPressed: () => Navigator.pop(ctx),
                    child: const Text('Close'),
                  ),
                ],
              ),
            );
          },
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, color: Colors.redAccent, size: 16),
              const SizedBox(width: 4),
              Text(
                'Failed. Tap for details.',
                style: TextStyle(fontSize: 11, color: Colors.redAccent[100], decoration: TextDecoration.underline),
              ),
            ],
          ),
        );

      case SyncStatus.idle:
        return IconButton(
          tooltip: 'Sync Data',
          onPressed: () => ref.read(syncProvider.notifier).syncNow(),
          icon: const Icon(
            Icons.sync,
            color: Colors.white,
            size: 22,
          ),
        );
    }
  }
}
