import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:odo_mobile/api/routing_api.dart';
import 'package:odo_mobile/routing/routing_models.dart';

void main() {
  const routeJson = {
    'id': '070f8a43-92ef-4efb-9701-651d8d85c414',
    'name': 'Morning loop',
    'distanceMeters': 12345,
    'durationSeconds': 2700,
    'waypointCount': 3,
    'createdAt': '2026-12-02T08:30:00.000Z',
    'status': 'planned',
    'completedAt': null,
    'isShared': false,
    'sharedAt': null,
  };

  test('loads saved routes with bearer authentication', () async {
    final api = RoutingApi(
      client: MockClient((request) async {
        expect(request.method, 'GET');
        expect(request.url.path, '/routes/saved');
        expect(request.headers['authorization'], 'Bearer access-token');
        return http.Response(jsonEncode([routeJson]), 200);
      }),
    );

    final routes = await api.listSaved('access-token');

    expect(routes, hasLength(1));
    expect(routes.single.name, 'Morning loop');
    expect(routes.single.status, SavedRouteStatus.planned);
  });

  test('plans an approach from the rider to a route starting point', () async {
    final api = RoutingApi(
      client: MockClient((request) async {
        expect(request.method, 'POST');
        expect(request.url.path, '/routes/preview');
        expect(request.headers['authorization'], 'Bearer access-token');
        expect(jsonDecode(request.body), {
          'locations': [
            {'lat': 53.9, 'lon': 27.56},
            {'lat': 53.91, 'lon': 27.58},
          ],
          'prioritizeBikeRoutes': false,
        });
        return http.Response(
          jsonEncode({
            'distanceMeters': 1800,
            'durationSeconds': 420,
            'polylinePrecision': 6,
            'legs': [
              {
                'distanceMeters': 1800,
                'durationSeconds': 420,
                'encodedPolyline': '??A@',
                'maneuvers': <Object>[],
              },
            ],
          }),
          200,
        );
      }),
    );

    final preview = await api.preview(
      accessToken: 'access-token',
      locations: const [
        RoutePoint(latitude: 53.9, longitude: 27.56),
        RoutePoint(latitude: 53.91, longitude: 27.58),
      ],
    );

    expect(preview.distanceMeters, 1800);
    expect(preview.legs.single.encodedPolyline, '??A@');
  });

  test('updates route sharing', () async {
    final api = RoutingApi(
      client: MockClient((request) async {
        expect(request.method, 'PATCH');
        expect(
          request.url.path,
          '/routes/saved/070f8a43-92ef-4efb-9701-651d8d85c414/share',
        );
        expect(jsonDecode(request.body), {'isShared': true});
        return http.Response(jsonEncode({...routeJson, 'isShared': true}), 200);
      }),
    );

    final route = await api.setSharing(
      'access-token',
      routeJson['id']! as String,
      true,
    );

    expect(route.isShared, isTrue);
  });

  test('loads the geometry for a selected planned route', () async {
    final api = RoutingApi(
      client: MockClient((request) async {
        expect(request.method, 'GET');
        expect(
          request.url.path,
          '/routes/saved/070f8a43-92ef-4efb-9701-651d8d85c414',
        );
        return http.Response(
          jsonEncode({
            ...routeJson,
            'encodedPolylines': ['??A@'],
          }),
          200,
        );
      }),
    );

    final detail = await api.getSaved(
      'access-token',
      routeJson['id']! as String,
    );

    expect(detail.route.name, 'Morning loop');
    expect(detail.encodedPolylines, ['??A@']);
  });

  test('reads the GPX filename from content disposition', () async {
    final api = RoutingApi(
      client: MockClient((request) async {
        expect(request.method, 'POST');
        return http.Response(
          '<gpx></gpx>',
          200,
          headers: {
            'content-disposition': 'attachment; filename="morning-loop.gpx"',
          },
        );
      }),
    );

    final download = await api.exportSavedGpx(
      'access-token',
      routeJson['id']! as String,
    );

    expect(download.filename, 'morning-loop.gpx');
    expect(download.content, '<gpx></gpx>');
  });
}
