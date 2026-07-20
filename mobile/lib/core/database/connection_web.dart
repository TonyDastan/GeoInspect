import 'package:drift/drift.dart';
import 'package:drift/web.dart';

QueryExecutor createDatabaseConnection() {
  return WebDatabase('geoinspect_pro');
}
