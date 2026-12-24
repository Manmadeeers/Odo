import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:latlong2/latlong.dart';
import 'package:odo_mobile/api/activities_api.dart';
import 'package:odo_mobile/api/routing_api.dart';
import 'package:odo_mobile/auth/auth_controller.dart';
import 'package:odo_mobile/auth/auth_models.dart';
import 'package:odo_mobile/auth/external_identity_provider.dart';
import 'package:odo_mobile/i18n/locale_controller.dart';
import 'package:odo_mobile/screens/ride_home_view.dart';
import 'package:odo_mobile/tracking/activity_store.dart';
import 'package:odo_mobile/tracking/heading_service.dart';
import 'package:odo_mobile/tracking/location_service.dart';
import 'package:odo_mobile/tracking/tracking_models.dart';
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
  Future<T> runAuthenticated<T>(Future<T> Function(String) action) =>
      action('ride-test-token');
}

class _ActivitiesApi extends ActivitiesApi {
  final uploadedRides = <CompletedRide>[];

  @override
  Future<String> create(String accessToken, CompletedRide ride) async {
    uploadedRides.add(ride);
    return 'synced-ride';
  }
}

class _HeadingService implements HeadingService {
  @override
  Stream<double> get headings => const Stream.empty();
}

class _LocationService extends LocationService {
  _LocationService(this.initialPoint);

  final TrackedPoint initialPoint;
  final streams = <StreamController<TrackedPoint>>[];

  @override
  Future<TrackedPoint> current() async => initialPoint;

  @override
  Stream<TrackedPoint> watch() {
    final controller = StreamController<TrackedPoint>(onCancel: () async {});
    streams.add(controller);
    return controller.stream;
  }
}

void main() {
  testWidgets('refreshes saved routes after recording a ride', (tester) async {
    SharedPreferences.setMockInitialValues({});
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    tester.view.physicalSize = const Size(400, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final now = DateTime.now();
    TrackedPoint point(double latitude, int secondsAgo) => TrackedPoint(
      latitude: latitude,
      longitude: 27.56,
      recordedAt: now.subtract(Duration(seconds: secondsAgo)),
      accuracyMeters: 5,
    );

    final location = _LocationService(point(53.9, 60));
    final store = ActivityStore(userId: 'rider');
    final auth = _AuthController();
    final activitiesApi = _ActivitiesApi();
    var routeRefreshes = 0;
    addTearDown(auth.dispose);

    await tester.pumpWidget(
      LocaleControllerScope(
        controller: LocaleController(),
        child: MaterialApp(
          home: Scaffold(
            body: RideHomeView(
              authController: auth,
              routingApi: RoutingApi(),
              routes: const [],
              routesLoading: false,
              routesError: null,
              onRefreshRoutes: () async => routeRefreshes++,
              activitiesApi: activitiesApi,
              headingService: _HeadingService(),
              locationService: location,
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Track ride'));
    await tester.pumpAndSettle();
    expect(location.streams, hasLength(1));

    location.streams.first.add(point(53.905, 15));
    await tester.pumpAndSettle();
    expect(
      tester.widget<MarkerLayer>(find.byType(MarkerLayer)).markers.single.point,
      const LatLng(53.905, 27.56),
    );
    expect((await store.loadActive())!.distanceMeters, greaterThan(500));

    await tester.pump(const Duration(seconds: 20));
    await tester.pump();
    expect(
      find.text('GPS signal was lost. Odo will continue when it returns.'),
      findsOneWidget,
    );
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    expect(location.streams, hasLength(2));
    expect(location.streams.first.hasListener, isFalse);

    location.streams.last.add(point(53.909, 0));
    await tester.pumpAndSettle();
    expect(
      tester.widget<MarkerLayer>(find.byType(MarkerLayer)).markers.single.point,
      const LatLng(53.909, 27.56),
    );
    expect((await store.loadActive())!.distanceMeters, closeTo(1001, 2));
    expect(find.text('1.0 km'), findsOneWidget);
    expect(find.byIcon(Icons.location_off_rounded), findsNothing);

    location.streams.last.addError(StateError('location service failed'));
    await tester.pump();
    await tester.tap(find.text('Pause'));
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 25));
    expect(location.streams, hasLength(2));
    expect(location.streams.last.hasListener, isFalse);

    await tester.tap(find.text('Finish'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Finish ride'));
    await tester.pumpAndSettle();

    expect(find.text('Ride saved'), findsOneWidget);
    expect(activitiesApi.uploadedRides.single.plannedRouteId, isNull);
    expect((await store.loadCompleted()).single.isSynced, isTrue);
    expect(routeRefreshes, 1);

    await tester.pumpWidget(const SizedBox.shrink());
    for (final stream in location.streams) {
      unawaited(stream.close());
    }
  });
}
