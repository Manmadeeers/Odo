import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/routing/routing_models.dart';
import 'package:odo_mobile/tracking/tracking_models.dart';

void main() {
  final startedAt = DateTime.utc(2026, 12, 4, 8);

  TrackedPoint point(double latitude, double longitude, int seconds) {
    return TrackedPoint(
      latitude: latitude,
      longitude: longitude,
      recordedAt: startedAt.add(Duration(seconds: seconds)),
      accuracyMeters: 4,
      headingDegrees: 87,
    );
  }

  test('accumulates route distance and excludes paused time', () {
    var draft = RideDraft.start(clientId: 'client', now: startedAt);
    draft = draft.addPoint(point(53.9000, 27.5600, 0));
    draft = draft.addPoint(point(53.9010, 27.5600, 60));
    draft = draft.pause(startedAt.add(const Duration(minutes: 2)));

    expect(draft.distanceMeters, closeTo(111.2, 1));
    expect(draft.elapsedSeconds(startedAt.add(const Duration(hours: 1))), 120);

    draft = draft.resume(startedAt.add(const Duration(hours: 1)));
    expect(
      draft.elapsedSeconds(
        startedAt.add(const Duration(hours: 1, seconds: 30)),
      ),
      150,
    );
  });

  test('round-trips an active ride through JSON', () {
    final draft = RideDraft.start(
      clientId: 'fda9c762-4b1f-48bb-9134-132f807993bf',
      now: startedAt,
      plannedRouteId: '67e45f89-a530-4904-b18d-68ca0edfb090',
      plannedRouteName: 'River loop',
      approachPoints: const [
        RoutePoint(latitude: 53.89, longitude: 27.55),
        RoutePoint(latitude: 53.9, longitude: 27.56),
      ],
    ).addPoint(point(53.9, 27.56, 0));

    final restored = RideDraft.fromJson(draft.toJson());

    expect(restored.clientId, draft.clientId);
    expect(restored.plannedRouteName, 'River loop');
    expect(restored.points, hasLength(1));
    expect(restored.points.single.headingDegrees, 87);
    expect(restored.approachPoints, hasLength(2));
    expect(restored.approachPoints.first.latitude, 53.89);
    expect(restored.mode, RideMode.ride);
  });

  test('preserves territory mode in active and completed rides', () {
    final draft = RideDraft.start(
      clientId: 'fda9c762-4b1f-48bb-9134-132f807993bf',
      now: startedAt,
      mode: RideMode.territory,
    ).addPoint(point(53.9, 27.56, 0));

    final restored = RideDraft.fromJson(draft.toJson());
    final completed = restored.finish(
      startedAt.add(const Duration(minutes: 5)),
    );
    final completedRestored = CompletedRide.fromJson(completed.toJson());

    expect(restored.mode, RideMode.territory);
    expect(completedRestored.mode, RideMode.territory);
  });

  test('records a fresh finish point without adding artificial distance', () {
    final firstPoint = point(53.9, 27.56, 0);
    final finishPoint = point(53.91, 27.58, 120);
    final draft = RideDraft.start(
      clientId: 'fda9c762-4b1f-48bb-9134-132f807993bf',
      now: startedAt,
    ).addPoint(firstPoint);

    final ride = draft.finish(
      startedAt.add(const Duration(minutes: 2)),
      finalPoint: finishPoint,
    );

    expect(ride.points, [firstPoint, finishPoint]);
    expect(ride.distanceMeters, 0);
  });
}
