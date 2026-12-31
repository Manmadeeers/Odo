import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:latlong2/latlong.dart';
import 'package:odo_mobile/api/api_exception.dart';
import 'package:odo_mobile/api/territories_api.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/screens/territories_view.dart';

const capture = {
  'ownerName': 'Иван',
  'isOwn': false,
  'color': '#23653d',
  'areaSquareMeters': 25000,
  'capturedAt': '2026-12-20T14:00:00Z',
  'coordinates': [
    [27.55, 53.90],
    [27.56, 53.90],
    [27.56, 53.91],
    [27.55, 53.91],
    [27.55, 53.90],
  ],
};

Widget view(Future<List<Territory>> Function() load) => LocaleControllerScope(
  controller: LocaleController(),
  child: MaterialApp(
    home: Scaffold(body: TerritoriesView(load: load)),
  ),
);

void main() {
  test(
    'requests authenticated map data and converts longitude-first points',
    () async {
      final zones = await http.runWithClient(
        () => TerritoriesApi.list('token'),
        () => MockClient((request) async {
          expect(request.method, 'GET');
          expect(request.url.path, '/territories');
          expect(request.headers['authorization'], 'Bearer token');
          return http.Response.bytes(
            utf8.encode(
              jsonEncode({
                'territories': [capture],
              }),
            ),
            200,
          );
        }),
      );
      expect(
        zones.single.polygons.single.outer.first,
        const LatLng(53.9, 27.55),
      );
      expect(zones.single.color, const Color(0xff23653d));
      expect(zones.single.ownerName, 'Иван');
      expect(zones.single.capturedAt, DateTime.utc(2026, 12, 20, 14));
    },
  );

  testWidgets('renders split territory and excludes recaptured holes', (
    tester,
  ) async {
    const hole = [
      [27.552, 53.902],
      [27.554, 53.902],
      [27.554, 53.904],
      [27.552, 53.904],
      [27.552, 53.902],
    ];
    final zone = Territory.fromJson({
      ...capture,
      'polygons': [
        [capture['coordinates'], hole],
        [
          [
            [27.58, 53.90],
            [27.59, 53.90],
            [27.59, 53.91],
            [27.58, 53.91],
            [27.58, 53.90],
          ],
        ],
      ],
    });
    await tester.pumpWidget(view(() async => [zone]));
    await tester.pumpAndSettle();
    final layer = find.byType(PolygonLayer<Territory>);
    final parts = tester.widget<PolygonLayer<Territory>>(layer).polygons;
    expect(parts, hasLength(2));
    expect(
      parts.first.holePointsList!.single.first,
      const LatLng(53.902, 27.552),
    );
    expect(parts.last.hitValue, zone);
    final camera = MapCamera.of(tester.element(layer));
    expect(camera.visibleBounds.contains(parts.last.points.first), isTrue);
    await tester.tapAt(
      tester.getTopLeft(find.byType(FlutterMap)) +
          camera.latLngToScreenOffset(const LatLng(53.903, 27.553)),
    );
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();
    expect(find.text('Иван'), findsNothing);
  });

  test('preserves unauthorized status for session refresh', () async {
    await expectLater(
      http.runWithClient(
        () => TerritoriesApi.list('expired'),
        () => MockClient((_) async => http.Response('', 401)),
      ),
      throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 401)),
    );
  });

  testWidgets('fits captures, shows details on tap and filters by ownership', (
    tester,
  ) async {
    final other = Territory.fromJson(capture);
    final own = Territory.fromJson({
      ...capture,
      'isOwn': true,
      'coordinates': [
        [27.58, 53.90],
        [27.59, 53.90],
        [27.59, 53.91],
        [27.58, 53.91],
      ],
    });
    await tester.pumpWidget(view(() async => [other, own]));
    await tester.pumpAndSettle();
    final layer = find.byType(PolygonLayer<Territory>);
    expect(
      tester.widget<PolygonLayer<Territory>>(layer).polygons,
      hasLength(2),
    );
    final map = find.byType(FlutterMap);
    final camera = MapCamera.of(tester.element(layer));
    expect(
      camera.visibleBounds.contains(own.polygons.single.outer.last),
      isTrue,
    );
    expect(
      camera.visibleBounds.contains(other.polygons.single.outer.first),
      isTrue,
    );
    await tester.tapAt(
      tester.getTopLeft(map) +
          camera.latLngToScreenOffset(const LatLng(53.905, 27.555)),
    );
    // flutter_map waits for a possible double tap before selecting a zone.
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();
    expect(find.text('Иван'), findsOneWidget);
    expect(find.text('25000 m² · 20 Dec 2026'), findsOneWidget);

    await tester.tap(find.text('Mine'));
    await tester.pumpAndSettle();
    expect(find.text('Иван'), findsNothing);
    expect(
      tester.widget<PolygonLayer<Territory>>(layer).polygons.single.hitValue,
      own,
    );
    await tester.tapAt(tester.getCenter(map));
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();
    expect(find.text('Your territory'), findsOneWidget);
  });

  testWidgets('retry and refresh handle empty captures and a rider with none', (
    tester,
  ) async {
    var calls = 0;
    await tester.pumpWidget(
      view(() async {
        calls++;
        if (calls == 1) throw const ApiException(503, 'Unavailable');
        if (calls == 2) return [];
        return [Territory.fromJson(capture)];
      }),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.text('No territories captured yet.'), findsOneWidget);
    await tester.tap(find.byTooltip('Refresh'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Mine'));
    await tester.pumpAndSettle();
    expect(
      find.text('You haven’t captured any territories yet.'),
      findsOneWidget,
    );
    expect(find.byType(FlutterMap), findsNothing);
    await tester.tap(find.text('All riders'));
    await tester.pumpAndSettle();
    expect(find.byType(FlutterMap), findsOneWidget);
    expect(calls, 3);
  });
}
