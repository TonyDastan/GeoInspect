import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../auth/presentation/providers/auth_provider.dart';
import '../../../../features/sync/presentation/widgets/sync_status_widget.dart';
import '../providers/projects_provider.dart';
import 'project_details_page.dart';
import '../../../../core/database/database_provider.dart';
import '../../../sync/presentation/providers/sync_provider.dart';

class ProjectsListPage extends ConsumerStatefulWidget {
  const ProjectsListPage({super.key});

  @override
  ConsumerState<ProjectsListPage> createState() => _ProjectsListPageState();
}

class _ProjectsListPageState extends ConsumerState<ProjectsListPage> {
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  @override
  void initState() {
    super.initState();
    // Silently pull and refresh newly assigned projects on every page open.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(projectsProvider.notifier).loadProjects(sync: true);
      ref.read(syncProvider.notifier).pullOnly();
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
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

  Color _getStatusColor(String status) {
    switch (status.toLowerCase()) {
      case 'active':
        return const Color(0xFF10B981);
      case 'planning':
        return const Color(0xFF2563EB);
      case 'paused':
        return const Color(0xFFF97316);
      case 'completed':
        return const Color(0xFF0D9488);
      default:
        return const Color(0xFF64748B);
    }
  }

  Widget _buildHeaderStatCard(String label, String value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)), // Slate-200
        boxShadow: const [
          BoxShadow(
            color: Color(0x050F172A),
            blurRadius: 8,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: color, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF0F172A),
                  ),
                ),
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 11,
                    color: Color(0xFF64748B),
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<SyncStatus>(syncProvider, (previous, next) {
      if (next == SyncStatus.success) {
        ref.read(projectsProvider.notifier).loadProjects(sync: false);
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

    final projectsState = ref.watch(projectsProvider);
    final user = ref.watch(authProvider).user;

    // Filter projects based on query
    final filteredProjects = projectsState.projects.where((project) {
      final query = _searchQuery.toLowerCase();
      return project.name.toLowerCase().contains(query) ||
          project.projectCode.toLowerCase().contains(query) ||
          project.region.toLowerCase().contains(query);
    }).toList();

    final totalProjects = projectsState.projects.length;
    final activeProjects = projectsState.projects.where((p) => p.status.toLowerCase() == 'active').length;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'REA GeoInspect',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 20),
        ),
        actions: [
          const SyncStatusWidget(),
          IconButton(
            tooltip: 'Logout',
            icon: const Icon(Icons.logout),
            onPressed: () => _handleLogout(context, ref),
          ),
        ],
      ),
      // ── Prominent Sync FAB ────────────────────────────────────────────────
      floatingActionButton: Builder(builder: (ctx) {
        final syncStatus = ref.watch(syncProvider);

        final isSyncing = syncStatus == SyncStatus.syncing;
        final isOffline = syncStatus == SyncStatus.offline;
        final isSuccess = syncStatus == SyncStatus.success;

        Color fabColor = const Color(0xFFEAB308); // yellow = idle / default
        if (isOffline) fabColor = Colors.blueGrey;
        if (isSuccess) fabColor = const Color(0xFF10B981); // green

        Widget fabIcon;
        if (isSyncing) {
          fabIcon = const SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black54),
          );
        } else if (isOffline) {
          fabIcon = const Icon(Icons.wifi_off_rounded, size: 20);
        } else if (isSuccess) {
          fabIcon = const Icon(Icons.check_circle_outline, size: 20);
        } else {
          fabIcon = const Icon(Icons.sync, size: 20);
        }

        String fabLabel = 'Sync Now';
        if (isSyncing) fabLabel = 'Syncing...';
        if (isOffline) fabLabel = 'Offline';
        if (isSuccess) fabLabel = 'Synced ✓';

        return FloatingActionButton.extended(
          heroTag: 'sync_fab',
          backgroundColor: fabColor,
          foregroundColor: isOffline ? Colors.white : Colors.black,
          onPressed: isSyncing || isOffline
              ? null
              : () => ref.read(syncProvider.notifier).syncNow(),
          icon: fabIcon,
          label: Text(fabLabel,
              style: const TextStyle(fontWeight: FontWeight.bold)),
        );
      }),
      body: Column(
        children: [
          // Dashboard greeting and stats section
          Container(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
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
                          'FIELD SURVEYS & MONITORING',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFFEAB308),
                            letterSpacing: 1.2,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Hello, ${user?.fullName ?? "Officer"}',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                      ],
                    ),
                    CircleAvatar(
                      radius: 20,
                      backgroundColor: const Color(0xFFEAB308).withOpacity(0.15),
                      child: Text(
                        user?.fullName.substring(0, 1).toUpperCase() ?? 'O',
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: _buildHeaderStatCard(
                        'Total Projects',
                        totalProjects.toString(),
                        Icons.folder_outlined,
                        const Color(0xFF2563EB),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _buildHeaderStatCard(
                        'Active Work',
                        activeProjects.toString(),
                        Icons.play_circle_outline,
                        const Color(0xFF10B981),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Search Box
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
            child: Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0x050F172A),
                    blurRadius: 6,
                    offset: Offset(0, 2),
                  ),
                ],
              ),
              child: TextField(
                controller: _searchController,
                style: const TextStyle(color: Color(0xFF0F172A), fontSize: 14),
                decoration: InputDecoration(
                  hintText: 'Search projects by name, code, or region...',
                  hintStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
                  prefixIcon: const Icon(Icons.search, color: Color(0xFF64748B)),
                  suffixIcon: _searchQuery.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear, color: Color(0xFF64748B)),
                          onPressed: () {
                            _searchController.clear();
                            setState(() {
                              _searchQuery = '';
                            });
                          },
                        )
                      : null,
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: Color(0xFFEAB308), width: 1.5),
                  ),
                  contentPadding: const EdgeInsets.symmetric(vertical: 12),
                ),
                onChanged: (val) {
                  setState(() {
                    _searchQuery = val;
                  });
                },
              ),
            ),
          ),

          // Feedback alerts if offline/failed update
          if (projectsState.error != null)
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Colors.amber.shade900.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.amber.shade800.withOpacity(0.3)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.info_outline, color: Colors.amber),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      projectsState.error!,
                      style: const TextStyle(fontSize: 12, color: Colors.amber),
                    ),
                  ),
                ],
              ),
            ),

          // Project lists container
          Expanded(
            child: projectsState.isLoading && filteredProjects.isEmpty
                ? const Center(
                    child: CircularProgressIndicator(),
                  )
                : filteredProjects.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.folder_open_outlined, size: 64, color: Colors.grey),
                            const SizedBox(height: 16),
                            const Text(
                              'No projects found',
                              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                            ),
                            const SizedBox(height: 8),
                            const Text(
                              'Tap the sync icon on the top right to pull data.',
                              style: TextStyle(color: Colors.grey, fontSize: 13),
                            ),
                          ],
                        ),
                      )
                    : RefreshIndicator(
                        onRefresh: () =>
                            ref.read(projectsProvider.notifier).loadProjects(sync: true),
                        child: ListView.builder(
                          itemCount: filteredProjects.length,
                          itemBuilder: (context, index) {
                            final p = filteredProjects[index];
                            return Container(
                              margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                                boxShadow: const [
                                  BoxShadow(
                                    color: Color(0x020F172A),
                                    blurRadius: 8,
                                    offset: Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(16),
                                onTap: () {
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder: (context) => ProjectDetailsPage(project: p),
                                    ),
                                  );
                                },
                                child: Padding(
                                  padding: const EdgeInsets.all(16.0),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        children: [
                                          Expanded(
                                            child: Text(
                                              p.name,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.bold,
                                                fontSize: 15.5,
                                                color: Color(0xFF0F172A),
                                              ),
                                            ),
                                          ),
                                          const Icon(Icons.arrow_forward_ios, size: 14, color: Color(0xFF94A3B8)),
                                        ],
                                      ),
                                      const SizedBox(height: 8),
                                      Row(
                                        children: [
                                          Text(
                                            p.projectCode,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w600,
                                              color: Color(0xFF64748B),
                                              fontSize: 12.5,
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 8,
                                              vertical: 2,
                                            ),
                                            decoration: BoxDecoration(
                                              color: _getStatusColor(p.status).withOpacity(0.1),
                                              borderRadius: BorderRadius.circular(6),
                                            ),
                                            child: Text(
                                              _translateStatus(p.status),
                                              style: TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.bold,
                                                color: _getStatusColor(p.status),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 12),
                                      Row(
                                        children: [
                                          const Icon(Icons.location_on_outlined, size: 16, color: Color(0xFF94A3B8)),
                                          const SizedBox(width: 4),
                                          Text(
                                            p.region,
                                            style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                                          ),
                                          if (p.description != null && p.description!.isNotEmpty) ...[
                                            const SizedBox(width: 12),
                                            const Icon(Icons.info_outline, size: 16, color: Color(0xFF94A3B8)),
                                            const SizedBox(width: 4),
                                            Expanded(
                                              child: Text(
                                                p.description!,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                                              ),
                                            ),
                                          ],
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }

  Future<void> _handleLogout(BuildContext context, WidgetRef ref) async {
    final db = ref.read(databaseProvider);
    
    // Query counts of unsynced items
    final unsyncedAssetsCount = await (db.select(db.localAssets)..where((t) => t.isSynced.equals(false))).get().then((value) => value.length);
    final unsyncedInspectionsCount = await (db.select(db.localInspections)..where((t) => t.isSynced.equals(false))).get().then((value) => value.length);
    final unsyncedPhotosCount = await (db.select(db.localPhotos)..where((t) => t.isSynced.equals(false))).get().then((value) => value.length);
    final unsyncedVoiceNotesCount = await (db.select(db.localVoiceNotes)..where((t) => t.isSynced.equals(false))).get().then((value) => value.length);
    final unsyncedGpsPointsCount = await (db.select(db.localGpsPoints)..where((t) => t.isSynced.equals(false))).get().then((value) => value.length);

    final totalUnsynced = unsyncedAssetsCount + unsyncedInspectionsCount + unsyncedPhotosCount + unsyncedVoiceNotesCount + unsyncedGpsPointsCount;

    if (totalUnsynced > 0) {
      if (!context.mounted) return;
      final choice = await showDialog<String>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.warning_amber_rounded, color: Colors.orange),
              SizedBox(width: 8),
              Text('Unsynced Data Warning'),
            ],
          ),
          content: Text(
            'You have $totalUnsynced unsynced items (assets, reports, photos, or GPS tracks) on this device. '
            'Logging out will permanently delete all unsynced data to ensure security. '
            'Would you like to sync first, or proceed with logout?'
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, 'cancel'),
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () => Navigator.pop(ctx, 'sync'),
              style: TextButton.styleFrom(foregroundColor: Colors.green),
              child: const Text('Sync Now'),
            ),
            TextButton(
              onPressed: () => Navigator.pop(ctx, 'logout'),
              style: TextButton.styleFrom(foregroundColor: Colors.red),
              child: const Text('Log Out Anyway'),
            ),
          ],
        ),
      );

      if (choice == 'sync') {
        ref.read(syncProvider.notifier).syncNow();
      } else if (choice == 'logout') {
        ref.read(authProvider.notifier).logout();
      }
    } else {
      ref.read(authProvider.notifier).logout();
    }
  }
}
