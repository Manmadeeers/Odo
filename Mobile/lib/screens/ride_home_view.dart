import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import '../api/activities_api.dart';
import '../api/routing_api.dart';
import '../auth/auth_controller.dart';
import '../i18n/locale_controller.dart';
import '../profile/profile_formatters.dart';
import '../routing/polyline6.dart';
import '../routing/routing_models.dart';
import '../theme/odo_theme.dart';
import '../tracking/activity_store.dart';
import '../tracking/heading_service.dart';
import '../tracking/heading_utils.dart';
import '../tracking/location_service.dart';
import '../tracking/tracking_models.dart';
import '../widgets/glance_navigator.dart';
import '../widgets/ride_start_panel.dart';

class RideHomeView extends StatefulWidget {
  const RideHomeView({
    super.key,
    required this.authController,
    required this.routingApi,
    this.isVisible = true,
    required this.routes,
    required this.routesLoading,
    required this.routesError,
    required this.onRefreshRoutes,
    this.activitiesApi,
    this.headingService,
    this.locationService,
  });

  final AuthController authController;
  final RoutingApi routingApi;
  final bool isVisible;
  final List<SavedRoute> routes;
  final bool routesLoading;
  final String? routesError;
  final Future<void> Function() onRefreshRoutes;
  final ActivitiesApi? activitiesApi;
  final HeadingService? headingService;
  final LocationService? locationService;

  @override
  State<RideHomeView> createState() => RideHomeViewState();
}

class RideHomeViewState extends State<RideHomeView>
    with WidgetsBindingObserver {
  static const _fallbackCenter = LatLng(53.9006, 27.5590);
  // Keep these thresholds aligned with the API's completion policy.
  static const _routeFinishRadiusMeters = 75.0;
  static const _maxFinishPointAccuracyMeters = 50.0;
  static const _maxFinishPointAge = Duration(minutes: 2);
  static const _routeStartRadiusMeters = 50.0;
  static const _territoryLoopRadiusMeters = 75.0;
  static const _territoryMinimumDistanceMeters = 300.0;
  static const _locationUpdateTimeout = Duration(seconds: 20);
  static const _locationRetryDelay = Duration(seconds: 3);

  final _mapController = MapController();
  late final _activitiesApi = widget.activitiesApi ?? ActivitiesApi();
  late final _headingService = widget.headingService ?? DeviceHeadingService();
  late final _locationService = widget.locationService ?? LocationService();
  late final _store = ActivityStore(userId: widget.authController.user!.id);

  StreamSubscription<TrackedPoint>? _positionSubscription;
  Timer? _locationRetry;
  int _locationGeneration = 0;
  bool _locationStreamStalled = false;
  StreamSubscription<double>? _headingSubscription;
  Timer? _clock;
  final ValueNotifier<double?> _displayHeading = ValueNotifier(null);
  RideDraft? _draft;
  TrackedPoint? _currentPoint;
  double? _compassHeading;
  bool _isAppResumed = true;
  SavedRoute? _selectedRoute;
  List<LatLng> _plannedPoints = const [];
  List<LatLng> _approachPoints = const [];
  bool _isPreparing = false;
  bool _isFinishing = false;
  bool _isRestoringDraftRoute = false;
  bool _mapReady = false;
  String? _locationMessage;
  LocationSettingsTarget? _locationSettingsTarget;
  bool _showGlanceNavigator = false;
  bool _ridePanelExpanded = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _isAppResumed =
        WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;
    _syncHeadingSubscription();
    _restore();
  }

  Future<void> _restore() async {
    final draft = await _store.loadActive();
    if (!mounted) return;
    setState(() => _draft = draft);
    if (draft?.plannedRouteId != null) {
      final route = widget.routes
          .where((candidate) => candidate.id == draft!.plannedRouteId)
          .firstOrNull;
      if (route != null) await _restoreDraftRoute(route, draft!);
    }
    if (draft?.status == RideStatus.recording) {
      _startClock();
      try {
        await _resumeLocationStream(addInitialPoint: true);
      } on LocationTrackingException {
        _locationStreamStalled = true;
        _scheduleLocationRetry();
      } on Object {
        _locationStreamLost();
      }
    } else {
      await _locateUser(moveMap: true);
    }
    unawaited(_syncPending());
  }

  @override
  void didUpdateWidget(covariant RideHomeView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isVisible != widget.isVisible) {
      _syncHeadingSubscription();
    }
    final draft = _draft;
    if (draft == null ||
        draft.plannedRouteId == null ||
        _plannedPoints.isNotEmpty ||
        _isRestoringDraftRoute ||
        identical(oldWidget.routes, widget.routes)) {
      return;
    }
    final route = widget.routes
        .where((candidate) => candidate.id == draft.plannedRouteId)
        .firstOrNull;
    if (route != null) unawaited(_restoreDraftRoute(route, draft));
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _isAppResumed = state == AppLifecycleState.resumed;
    _syncHeadingSubscription();
    if (_isAppResumed && _locationStreamStalled) {
      _scheduleLocationRetry();
    }
  }

  void _syncHeadingSubscription() {
    if (!widget.isVisible || !_isAppResumed) {
      _headingSubscription?.cancel();
      _headingSubscription = null;
      return;
    }
    if (_headingSubscription != null) return;
    _headingSubscription = _headingService.headings.listen(
      (heading) {
        _compassHeading = heading;
        _updateDisplayHeading();
      },
      onError: (_) {
        _headingSubscription = null;
      },
      onDone: () => _headingSubscription = null,
    );
  }

  void _updateDisplayHeading([TrackedPoint? point]) {
    if (!mounted) return;
    final position = point ?? _currentPoint;
    final target = preferredHeading(
      gpsHeading: position?.headingDegrees,
      speedMetersPerSecond: position?.speedMetersPerSecond,
      compassHeading: _compassHeading,
    );
    if (target == null) return;
    final movingWithGps =
        position?.headingDegrees != null &&
        (position?.speedMetersPerSecond ?? 0) >=
            movingHeadingThresholdMetersPerSecond;
    _displayHeading.value = smoothHeading(
      _displayHeading.value,
      target,
      smoothingFactor: movingWithGps ? 0.45 : 0.22,
    );
  }

  Future<void> _restoreDraftRoute(SavedRoute route, RideDraft draft) async {
    if (_isRestoringDraftRoute) return;
    _isRestoringDraftRoute = true;
    try {
      await _loadPlannedRoute(route, fit: false);
      if (!mounted || _draft?.clientId != draft.clientId) return;
      setState(() {
        _approachPoints = draft.approachPoints
            .map((point) => LatLng(point.latitude, point.longitude))
            .toList(growable: false);
      });
    } finally {
      _isRestoringDraftRoute = false;
    }
  }

  Future<void> _locateUser({required bool moveMap}) async {
    try {
      final point = await _locationService.current();
      if (!mounted) return;
      setState(() {
        _currentPoint = point;
        _locationMessage = null;
        _locationSettingsTarget = null;
      });
      _updateDisplayHeading(point);
      if (moveMap && _mapReady) {
        _mapController.move(_latLng(point), 15.5);
      }
    } on LocationTrackingException catch (error) {
      if (!mounted) return;
      setState(() {
        _locationMessage = context.tr(error.message);
        _locationSettingsTarget = error.settingsTarget;
      });
    } on Object {
      if (mounted) {
        setState(() {
          _locationMessage = context.tr(
            'Your location is unavailable right now.',
          );
          _locationSettingsTarget = null;
        });
      }
    }
  }

  Future<void> _resumeLocationStream({required bool addInitialPoint}) async {
    final generation = await _stopLocationStream();
    try {
      final point = await _locationService.current();
      if (!mounted || generation != _locationGeneration) return;
      setState(() {
        _currentPoint = point;
        _locationMessage = null;
        _locationSettingsTarget = null;
      });
      _updateDisplayHeading(point);
      if (addInitialPoint) await _acceptPoint(point);
      if (mounted && generation == _locationGeneration) {
        _watchLocationStream();
      }
    } on LocationTrackingException catch (error) {
      if (!mounted) return;
      setState(() {
        _locationMessage = context.tr(error.message);
        _locationSettingsTarget = error.settingsTarget;
      });
      rethrow;
    }
  }

  bool get _isRecording =>
      mounted && _draft?.status == RideStatus.recording && !_isFinishing;

  void _watchLocationStream() {
    if (!_isRecording) return;
    try {
      _positionSubscription = _locationService
          .watch()
          .where(
            (point) =>
                DateTime.now().difference(point.recordedAt).abs() <=
                _locationUpdateTimeout,
          )
          .timeout(_locationUpdateTimeout)
          .listen(
            (point) {
              _locationRetry?.cancel();
              _locationRetry = null;
              _locationStreamStalled = false;
              unawaited(_acceptPoint(point));
            },
            onError: (Object _) => _locationStreamLost(),
            onDone: _locationStreamLost,
          );
    } on Object {
      _locationStreamLost();
    }
  }

  void _locationStreamLost() {
    if (!_isRecording) return;
    _locationStreamStalled = true;
    setState(() {
      _locationMessage = context.tr(
        'GPS signal was lost. Odo will continue when it returns.',
      );
      _locationSettingsTarget = null;
    });
    _scheduleLocationRetry();
  }

  void _scheduleLocationRetry() {
    if (!_isRecording || !_isAppResumed || _locationRetry != null) return;
    _locationRetry = Timer(_locationRetryDelay, () async {
      _locationRetry = null;
      if (!_isRecording || !_isAppResumed) return;
      final generation = await _stopLocationStream();
      if (!_isRecording || generation != _locationGeneration) return;
      if (_isAppResumed) {
        _watchLocationStream();
      } else {
        _locationStreamStalled = true;
      }
    });
  }

  Future<int> _stopLocationStream() async {
    final generation = ++_locationGeneration;
    _locationRetry?.cancel();
    _locationRetry = null;
    _locationStreamStalled = false;
    final subscription = _positionSubscription;
    _positionSubscription = null;
    await subscription?.cancel();
    return generation;
  }

  Future<void> _acceptPoint(TrackedPoint point) async {
    if (!mounted) return;
    final accurate = point.accuracyMeters <= _maxFinishPointAccuracyMeters;
    setState(() {
      _currentPoint = point;
      _locationMessage = accurate
          ? null
          : context.tr('GPS accuracy is too low. Waiting for a better signal.');
      _locationSettingsTarget = null;
    });
    _updateDisplayHeading(point);
    final draft = _draft;
    if (draft == null || draft.status != RideStatus.recording) return;
    if (!accurate) return;

    final previous = draft.points.isEmpty ? null : draft.points.last;
    if (previous != null) {
      final distance = distanceBetween(previous, point);
      final elapsed =
          point.recordedAt.difference(previous.recordedAt).inMilliseconds /
          1000;
      if (elapsed <= 0) return;
      if (distance < 3 && elapsed < 20) return;
      if (distance / elapsed > 40) return;
    }

    final updated = draft.addPoint(point);
    setState(() => _draft = updated);
    await _store.saveActive(updated);
  }

  Future<void> _startRide({
    SavedRoute? plannedRoute,
    RideMode mode = RideMode.ride,
  }) async {
    setState(() => _isPreparing = true);
    try {
      final hasApproach = plannedRoute == null
          ? false
          : await _prepareApproachToPlannedRoute();
      final now = DateTime.now();
      final draft = RideDraft.start(
        clientId: _newClientId(),
        now: now,
        plannedRouteId: plannedRoute?.id,
        plannedRouteName: plannedRoute?.name,
        mode: mode,
        approachPoints: _approachPoints
            .map(
              (point) => RoutePoint(
                latitude: point.latitude,
                longitude: point.longitude,
              ),
            )
            .toList(growable: false),
      );
      setState(() {
        _draft = draft;
        _ridePanelExpanded = !_showGlanceNavigator;
      });
      await _store.saveActive(draft);
      await _resumeLocationStream(addInitialPoint: true);
      _startClock();
      if (hasApproach && mounted) {
        _showMessage(
          context.tr('Routing you to the start of “{name}”.', {
            'name': plannedRoute.name,
          }),
        );
      }
    } on Object {
      if (_draft?.points.isEmpty ?? false) {
        await _store.clearActive();
        if (mounted) setState(() => _draft = null);
      }
      if (mounted) {
        _showMessage(
          plannedRoute == null
              ? context.tr('The ride could not be started. Please try again.')
              : context.tr(
                  'Odo could not plan a route to the starting point. Please try again.',
                ),
        );
      }
    } finally {
      if (mounted) setState(() => _isPreparing = false);
    }
  }

  Future<bool> _prepareApproachToPlannedRoute() async {
    if (_plannedPoints.isEmpty) {
      throw StateError('The planned route has no geometry.');
    }

    final currentPoint = await _locationService.current();
    if (!mounted) throw StateError('The ride screen was closed.');
    setState(() => _currentPoint = currentPoint);
    _updateDisplayHeading(currentPoint);

    final routeStart = _plannedPoints.first;
    final startPoint = TrackedPoint(
      latitude: routeStart.latitude,
      longitude: routeStart.longitude,
      recordedAt: currentPoint.recordedAt,
      accuracyMeters: 0,
    );
    if (distanceBetween(currentPoint, startPoint) <= _routeStartRadiusMeters) {
      setState(() => _approachPoints = const []);
      return false;
    }

    final preview = await widget.authController.runAuthenticated(
      (token) => widget.routingApi.preview(
        accessToken: token,
        locations: [
          RoutePoint(
            latitude: currentPoint.latitude,
            longitude: currentPoint.longitude,
          ),
          RoutePoint(
            latitude: routeStart.latitude,
            longitude: routeStart.longitude,
          ),
        ],
      ),
    );
    final approachPoints = preview.legs
        .expand((leg) => decodePolyline6(leg.encodedPolyline))
        .map((point) => LatLng(point.latitude, point.longitude))
        .toList(growable: false);
    if (approachPoints.isEmpty) {
      throw StateError('The route to the starting point has no geometry.');
    }
    if (!mounted) throw StateError('The ride screen was closed.');
    setState(() => _approachPoints = approachPoints);
    _fitNavigationRoute([...approachPoints, ..._plannedPoints]);
    return true;
  }

  void _fitNavigationRoute(List<LatLng> points) {
    if (!_mapReady || points.isEmpty) return;
    _mapController.fitCamera(
      CameraFit.coordinates(
        coordinates: points,
        padding: const EdgeInsets.fromLTRB(36, 80, 36, 300),
      ),
    );
  }

  Future<void> _pauseRide() async {
    final draft = _draft;
    if (draft == null) return;
    await _stopLocationStream();
    _clock?.cancel();
    final updated = draft.pause(DateTime.now());
    setState(() => _draft = updated);
    await _store.saveActive(updated);
  }

  Future<void> _resumeRide() async {
    final draft = _draft;
    if (draft == null) return;
    setState(() => _isPreparing = true);
    try {
      final updated = draft.resume(DateTime.now());
      setState(() => _draft = updated);
      await _store.saveActive(updated);
      await _resumeLocationStream(addInitialPoint: true);
      _startClock();
    } on Object {
      final paused = _draft?.pause(DateTime.now());
      if (paused != null) {
        setState(() => _draft = paused);
        await _store.saveActive(paused);
      }
    } finally {
      if (mounted) setState(() => _isPreparing = false);
    }
  }

  Future<void> _finishRide() async {
    final draft = _draft;
    if (draft == null) return;
    if (draft.mode == RideMode.territory && !_canCaptureTerritory(draft)) {
      _showMessage(
        context.tr(
          'Return to your starting point after riding at least 300 m to capture this territory.',
        ),
      );
      return;
    }
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(context.tr('Finish this ride?')),
        content: Text(
          draft.mode == RideMode.territory
              ? context.tr(
                  'Your ride will be saved. You’ll claim all land inside your loop, including territory held by other riders.',
                )
              : draft.plannedRouteId == null
              ? context.tr('The completed ride will be saved to your account.')
              : context.tr(
                  'The ride will be saved. Its planned route will only be marked completed if you are near the finish point.',
                ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(context.tr('Keep riding')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(context.tr('Finish ride')),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _isFinishing = true);
    await _stopLocationStream();
    _clock?.cancel();

    final finalPoint = await _captureFinishPoint();
    if (draft.mode == RideMode.territory &&
        !_canCaptureTerritory(draft, finishPoint: finalPoint)) {
      if (mounted) setState(() => _isFinishing = false);
      try {
        await _resumeLocationStream(addInitialPoint: false);
      } on Object {
        // The existing draft remains recoverable if GPS is temporarily lost.
      }
      _startClock();
      if (mounted) {
        _showMessage(
          context.tr(
            'The final GPS point was outside the capture zone. Move closer to your start and try again.',
          ),
        );
      }
      return;
    }
    final finishedAt = DateTime.now();
    final reachedPlannedDestination = _reachedPlannedDestination(
      draft,
      finalPoint,
      finishedAt,
    );
    final ride = draft.finish(finishedAt, finalPoint: finalPoint);
    await _store.addCompleted(ride);
    await _store.clearActive();
    if (!mounted) return;
    setState(() {
      _draft = null;
      _selectedRoute = null;
      _plannedPoints = const [];
      _approachPoints = const [];
      _isFinishing = false;
    });

    final synced = await _syncRide(ride);
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        icon: Icon(
          Icons.emoji_events_rounded,
          color: Theme.of(context).odoSuccess,
        ),
        title: Text(context.tr('Ride saved')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                _SummaryValue(
                  label: context.tr('DISTANCE'),
                  value: formatDistance(
                    ride.distanceMeters,
                    russian: context.appLocale == AppLocale.ru,
                  ),
                ),
                _SummaryValue(
                  label: context.tr('TIME'),
                  value: formatDuration(
                    ride.durationSeconds,
                    russian: context.appLocale == AppLocale.ru,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Text(
              _rideSavedMessage(
                synced: synced,
                capturedTerritory: draft.mode == RideMode.territory,
                followedPlannedRoute: draft.plannedRouteId != null,
                reachedPlannedDestination: reachedPlannedDestination,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.pop(context),
            child: Text(context.tr('Done')),
          ),
        ],
      ),
    );
  }

  bool _canCaptureTerritory(RideDraft draft, {TrackedPoint? finishPoint}) {
    if (draft.points.length < 4 ||
        draft.distanceMeters < _territoryMinimumDistanceMeters) {
      return false;
    }
    final start = draft.points.first;
    final finish = finishPoint ?? _currentPoint ?? draft.points.last;
    return start.accuracyMeters <= _maxFinishPointAccuracyMeters &&
        finish.accuracyMeters <= _maxFinishPointAccuracyMeters &&
        distanceBetween(start, finish) <= _territoryLoopRadiusMeters &&
        _territoryArea(draft.points) >= 1000;
  }

  double _territoryArea(List<TrackedPoint> points) {
    if (points.length < 3) return 0;
    final origin = points.first;
    final latitudeRadians = origin.latitude * pi / 180;
    final projected = points
        .map(
          (point) => (
            x:
                (point.longitude - origin.longitude) *
                pi /
                180 *
                6371000 *
                cos(latitudeRadians),
            y: (point.latitude - origin.latitude) * pi / 180 * 6371000,
          ),
        )
        .toList(growable: false);
    var twiceArea = 0.0;
    for (var index = 0; index < projected.length; index += 1) {
      final current = projected[index];
      final next = projected[(index + 1) % projected.length];
      twiceArea += current.x * next.y - next.x * current.y;
    }
    return twiceArea.abs() / 2;
  }

  Future<TrackedPoint?> _captureFinishPoint() async {
    try {
      final point = await _locationService.current();
      if (mounted) {
        setState(() => _currentPoint = point);
        _updateDisplayHeading(point);
      }
      return point;
    } on Object {
      return _currentPoint;
    }
  }

  bool _reachedPlannedDestination(
    RideDraft draft,
    TrackedPoint? finalPoint,
    DateTime finishedAt,
  ) {
    if (draft.plannedRouteId == null ||
        finalPoint == null ||
        _plannedPoints.isEmpty ||
        finalPoint.accuracyMeters > _maxFinishPointAccuracyMeters ||
        finishedAt.difference(finalPoint.recordedAt).abs() >
            _maxFinishPointAge) {
      return false;
    }

    final destination = _plannedPoints.last;
    final destinationPoint = TrackedPoint(
      latitude: destination.latitude,
      longitude: destination.longitude,
      recordedAt: finalPoint.recordedAt,
      accuracyMeters: 0,
    );
    return distanceBetween(finalPoint, destinationPoint) <=
        _routeFinishRadiusMeters;
  }

  String _rideSavedMessage({
    required bool synced,
    required bool capturedTerritory,
    required bool followedPlannedRoute,
    required bool reachedPlannedDestination,
  }) {
    final syncMessage = synced
        ? context.tr('This ride is synced with your Odo account.')
        : context.tr(
            'This ride is stored on your phone and will sync automatically.',
          );
    if (capturedTerritory) {
      return synced
          ? '$syncMessage ${context.tr('Open Territories from the menu to see your capture.')}'
          : '$syncMessage ${context.tr('Your capture will appear in Territories after it syncs.')}';
    }
    if (!followedPlannedRoute) return syncMessage;
    if (!reachedPlannedDestination) {
      return '$syncMessage ${context.tr('The planned route remains planned because Odo could not confirm that you finished near its destination.')}';
    }
    return synced
        ? '$syncMessage ${context.tr('The planned route is now completed.')}'
        : '$syncMessage ${context.tr('The planned route will be completed when the ride syncs.')}';
  }

  Future<void> _cancelRide() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(context.tr('Discard this ride?')),
        content: Text(
          context.tr('The recorded route and ride statistics will be lost.'),
        ),
        actionsPadding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
        actions: [
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                  ),
                  onPressed: () => Navigator.pop(context, false),
                  child: Text(context.tr('Keep ride')),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(48),
                    backgroundColor: OdoColors.danger,
                  ),
                  onPressed: () => Navigator.pop(context, true),
                  child: Text(context.tr('Discard')),
                ),
              ),
            ],
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await _stopLocationStream();
    _clock?.cancel();
    await _store.clearActive();
    if (mounted) setState(() => _draft = null);
  }

  Future<bool> _syncRide(CompletedRide ride) async {
    try {
      final serverId = await widget.authController.runAuthenticated(
        (token) => _activitiesApi.create(token, ride),
      );
      final rides = await _store.loadCompleted();
      final updated = rides
          .map(
            (candidate) => candidate.clientId == ride.clientId
                ? candidate.synced(serverId)
                : candidate,
          )
          .toList(growable: false);
      await _store.saveCompleted(updated);
      if (ride.plannedRouteId != null || ride.mode == RideMode.ride) {
        unawaited(widget.onRefreshRoutes());
      }
      return true;
    } on Object {
      return false;
    }
  }

  Future<void> _syncPending() async {
    final rides = await _store.loadCompleted();
    for (final ride in rides.where((candidate) => !candidate.isSynced)) {
      if (!await _syncRide(ride)) break;
    }
  }

  Future<void> _showRoutePicker() async {
    if (widget.routesLoading) return;
    setState(() => _isPreparing = true);
    try {
      await widget.onRefreshRoutes();
    } finally {
      if (mounted) setState(() => _isPreparing = false);
    }
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheetContext) => SafeArea(
        child: SizedBox(
          height: MediaQuery.sizeOf(sheetContext).height * 0.66,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                child: Text(
                  context.tr('Choose a saved route'),
                  style: Theme.of(sheetContext).textTheme.headlineSmall,
                ),
              ),
              Expanded(
                child: widget.routes.isEmpty
                    ? _EmptyRoutePicker(
                        error: widget.routesError,
                        onRefresh: widget.onRefreshRoutes,
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                        itemCount: widget.routes.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 8),
                        itemBuilder: (context, index) {
                          final route = widget.routes[index];
                          return ListTile(
                            shape: RoundedRectangleBorder(
                              side: BorderSide(
                                color: Theme.of(context).colorScheme.outline,
                              ),
                              borderRadius: BorderRadius.circular(14),
                            ),
                            leading: const CircleAvatar(
                              child: Icon(Icons.route_rounded),
                            ),
                            title: Text(
                              route.name,
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            subtitle: Text(
                              '${formatDistance(route.distanceMeters, russian: context.appLocale == AppLocale.ru)} · ${formatDuration(route.durationSeconds, russian: context.appLocale == AppLocale.ru)}',
                            ),
                            trailing: const Icon(Icons.chevron_right_rounded),
                            onTap: () {
                              Navigator.pop(sheetContext);
                              _loadPlannedRoute(route);
                            },
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _loadPlannedRoute(SavedRoute route, {bool fit = true}) async {
    setState(() => _isPreparing = true);
    try {
      final detail = await widget.authController.runAuthenticated(
        (token) => widget.routingApi.getSaved(token, route.id),
      );
      final points = detail.encodedPolylines
          .expand(decodePolyline6)
          .map((point) => LatLng(point.latitude, point.longitude))
          .toList(growable: false);
      if (!mounted) return;
      setState(() {
        _selectedRoute = route;
        _plannedPoints = points;
        _approachPoints = const [];
      });
      if (fit) _fitNavigationRoute(points);
    } on Object {
      if (mounted) {
        _showMessage(context.tr('That planned route could not be loaded.'));
      }
    } finally {
      if (mounted) setState(() => _isPreparing = false);
    }
  }

  Future<void> previewRoute(SavedRoute route) => _loadPlannedRoute(route);

  LatLng? get plannerStart =>
      _currentPoint == null ? null : _latLng(_currentPoint!);

  void _startClock() {
    _clock?.cancel();
    _clock = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _openLocationSettings() async {
    switch (_locationSettingsTarget) {
      case LocationSettingsTarget.app:
        await _locationService.openSettings();
        return;
      case LocationSettingsTarget.services:
        await _locationService.openLocationSettings();
        return;
      case null:
        return;
    }
  }

  String _newClientId() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes
        .map((byte) => byte.toRadixString(16).padLeft(2, '0'))
        .join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-'
        '${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  LatLng _latLng(TrackedPoint point) => LatLng(point.latitude, point.longitude);

  void _toggleGlanceNavigator() {
    setState(() {
      _showGlanceNavigator = !_showGlanceNavigator;
      if (_draft != null) {
        _ridePanelExpanded = !_showGlanceNavigator;
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(_stopLocationStream());
    _headingSubscription?.cancel();
    _clock?.cancel();
    _displayHeading.dispose();
    _mapController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final draft = _draft;
    final navigationPoints = _approachPoints.isEmpty
        ? _plannedPoints
        : [..._approachPoints, ..._plannedPoints];
    final recordedPoints =
        draft?.points.map(_latLng).toList() ?? const <LatLng>[];
    final current = _currentPoint;

    return Stack(
      children: [
        if (_showGlanceNavigator && navigationPoints.isNotEmpty)
          ValueListenableBuilder<double?>(
            valueListenable: _displayHeading,
            builder: (context, heading, _) => GlanceNavigator(
              route: navigationPoints,
              currentPoint: current,
              recordedPoints: draft?.points ?? const [],
              routeName:
                  draft?.plannedRouteName ??
                  _selectedRoute?.name ??
                  context.tr('Planned route'),
              headingDegrees: heading,
              bottomInset: _ridePanelExpanded ? 205 : 88,
            ),
          )
        else
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: current == null
                  ? _fallbackCenter
                  : _latLng(current),
              initialZoom: 13,
              onMapReady: () {
                _mapReady = true;
                if (current != null) {
                  _mapController.move(_latLng(current), 15.5);
                }
              },
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.odo.odo_mobile',
              ),
              if (_approachPoints.isNotEmpty)
                PolylineLayer(
                  polylines: [
                    Polyline(
                      points: _approachPoints,
                      color: Theme.of(context).odoSuccess,
                      strokeWidth: 6,
                      borderColor: Colors.white.withValues(alpha: 0.8),
                      borderStrokeWidth: 2,
                    ),
                  ],
                ),
              if (_plannedPoints.isNotEmpty)
                PolylineLayer(
                  polylines: [
                    Polyline(
                      points: _plannedPoints,
                      color: OdoColors.info.withValues(alpha: 0.85),
                      strokeWidth: 6,
                      borderColor: Colors.white.withValues(alpha: 0.8),
                      borderStrokeWidth: 2,
                    ),
                  ],
                ),
              if (recordedPoints.length > 1)
                PolylineLayer(
                  polylines: [
                    Polyline(
                      points: recordedPoints,
                      color: OdoColors.forest,
                      strokeWidth: 7,
                      borderColor: OdoColors.lime,
                      borderStrokeWidth: 2,
                    ),
                  ],
                ),
              if (draft?.mode == RideMode.territory &&
                  recordedPoints.length > 2)
                PolygonLayer(
                  polygons: [
                    Polygon(
                      points: recordedPoints,
                      color: OdoColors.forest,
                      borderColor: OdoColors.lime,
                      borderStrokeWidth: 3,
                    ),
                  ],
                ),
              if (current != null)
                MarkerLayer(
                  markers: [
                    Marker(
                      point: _latLng(current),
                      width: 42,
                      height: 42,
                      child: Container(
                        decoration: BoxDecoration(
                          color: OdoColors.forest,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 4),
                          boxShadow: const [
                            BoxShadow(color: Colors.black26, blurRadius: 8),
                          ],
                        ),
                        child: ValueListenableBuilder<double?>(
                          valueListenable: _displayHeading,
                          child: const Icon(
                            Icons.navigation_rounded,
                            size: 20,
                            color: OdoColors.lime,
                          ),
                          builder: (context, heading, child) =>
                              Transform.rotate(
                                angle: (heading ?? 0) * pi / 180,
                                child: child,
                              ),
                        ),
                      ),
                    ),
                  ],
                ),
              Align(
                alignment: Alignment.bottomRight,
                child: Padding(
                  padding: EdgeInsets.only(
                    right: 8,
                    bottom: _ridePanelExpanded ? 210 : 88,
                  ),
                  child: const DecoratedBox(
                    decoration: BoxDecoration(color: Color(0xBFFFFFFF)),
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                      child: Text(
                        '© OpenStreetMap contributors',
                        style: TextStyle(fontSize: 9, color: Colors.black87),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        if (navigationPoints.isNotEmpty)
          Positioned(
            top: 14,
            left: 14,
            child: _DisplayModeButton(
              showGlanceNavigator: _showGlanceNavigator,
              onPressed: _toggleGlanceNavigator,
            ),
          ),
        if (!_showGlanceNavigator)
          Positioned(
            top: 14,
            right: 14,
            child: FloatingActionButton.small(
              heroTag: 'recenter-map',
              tooltip: context.tr('Center on my location'),
              onPressed: () => _locateUser(moveMap: true),
              child: const Icon(Icons.my_location_rounded),
            ),
          ),
        if (_locationMessage != null)
          Positioned(
            top: navigationPoints.isEmpty ? 14 : 64,
            left: 14,
            right: 72,
            child: Material(
              color: Theme.of(context).colorScheme.surface,
              elevation: 4,
              borderRadius: BorderRadius.circular(14),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
                child: Row(
                  children: [
                    Icon(
                      Icons.location_off_rounded,
                      color: Theme.of(context).colorScheme.error,
                    ),
                    const SizedBox(width: 10),
                    Expanded(child: Text(_locationMessage!)),
                    if (_locationSettingsTarget != null)
                      TextButton(
                        onPressed: _openLocationSettings,
                        child: Text(context.tr('Settings')),
                      ),
                  ],
                ),
              ),
            ),
          ),
        Align(
          alignment: Alignment.bottomCenter,
          child: _RidePanel(
            draft: draft,
            selectedRoute: _selectedRoute,
            isBusy: _isPreparing || _isFinishing,
            expanded: _ridePanelExpanded,
            onExpandedChanged: (expanded) =>
                setState(() => _ridePanelExpanded = expanded),
            onStartFreeRide: () => _startRide(),
            onStartTerritory: () => _startRide(mode: RideMode.territory),
            onChooseRoute: _showRoutePicker,
            onStartPlannedRide: _selectedRoute == null
                ? null
                : () => _startRide(plannedRoute: _selectedRoute),
            onClearPlannedRoute: () => setState(() {
              _selectedRoute = null;
              _plannedPoints = const [];
              _approachPoints = const [];
              _showGlanceNavigator = false;
            }),
            onPause: _pauseRide,
            onResume: _resumeRide,
            onFinish: _finishRide,
            onCancel: _cancelRide,
          ),
        ),
        if (_isPreparing || _isFinishing)
          const Positioned.fill(
            child: IgnorePointer(
              child: ColoredBox(
                color: Color(0x22000000),
                child: Center(child: CircularProgressIndicator()),
              ),
            ),
          ),
      ],
    );
  }
}

class _DisplayModeButton extends StatelessWidget {
  const _DisplayModeButton({
    required this.showGlanceNavigator,
    required this.onPressed,
  });

  final bool showGlanceNavigator;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: showGlanceNavigator
          ? OdoColors.lime
          : Theme.of(context).colorScheme.surface,
      elevation: 5,
      borderRadius: BorderRadius.circular(99),
      child: InkWell(
        borderRadius: BorderRadius.circular(99),
        onTap: onPressed,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                showGlanceNavigator
                    ? Icons.map_outlined
                    : Icons.explore_rounded,
                size: 18,
                color: showGlanceNavigator
                    ? OdoColors.forestDeep
                    : Theme.of(context).colorScheme.onSurface,
              ),
              const SizedBox(width: 7),
              Text(
                showGlanceNavigator
                    ? context.tr('Map view')
                    : context.tr('Glance view'),
                style: TextStyle(
                  color: showGlanceNavigator
                      ? OdoColors.forestDeep
                      : Theme.of(context).colorScheme.onSurface,
                  fontSize: 12,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RidePanel extends StatelessWidget {
  const _RidePanel({
    required this.draft,
    required this.selectedRoute,
    required this.isBusy,
    required this.expanded,
    required this.onExpandedChanged,
    required this.onStartFreeRide,
    required this.onStartTerritory,
    required this.onChooseRoute,
    required this.onStartPlannedRide,
    required this.onClearPlannedRoute,
    required this.onPause,
    required this.onResume,
    required this.onFinish,
    required this.onCancel,
  });

  final RideDraft? draft;
  final SavedRoute? selectedRoute;
  final bool isBusy;
  final bool expanded;
  final ValueChanged<bool> onExpandedChanged;
  final VoidCallback onStartFreeRide;
  final VoidCallback onStartTerritory;
  final VoidCallback onChooseRoute;
  final VoidCallback? onStartPlannedRide;
  final VoidCallback onClearPlannedRoute;
  final VoidCallback onPause;
  final VoidCallback onResume;
  final VoidCallback onFinish;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final draft = this.draft;
    return Material(
      color: Theme.of(context).colorScheme.surface,
      elevation: 16,
      borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      child: SafeArea(
        top: false,
        child: AnimatedSize(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          alignment: Alignment.bottomCenter,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 14),
            child: draft == null ? _idle(context) : _active(context, draft),
          ),
        ),
      ),
    );
  }

  Widget _idle(BuildContext context) {
    final selected = selectedRoute;
    if (selected != null) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      context.tr('PLANNED RIDE'),
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1.2,
                      ),
                    ),
                    Text(
                      selected.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    Text(
                      '${formatDistance(selected.distanceMeters, russian: context.appLocale == AppLocale.ru)} · ${formatDuration(selected.durationSeconds, russian: context.appLocale == AppLocale.ru)}',
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: context.tr('Clear planned route'),
                onPressed: onClearPlannedRoute,
                icon: const Icon(Icons.close_rounded),
              ),
              IconButton(
                key: const Key('planned-ride-panel-toggle'),
                tooltip: context.tr(
                  expanded ? 'Collapse ride controls' : 'Expand ride controls',
                ),
                onPressed: () => onExpandedChanged(!expanded),
                icon: Icon(
                  expanded
                      ? Icons.keyboard_arrow_down_rounded
                      : Icons.keyboard_arrow_up_rounded,
                ),
              ),
            ],
          ),
          if (expanded) ...[
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: isBusy ? null : onStartPlannedRide,
              icon: const Icon(Icons.play_arrow_rounded),
              label: Text(context.tr('Start this route')),
            ),
          ],
        ],
      );
    }

    return RideStartPanel(
      expanded: expanded,
      isBusy: isBusy,
      onExpandedChanged: onExpandedChanged,
      onStartFreeRide: onStartFreeRide,
      onStartTerritory: onStartTerritory,
      onChooseRoute: onChooseRoute,
    );
  }

  Widget _active(BuildContext context, RideDraft draft) {
    final paused = draft.status == RideStatus.paused;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: paused ? Colors.orange : Colors.red,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 8),
            Text(
              paused
                  ? context.tr('RIDE PAUSED')
                  : draft.mode == RideMode.territory
                  ? context.tr('CAPTURING TERRITORY')
                  : context.tr('RECORDING RIDE'),
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w900,
                letterSpacing: 1.2,
              ),
            ),
            if (draft.plannedRouteName != null) ...[
              const Spacer(),
              Flexible(
                child: Text(
                  draft.plannedRouteName!,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ] else
              const Spacer(),
            IconButton(
              tooltip: context.tr(
                expanded ? 'Collapse ride controls' : 'Expand ride controls',
              ),
              onPressed: () => onExpandedChanged(!expanded),
              icon: Icon(
                expanded
                    ? Icons.keyboard_arrow_down_rounded
                    : Icons.keyboard_arrow_up_rounded,
              ),
            ),
          ],
        ),
        if (expanded) ...[
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _SummaryValue(
                  label: context.tr('TIME'),
                  value: _formatClock(draft.elapsedSeconds(DateTime.now())),
                ),
              ),
              Expanded(
                child: _SummaryValue(
                  label: context.tr('DISTANCE'),
                  value: formatDistance(
                    draft.distanceMeters,
                    russian: context.appLocale == AppLocale.ru,
                  ),
                ),
              ),
              Expanded(
                child: _SummaryValue(
                  label: context.tr('AVG SPEED'),
                  value: _averageSpeed(
                    draft,
                    russian: context.appLocale == AppLocale.ru,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 13),
          Row(
            children: [
              IconButton.filledTonal(
                tooltip: context.tr('Discard ride'),
                onPressed: isBusy ? null : onCancel,
                icon: const Icon(Icons.delete_outline_rounded),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(50),
                  ),
                  onPressed: isBusy ? null : (paused ? onResume : onPause),
                  icon: Icon(
                    paused ? Icons.play_arrow_rounded : Icons.pause_rounded,
                  ),
                  label: Text(
                    paused ? context.tr('Resume') : context.tr('Pause'),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(50),
                  ),
                  onPressed: isBusy ? null : onFinish,
                  icon: const Icon(Icons.stop_rounded),
                  label: Text(context.tr('Finish')),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  String _formatClock(int seconds) {
    final hours = seconds ~/ 3600;
    final minutes = (seconds % 3600) ~/ 60;
    final remainingSeconds = seconds % 60;
    return [
      hours,
      minutes,
      remainingSeconds,
    ].map((part) => part.toString().padLeft(2, '0')).join(':');
  }

  String _averageSpeed(RideDraft draft, {required bool russian}) {
    final seconds = draft.elapsedSeconds(DateTime.now());
    final unit = russian ? 'км/ч' : 'km/h';
    if (seconds == 0) return '0.0 $unit';
    return '${(draft.distanceMeters / seconds * 3.6).toStringAsFixed(1)} $unit';
  }
}

class _SummaryValue extends StatelessWidget {
  const _SummaryValue({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          label,
          style: TextStyle(
            color: Theme.of(context).textTheme.bodyMedium?.color,
            fontSize: 9,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.8,
          ),
        ),
        const SizedBox(height: 3),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            value,
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
          ),
        ),
      ],
    );
  }
}

class _EmptyRoutePicker extends StatelessWidget {
  const _EmptyRoutePicker({required this.error, required this.onRefresh});

  final String? error;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.route_outlined, size: 48),
            const SizedBox(height: 12),
            Text(
              error == null
                  ? context.tr('No saved routes yet')
                  : context.tr('Routes could not be loaded'),
              style: Theme.of(context).textTheme.titleLarge,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6),
            Text(
              error == null
                  ? context.tr(
                      'Create a route with the plus button first.',
                    )
                  : context.tr(error!),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 16),
            FilledButton.tonal(
              onPressed: () => onRefresh(),
              child: Text(context.tr('Refresh')),
            ),
          ],
        ),
      ),
    );
  }
}
