import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/profile/profile_formatters.dart';
import 'package:odo_mobile/routing/routing_models.dart';

void main() {
  group('profile formatters', () {
    test('formats route distance for meters and kilometers', () {
      expect(formatDistance(850), '850 m');
      expect(formatDistance(1250), '1.3 km');
      expect(formatDistance(120000), '120 km');
    });

    test('formats route duration', () {
      expect(formatDuration(90), '1 min');
      expect(formatDuration(3600), '1 h');
      expect(formatDuration(5430), '1 h 30 min');
    });
  });

  test('parses a saved route summary', () {
    final route = SavedRoute.fromJson({
      'id': '070f8a43-92ef-4efb-9701-651d8d85c414',
      'name': 'Morning loop',
      'distanceMeters': 12345,
      'durationSeconds': 2700,
      'waypointCount': 3,
      'createdAt': '2026-12-02T08:30:00.000Z',
      'status': 'completed',
      'completedAt': '2026-12-02T10:00:00.000Z',
      'isShared': true,
      'sharedAt': '2026-12-02T09:00:00.000Z',
    });

    expect(route.name, 'Morning loop');
    expect(route.distanceMeters, 12345);
    expect(route.isShared, isTrue);
    expect(route.sharedAt, DateTime.utc(2026, 12, 2, 9));
    expect(route.status, SavedRouteStatus.completed);
    expect(route.completedAt, DateTime.utc(2026, 12, 2, 10));
  });
}
