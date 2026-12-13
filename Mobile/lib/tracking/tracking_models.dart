import 'dart:math' as math;

import '../routing/routing_models.dart';

class TrackedPoint {
  const TrackedPoint({
    required this.latitude,
    required this.longitude,
    required this.recordedAt,
    required this.accuracyMeters,
    this.altitudeMeters,
    this.speedMetersPerSecond,
    this.headingDegrees,
  });

  factory TrackedPoint.fromJson(Map<String, dynamic> json) => TrackedPoint(
    latitude: (json['lat'] as num).toDouble(),
    longitude: (json['lon'] as num).toDouble(),
    recordedAt: DateTime.parse(json['recordedAt'] as String),
    accuracyMeters: (json['accuracyMeters'] as num).toDouble(),
    altitudeMeters: (json['altitudeMeters'] as num?)?.toDouble(),
    speedMetersPerSecond: (json['speedMetersPerSecond'] as num?)?.toDouble(),
    headingDegrees: (json['headingDegrees'] as num?)?.toDouble(),
  );

  final double latitude;
  final double longitude;
  final DateTime recordedAt;
  final double accuracyMeters;
  final double? altitudeMeters;
  final double? speedMetersPerSecond;
  final double? headingDegrees;

  Map<String, Object?> toJson() => {
    'lat': latitude,
    'lon': longitude,
    'recordedAt': recordedAt.toUtc().toIso8601String(),
    'accuracyMeters': accuracyMeters,
    'altitudeMeters': altitudeMeters,
    'speedMetersPerSecond': speedMetersPerSecond,
    'headingDegrees': headingDegrees,
  };
}

enum RideStatus { recording, paused }

enum RideMode { ride, territory }

class RideDraft {
  const RideDraft({
    required this.clientId,
    required this.startedAt,
    required this.status,
    required this.activeDurationSeconds,
    required this.lastResumedAt,
    required this.distanceMeters,
    required this.points,
    this.mode = RideMode.ride,
    this.approachPoints = const [],
    this.plannedRouteId,
    this.plannedRouteName,
  });

  factory RideDraft.start({
    required String clientId,
    required DateTime now,
    String? plannedRouteId,
    String? plannedRouteName,
    List<RoutePoint> approachPoints = const [],
    RideMode mode = RideMode.ride,
  }) => RideDraft(
    clientId: clientId,
    startedAt: now,
    status: RideStatus.recording,
    activeDurationSeconds: 0,
    lastResumedAt: now,
    distanceMeters: 0,
    points: const [],
    mode: mode,
    approachPoints: approachPoints,
    plannedRouteId: plannedRouteId,
    plannedRouteName: plannedRouteName,
  );

  factory RideDraft.fromJson(Map<String, dynamic> json) => RideDraft(
    clientId: json['clientId'] as String,
    startedAt: DateTime.parse(json['startedAt'] as String),
    status: RideStatus.values.byName(json['status'] as String),
    activeDurationSeconds: json['activeDurationSeconds'] as int,
    lastResumedAt: json['lastResumedAt'] == null
        ? null
        : DateTime.parse(json['lastResumedAt'] as String),
    distanceMeters: (json['distanceMeters'] as num).toDouble(),
    points: (json['points'] as List<dynamic>)
        .map((item) => TrackedPoint.fromJson(item as Map<String, dynamic>))
        .toList(growable: false),
    mode: RideMode.values.byName(json['mode'] as String? ?? 'ride'),
    approachPoints: (json['approachPoints'] as List<dynamic>? ?? const [])
        .map((item) => RoutePoint.fromJson(item as Map<String, dynamic>))
        .toList(growable: false),
    plannedRouteId: json['plannedRouteId'] as String?,
    plannedRouteName: json['plannedRouteName'] as String?,
  );

  final String clientId;
  final DateTime startedAt;
  final RideStatus status;
  final int activeDurationSeconds;
  final DateTime? lastResumedAt;
  final double distanceMeters;
  final List<TrackedPoint> points;
  final RideMode mode;
  final List<RoutePoint> approachPoints;
  final String? plannedRouteId;
  final String? plannedRouteName;

  int elapsedSeconds(DateTime now) {
    final resumedAt = lastResumedAt;
    if (status != RideStatus.recording || resumedAt == null) {
      return activeDurationSeconds;
    }
    return activeDurationSeconds + now.difference(resumedAt).inSeconds;
  }

  RideDraft pause(DateTime now) => copyWith(
    status: RideStatus.paused,
    activeDurationSeconds: elapsedSeconds(now),
    clearLastResumedAt: true,
  );

  RideDraft resume(DateTime now) =>
      copyWith(status: RideStatus.recording, lastResumedAt: now);

  RideDraft addPoint(TrackedPoint point) {
    final previous = points.isEmpty ? null : points.last;
    final segment = previous == null ? 0.0 : distanceBetween(previous, point);
    return copyWith(
      distanceMeters: distanceMeters + segment,
      points: [...points, point],
    );
  }

  CompletedRide finish(DateTime now, {TrackedPoint? finalPoint}) =>
      CompletedRide(
        clientId: clientId,
        plannedRouteId: plannedRouteId,
        plannedRouteName: plannedRouteName,
        startedAt: startedAt,
        finishedAt: now,
        durationSeconds: elapsedSeconds(now),
        distanceMeters: distanceMeters.round(),
        points: finalPoint == null ? points : [...points, finalPoint],
        mode: mode,
        isSynced: false,
      );

  RideDraft copyWith({
    RideStatus? status,
    int? activeDurationSeconds,
    DateTime? lastResumedAt,
    bool clearLastResumedAt = false,
    double? distanceMeters,
    List<TrackedPoint>? points,
  }) => RideDraft(
    clientId: clientId,
    startedAt: startedAt,
    status: status ?? this.status,
    activeDurationSeconds: activeDurationSeconds ?? this.activeDurationSeconds,
    lastResumedAt: clearLastResumedAt
        ? null
        : (lastResumedAt ?? this.lastResumedAt),
    distanceMeters: distanceMeters ?? this.distanceMeters,
    points: points ?? this.points,
    mode: mode,
    approachPoints: approachPoints,
    plannedRouteId: plannedRouteId,
    plannedRouteName: plannedRouteName,
  );

  Map<String, Object?> toJson() => {
    'clientId': clientId,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'status': status.name,
    'activeDurationSeconds': activeDurationSeconds,
    'lastResumedAt': lastResumedAt?.toUtc().toIso8601String(),
    'distanceMeters': distanceMeters,
    'points': points.map((point) => point.toJson()).toList(),
    'mode': mode.name,
    'approachPoints': approachPoints.map((point) => point.toJson()).toList(),
    'plannedRouteId': plannedRouteId,
    'plannedRouteName': plannedRouteName,
  };
}

class CompletedRide {
  const CompletedRide({
    required this.clientId,
    required this.startedAt,
    required this.finishedAt,
    required this.durationSeconds,
    required this.distanceMeters,
    required this.points,
    required this.isSynced,
    this.mode = RideMode.ride,
    this.plannedRouteId,
    this.plannedRouteName,
    this.serverId,
  });

  factory CompletedRide.fromJson(Map<String, dynamic> json) => CompletedRide(
    clientId: json['clientId'] as String,
    plannedRouteId: json['plannedRouteId'] as String?,
    plannedRouteName: json['plannedRouteName'] as String?,
    startedAt: DateTime.parse(json['startedAt'] as String),
    finishedAt: DateTime.parse(json['finishedAt'] as String),
    durationSeconds: json['durationSeconds'] as int,
    distanceMeters: json['distanceMeters'] as int,
    points: (json['points'] as List<dynamic>)
        .map((item) => TrackedPoint.fromJson(item as Map<String, dynamic>))
        .toList(growable: false),
    isSynced: json['isSynced'] as bool? ?? false,
    mode: RideMode.values.byName(json['mode'] as String? ?? 'ride'),
    serverId: json['serverId'] as String?,
  );

  final String clientId;
  final String? plannedRouteId;
  final String? plannedRouteName;
  final DateTime startedAt;
  final DateTime finishedAt;
  final int durationSeconds;
  final int distanceMeters;
  final List<TrackedPoint> points;
  final bool isSynced;
  final RideMode mode;
  final String? serverId;

  CompletedRide synced(String id) => CompletedRide(
    clientId: clientId,
    plannedRouteId: plannedRouteId,
    plannedRouteName: plannedRouteName,
    startedAt: startedAt,
    finishedAt: finishedAt,
    durationSeconds: durationSeconds,
    distanceMeters: distanceMeters,
    points: points,
    isSynced: true,
    mode: mode,
    serverId: id,
  );

  Map<String, Object?> toJson() => {
    'clientId': clientId,
    'plannedRouteId': plannedRouteId,
    'plannedRouteName': plannedRouteName,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'finishedAt': finishedAt.toUtc().toIso8601String(),
    'durationSeconds': durationSeconds,
    'distanceMeters': distanceMeters,
    'points': points.map((point) => point.toJson()).toList(),
    'isSynced': isSynced,
    'mode': mode.name,
    'serverId': serverId,
  };
}

double distanceBetween(TrackedPoint first, TrackedPoint second) {
  const earthRadiusMeters = 6371000.0;
  final lat1 = first.latitude * math.pi / 180;
  final lat2 = second.latitude * math.pi / 180;
  final deltaLat = (second.latitude - first.latitude) * math.pi / 180;
  final deltaLon = (second.longitude - first.longitude) * math.pi / 180;
  final a =
      math.sin(deltaLat / 2) * math.sin(deltaLat / 2) +
      math.cos(lat1) *
          math.cos(lat2) *
          math.sin(deltaLon / 2) *
          math.sin(deltaLon / 2);
  return earthRadiusMeters * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
}
