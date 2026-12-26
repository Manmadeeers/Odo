import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:odo_mobile/api/monthly_goals_api.dart';
import 'package:odo_mobile/auth/auth_controller.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/widgets/monthly_goals.dart';

class _Auth implements AuthController {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  _Auth(this.client);
  final http.Client client;

  @override
  Future<T> runAuthenticated<T>(Future<T> Function(String) operation) =>
      http.runWithClient(() => operation('rider-token'), () => client);
}

void main() {
  test('validates goals and handles inverse pace progress', () {
    expect(RideMetric.pace.parse('3:05'), 185);
    expect(RideMetric.pace.format(179.9, russian: false), '3:00');
    expect(RideMetric.speed.parse('22,5'), 22.5);
    expect(RideMetric.distance.parse(''), isNull);
    expect(RideMetric.distance.format(0, russian: false), '0');
    expect(() => RideMetric.speed.parse('0'), throwsFormatException);
    expect(() => RideMetric.distance.parse('-20'), throwsFormatException);
    expect(() => RideMetric.pace.parse('1:60'), throwsFormatException);
    expect(RideMetric.pace.progress(150, 180), 1);
    expect(RideMetric.pace.progress(200, 150), 0.75);
    expect(RideMetric.pace.progress(null, 150), 0);
    expect(RideMetric.distance.progress(25, 100), 0.25);
  });

  testWidgets('sets monthly goals, checks progress and clears a target', (
    tester,
  ) async {
    final months = <String>[];
    final writes = <Map<String, dynamic>>[];
    final auth = _Auth(
      MockClient((request) async {
        expect(request.headers['authorization'], 'Bearer rider-token');
        expect(request.url.path, startsWith('/activities/goals/'));
        final month = request.url.pathSegments.last;
        if (request.method == 'PUT') {
          expect(month, months.first);
          writes.add(jsonDecode(request.body) as Map<String, dynamic>);
          return http.Response(request.body, 200);
        }
        months.add(month);
        return http.Response(
          jsonEncode({
            'month': month,
            'actual': {
              'distanceKm': 30,
              'speedKmh': 24,
              'paceSecondsPerKm': 150,
            },
            'goals': {
              'distanceKm': null,
              'speedKmh': null,
              'paceSecondsPerKm': null,
            },
          }),
          200,
        );
      }),
    );

    await tester.pumpWidget(
      LocaleControllerScope(
        controller: LocaleController(),
        child: MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: MonthlyGoals(authController: auth),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('2:30 min/km'), findsOneWidget);
    await tester.tap(find.text('Set goals'));
    await tester.pumpAndSettle();
    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), '60');
    await tester.enterText(fields.at(1), '23,5');
    await tester.enterText(fields.at(2), '2:60');
    await tester.tap(find.text('Save goals'));
    await tester.pumpAndSettle();
    expect(writes, isEmpty);
    await tester.enterText(fields.at(2), '2:40');
    await tester.tap(find.text('Save goals'));
    await tester.pumpAndSettle();
    expect(writes.single, {
      'distanceKm': 60,
      'speedKmh': 23.5,
      'paceSecondsPerKm': 160,
    });
    expect(find.text('✓ Reached'), findsNWidgets(2));
    await tester.tap(find.text('Edit goals'));
    await tester.pumpAndSettle();
    await tester.enterText(fields.at(1), '');
    await tester.tap(find.text('Save goals'));
    await tester.pumpAndSettle();
    expect(writes.last['speedKmh'], isNull);
    expect(find.text('No target'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.chevron_right_rounded));
    await tester.pumpAndSettle();
    expect(months, hasLength(2));
    expect(months.last, isNot(months.first));
    expect(find.text('Set goals'), findsOneWidget);
  });
}
