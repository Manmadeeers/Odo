import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:odo_mobile/api/activities_api.dart';
import 'package:odo_mobile/tracking/tracking_models.dart';

void main() {
  test('uploads a completed ride with an idempotent client id', () async {
    final startedAt = DateTime.utc(2026, 12, 4, 8);
    const clientId = 'fda9c762-4b1f-48bb-9134-132f807993bf';
    final ride = CompletedRide(
      clientId: clientId,
      startedAt: startedAt,
      finishedAt: startedAt.add(const Duration(minutes: 20)),
      durationSeconds: 1200,
      distanceMeters: 5400,
      points: [
        TrackedPoint(
          latitude: 53.9,
          longitude: 27.56,
          recordedAt: startedAt,
          accuracyMeters: 4,
        ),
      ],
      isSynced: false,
    );
    final api = ActivitiesApi(
      client: MockClient((request) async {
        expect(request.method, 'POST');
        expect(request.url.path, '/activities');
        expect(request.headers['authorization'], 'Bearer access-token');
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['clientId'], clientId);
        expect(body['distanceMeters'], 5400);
        expect(body['mode'], 'ride');
        expect(body['points'], hasLength(1));
        return http.Response(
          jsonEncode({'id': 'bfb7e85f-c009-4af6-9314-c625657ef245'}),
          201,
        );
      }),
    );

    final id = await api.create('access-token', ride);

    expect(id, 'bfb7e85f-c009-4af6-9314-c625657ef245');
  });
}
