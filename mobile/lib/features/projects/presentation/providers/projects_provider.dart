import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/database/app_database.dart';
import '../../../../core/database/database_provider.dart';
import '../../data/repositories/projects_repository.dart';

final projectsRepositoryProvider = Provider<ProjectsRepository>((ref) {
  final db = ref.watch(databaseProvider);
  return ProjectsRepository(db);
});

class ProjectsState {
  final List<Project> projects;
  final bool isLoading;
  final String? error;

  ProjectsState({
    required this.projects,
    this.isLoading = false,
    this.error,
  });

  ProjectsState copyWith({
    List<Project>? projects,
    bool? isLoading,
    String? error,
  }) {
    return ProjectsState(
      projects: projects ?? this.projects,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

class ProjectsNotifier extends StateNotifier<ProjectsState> {
  final ProjectsRepository _repository;

  ProjectsNotifier(this._repository) : super(ProjectsState(projects: [])) {
    loadProjects(sync: true);
  }

  Future<void> loadProjects({bool sync = false}) async {
    state = state.copyWith(isLoading: true);
    
    // Show cached projects immediately
    final localProjs = await _repository.getLocalProjects();
    state = ProjectsState(projects: localProjs, isLoading: sync);

    if (sync) {
      try {
        final syncedProjs = await _repository.syncProjects();
        state = ProjectsState(projects: syncedProjs, isLoading: false);
      } catch (e) {
        state = ProjectsState(
          projects: localProjs,
          isLoading: false,
           error: 'Failed to update projects. Using offline cached data.',
         );
       }
    }
  }
}

final projectsProvider = StateNotifierProvider<ProjectsNotifier, ProjectsState>((ref) {
  final repo = ref.watch(projectsRepositoryProvider);
  return ProjectsNotifier(repo);
});
