import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:latlong2/latlong.dart';
import 'package:odo_mobile/api/routing_api.dart';
import 'package:odo_mobile/auth/auth_controller.dart';
import 'package:odo_mobile/auth/auth_models.dart';
import 'package:odo_mobile/auth/external_identity_provider.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/screens/account_page.dart';
import 'package:odo_mobile/screens/route_planner_page.dart';
import 'package:odo_mobile/theme/odo_theme.dart';
import 'package:odo_mobile/theme/theme_controller.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _IdentityProvider implements ExternalIdentityProvider {
  @override
  Future<String?> signInWithGoogle() async => null;

  @override
  Future<void> signOut() async {}
}

class _AuthController extends AuthController {
  _AuthController() : super(externalIdentityProvider: _IdentityProvider());

  @override
  AuthenticatedUser get user =>
      const AuthenticatedUser(id: 'rider', email: 'rider@example.com');

  @override
  Future<AuthenticatedUser> refreshProfile() async => user;

  @override
  Future<T> runAuthenticated<T>(Future<T> Function(String) operation) =>
      operation('access-token');
}

void main() {
  testWidgets(
    'hamburger opens profile destinations and plus opens the planner',
    (tester) async {
      SharedPreferences.setMockInitialValues({});
      tester.view.physicalSize = const Size(400, 800);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final auth = _AuthController();
      addTearDown(auth.dispose);
      final api = RoutingApi(
        client: MockClient((request) async {
          expect(request.url.path, '/routes/saved');
          return http.Response('[]', 200);
        }),
      );

      await tester.pumpWidget(
        LocaleControllerScope(
          controller: LocaleController(),
          child: ThemeControllerScope(
            controller: ThemeController(),
            child: MaterialApp(
              theme: buildOdoLightTheme(),
              home: AccountPage(authController: auth, routingApi: api),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byType(NavigationBar), findsNothing);
      expect(find.byKey(const Key('create-route-button')), findsOneWidget);
      await tester.tap(find.byTooltip('Open navigation menu'));
      await tester.pumpAndSettle();
      expect(find.byType(NavigationDrawerDestination), findsNWidgets(5));
      await tester.tap(find.text('My routes').last);
      await tester.pumpAndSettle();
      expect(find.text('No saved routes yet'), findsOneWidget);
      await tester.tap(find.byKey(const Key('create-route-button')));
      await tester.pumpAndSettle();
      expect(find.byType(RoutePlannerPage), findsOneWidget);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );

  for (final shareSucceeds in [true, false]) {
    testWidgets(
      'creates a route when sharing ${shareSucceeds ? 'succeeds' : 'fails'}',
      (tester) async {
        tester.view.physicalSize = const Size(400, 800);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final auth = _AuthController();
        addTearDown(auth.dispose);
        final calls = <String>[];
        List<dynamic>? previewLocations;
        const saved = {
          'id': 'route-1',
          'name': 'City loop',
          'distanceMeters': 1800,
          'durationSeconds': 420,
          'waypointCount': 2,
          'createdAt': '2026-12-01T10:00:00Z',
          'status': 'planned',
          'isShared': false,
        };
        final api = RoutingApi(
          client: MockClient((request) async {
            expect(request.headers['authorization'], 'Bearer access-token');
            calls.add('${request.method} ${request.url.path}');
            final body = jsonDecode(request.body) as Map<String, dynamic>;
            switch (request.url.path) {
              case '/routes/preview':
                expect(body['routeProfile'], 'hybrid');
                previewLocations = body['locations'] as List<dynamic>;
                expect(previewLocations, hasLength(2));
                return http.Response(
                  jsonEncode({
                    'distanceMeters': 1800,
                    'durationSeconds': 420,
                    'polylinePrecision': 6,
                    'legs': [
                      {
                        'distanceMeters': 1800,
                        'durationSeconds': 420,
                        'encodedPolyline': 'oryxeBodaqs@_uCotL~xF_vJ_sN_sN',
                        'maneuvers': <Object>[],
                      },
                    ],
                  }),
                  200,
                );
              case '/routes/saved':
                expect(body, {
                  'name': 'City loop',
                  'locations': previewLocations,
                  'routeProfile': 'hybrid',
                });
                return http.Response(jsonEncode(saved), 201);
              case '/routes/saved/route-1/share':
                expect(body, {'isShared': true});
                return shareSucceeds
                    ? http.Response(
                        jsonEncode({
                          ...saved,
                          'isShared': true,
                          'sharedAt': '2026-12-01T10:01:00Z',
                        }),
                        200,
                      )
                    : http.Response(
                        jsonEncode({'message': 'Unavailable'}),
                        503,
                      );
              default:
                throw StateError('Unexpected request ${request.url}');
            }
          }),
        );

        RouteCreationResult? result;
        await tester.pumpWidget(
          LocaleControllerScope(
            controller: LocaleController(),
            child: MaterialApp(
              theme: buildOdoLightTheme(),
              home: Builder(
                builder: (context) => Scaffold(
                  body: TextButton(
                    onPressed: () async {
                      result = await Navigator.of(context)
                          .push<RouteCreationResult>(
                            MaterialPageRoute(
                              builder: (_) => RoutePlannerPage(
                                authController: auth,
                                routingApi: api,
                                initialCenter: const LatLng(53.9, 27.56),
                              ),
                            ),
                          );
                    },
                    child: const Text('Open planner'),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.text('Open planner'));
        await tester.pumpAndSettle();
        final mapCenter = tester.getCenter(find.byType(FlutterMap));
        await tester.tapAt(mapCenter - const Offset(45, 0));
        await tester.pump(const Duration(milliseconds: 400));
        await tester.tapAt(mapCenter + const Offset(45, 20));
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.text('Route points: 2/25'), findsOneWidget);
        await tester.ensureVisible(find.text('Generate route'));
        await tester.tap(find.text('Generate route'));
        await tester.pumpAndSettle();
        expect(find.byType(PolylineLayer), findsOneWidget);
        await tester.ensureVisible(find.text('Save route'));
        await tester.tap(find.text('Save route'));
        await tester.pumpAndSettle();
        await tester.enterText(find.byType(TextFormField), 'City loop');
        await tester.tap(find.text('Share in Social'));
        await tester.tap(find.widgetWithText(TextButton, 'Save route'));
        await tester.pumpAndSettle();
        expect(calls, [
          'POST /routes/preview',
          'POST /routes/saved',
          'PATCH /routes/saved/route-1/share',
        ]);
        expect(result?.route.name, 'City loop');
        expect(result?.route.isShared, shareSucceeds);
        expect(result?.sharingFailed, !shareSucceeds);
      },
    );
  }
}
