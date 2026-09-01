import 'package:drift/drift.dart';
import 'connection.dart';

part 'app_database.g.dart';

// 1. Projects Table
class Projects extends Table {
  TextColumn get id => text()();
  TextColumn get projectCode => text()();
  TextColumn get name => text()();
  TextColumn get description => text().nullable()();
  TextColumn get region => text()();
  TextColumn get status => text()();
  TextColumn get boundaryJson => text().nullable()(); // GeoJSON boundary
  DateTimeColumn get createdAt => dateTime()();
  
  @override
  Set<Column> get primaryKey => {id};
}

// 2. Assets Table (Cached or Offline Registered)
class LocalAssets extends Table {
  TextColumn get id => text()();
  TextColumn get assetCode => text()();
  TextColumn get assetTypeCode => text()();
  TextColumn get projectId => text().nullable()();
  TextColumn get name => text().nullable()();
  TextColumn get description => text().nullable()();
  
  // GPS Coords
  RealColumn get latitude => real()();
  RealColumn get longitude => real()();
  RealColumn get altitude => real().nullable()();
  
  TextColumn get status => text()();
  TextColumn get condition => text().nullable()();
  TextColumn get specificationsJson => text().nullable()();
  TextColumn get qrCodeData => text().nullable()();
  
  // Sync Status
  TextColumn get localId => text().nullable()(); // local generated UUID if offline
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  
  @override
  Set<Column> get primaryKey => {id};
}

// 3. Inspection Records Table
class LocalInspections extends Table {
  TextColumn get id => text()(); // local UUID
  TextColumn get assetId => text().nullable()();
  TextColumn get projectId => text()();
  TextColumn get taskId => text().nullable()();
  TextColumn get recordType => text()(); // asset_inspection | progress_report | registration | re_inspection
  TextColumn get title => text().nullable()();
  TextColumn get description => text().nullable()();
  TextColumn get overallCondition => text().nullable()();
  
  // Geolocation at inspection time
  RealColumn get latitude => real().nullable()();
  RealColumn get longitude => real().nullable()();
  RealColumn get altitude => real().nullable()();
  RealColumn get gpsAccuracy => real().nullable()();
  TextColumn get locationMethod => text().withDefault(const Constant('gps'))();
  
  DateTimeColumn get inspectedAt => dateTime()();
  TextColumn get status => text().withDefault(const Constant('draft'))(); // draft | submitted
  
  // Sync tracking
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  
  @override
  Set<Column> get primaryKey => {id};
}

// 4. Survey Responses Table (captures individual field values for inspection record)
class LocalSurveyResponses extends Table {
  TextColumn get id => text()();
  TextColumn get recordId => text()(); // links to LocalInspections.id
  TextColumn get fieldKey => text()();
  TextColumn get responseText => text().nullable()();
  RealColumn get responseNumber => real().nullable()();
  BoolColumn get responseBoolean => boolean().nullable()();
  TextColumn get responseJson => text().nullable()();
  
  @override
  Set<Column> get primaryKey => {id};
}

// 5. Photos Table
class LocalPhotos extends Table {
  TextColumn get id => text()();
  TextColumn get recordId => text().nullable()();
  TextColumn get assetId => text().nullable()();
  TextColumn get localFilePath => text()();
  TextColumn get photoType => text().withDefault(const Constant('general'))();
  TextColumn get caption => text().nullable()();
  
  // GPS meta
  RealColumn get latitude => real().nullable()();
  RealColumn get longitude => real().nullable()();
  DateTimeColumn get capturedAt => dateTime()();
  
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  
  @override
  Set<Column> get primaryKey => {id};
}

// 6. Voice Notes Table
class LocalVoiceNotes extends Table {
  TextColumn get id => text()();
  TextColumn get recordId => text().nullable()();
  TextColumn get localFilePath => text()();
  IntColumn get durationSeconds => integer().nullable()();
  TextColumn get transcription => text().nullable()();
  
  DateTimeColumn get recordedAt => dateTime()();
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
  DateTimeColumn get syncedAt => dateTime().nullable()();
  
  @override
  Set<Column> get primaryKey => {id};
}

// 7. GPS Track Points Table (for tracking officer route segments offline)
class LocalGpsPoints extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get taskId => text().nullable()();
  RealColumn get latitude => real()();
  RealColumn get longitude => real()();
  RealColumn get altitude => real().nullable()();
  RealColumn get speed => real().nullable()();
  DateTimeColumn get capturedAt => dateTime()();
  
  BoolColumn get isSynced => boolean().withDefault(const Constant(false))();
}

// 8. Tasks Table (Assigned Field Operations Tasks)
class LocalTasks extends Table {
  TextColumn get id => text()();
  TextColumn get projectId => text()();
  TextColumn get assignedToUserId => text()();
  TextColumn get title => text()();
  TextColumn get description => text().nullable()();
  TextColumn get taskType => text().withDefault(const Constant('inspection'))();
  TextColumn get assetId => text().nullable()();
  TextColumn get priority => text().withDefault(const Constant('normal'))();
  TextColumn get status => text().withDefault(const Constant('pending'))();
  DateTimeColumn get dueDate => dateTime().nullable()();
  TextColumn get notes => text().nullable()();
  BoolColumn get isSynced => boolean().withDefault(const Constant(true))();
  DateTimeColumn get createdAt => dateTime().withDefault(currentDateAndTime)();

  @override
  Set<Column> get primaryKey => {id};
}

@DriftDatabase(tables: [
  Projects,
  LocalAssets,
  LocalInspections,
  LocalSurveyResponses,
  LocalPhotos,
  LocalVoiceNotes,
  LocalGpsPoints,
  LocalTasks,
])
class AppDatabase extends _$AppDatabase {
  AppDatabase() : super(createDatabaseConnection());

  @override
  int get schemaVersion => 1;

  /// Wipes ALL tables — only use for full factory reset, never on logout.
  Future<void> clearDatabase() async {
    await transaction(() async {
      for (final table in allTables) {
        await delete(table).go();
      }
    });
  }

  /// Clears only server-replicated cache (Projects and Tasks).
  /// NEVER touches LocalAssets, LocalInspections, LocalPhotos,
  /// LocalVoiceNotes, LocalGpsPoints, or LocalSurveyResponses —
  /// those contain offline work that must survive logout until synced.
  Future<void> clearServerCachedData() async {
    await transaction(() async {
      await delete(projects).go();
      await delete(localTasks).go();
    });
  }
}

