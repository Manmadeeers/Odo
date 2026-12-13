import 'dart:math' as math;

import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/tracking/tracking_models.dart';
import 'package:odo_mobile/widgets/glance_navigator.dart';

void main() {
  test('reports route progress, remaining distance, and a right bend', () {
    const route = [
      LatLng(53.9000, 27.5600),
      LatLng(53.9010, 27.5600),
      LatLng(53.9010, 27.5620),
    ];

    final snapshot = GlanceNavigationSnapshot.calculate(
      route: route,
      current: route.first,
      headingDegrees: 0,
    );

    expect(snapshot.closestIndex, 0);
    expect(snapshot.cue, GlanceCue.right);
    expect(snapshot.nextCueMeters, closeTo(111, 3));
    expect(snapshot.remainingMeters, greaterThan(230));
    expect(snapshot.progress, 0);
  });

  test('compass angle is relative to the rider heading', () {
    const route = [LatLng(0, 0), LatLng(0, 0.01)];

    final snapshot = GlanceNavigationSnapshot.calculate(
      route: route,
      current: route.first,
      headingDegrees: 0,
    );

    expect(snapshot.destinationBearingDegrees, closeTo(90, 0.1));
    expect(snapshot.compassAngleRadians, closeTo(math.pi / 2, 0.01));
  });

  test('route heading angle follows the phone heading on a north-up map', () {
    const route = [LatLng(0, 0), LatLng(0.01, 0)];

    final snapshot = GlanceNavigationSnapshot.calculate(
      route: route,
      current: route.first,
      headingDegrees: 90,
    );

    expect(snapshot.headingAngleRadians, closeTo(math.pi / 2, 0.01));
  });

  testWidgets('route and compass displays fit a phone-sized viewport', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(400, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    const route = [
      LatLng(53.9000, 27.5600),
      LatLng(53.9010, 27.5600),
      LatLng(53.9010, 27.5620),
    ];
    final current = TrackedPoint(
      latitude: route.first.latitude,
      longitude: route.first.longitude,
      recordedAt: DateTime.utc(2026, 12, 4),
      accuracyMeters: 3,
      headingDegrees: 0,
    );

    Future<void> pumpMode(GlanceNavigationMode mode) {
      return tester.pumpWidget(
        LocaleControllerScope(
          controller: LocaleController(),
          child: MaterialApp(
            home: Scaffold(
              body: GlanceNavigator(
                route: route,
                currentPoint: current,
                recordedPoints: const [],
                routeName: 'River loop',
                mode: mode,
              ),
            ),
          ),
        ),
      );
    }

    await pumpMode(GlanceNavigationMode.route);
    expect(find.text('River loop'), findsOneWidget);
    expect(find.byKey(const Key('route-heading-arrow')), findsOneWidget);
    expect(
      tester.getSize(find.byKey(const Key('glance-navigation-dial'))).width,
      greaterThanOrEqualTo(375),
    );
    expect(tester.takeException(), isNull);

    await pumpMode(GlanceNavigationMode.compass);
    expect(find.text('DIRECT TO DESTINATION'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
