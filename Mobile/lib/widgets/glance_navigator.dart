import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart' show LatLng;

import '../i18n/locale_controller.dart';
import '../profile/profile_formatters.dart';
import '../theme/odo_theme.dart';
import '../tracking/tracking_models.dart';

enum GlanceNavigationMode { route, compass }

enum GlanceCue { straight, left, right, arrive }

class GlanceNavigationSnapshot {
  const GlanceNavigationSnapshot({
    required this.closestIndex,
    required this.progress,
    required this.remainingMeters,
    required this.nextCueMeters,
    required this.cue,
    required this.headingDegrees,
    required this.destinationBearingDegrees,
    required this.destinationDirectMeters,
  });

  factory GlanceNavigationSnapshot.calculate({
    required List<LatLng> route,
    required LatLng current,
    double? headingDegrees,
  }) {
    if (route.isEmpty) {
      return GlanceNavigationSnapshot(
        closestIndex: 0,
        progress: 0,
        remainingMeters: 0,
        nextCueMeters: 0,
        cue: GlanceCue.arrive,
        headingDegrees: headingDegrees ?? 0,
        destinationBearingDegrees: 0,
        destinationDirectMeters: 0,
      );
    }

    var closestIndex = 0;
    var closestDistance = double.infinity;
    for (var index = 0; index < route.length; index += 1) {
      final distance = _distanceMeters(current, route[index]);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    }

    final segmentDistances = <double>[];
    var totalMeters = 0.0;
    for (var index = 1; index < route.length; index += 1) {
      final distance = _distanceMeters(route[index - 1], route[index]);
      segmentDistances.add(distance);
      totalMeters += distance;
    }

    var completedMeters = 0.0;
    for (var index = 0; index < closestIndex; index += 1) {
      completedMeters += segmentDistances[index];
    }
    var remainingMeters = 0.0;
    for (
      var index = closestIndex;
      index < segmentDistances.length;
      index += 1
    ) {
      remainingMeters += segmentDistances[index];
    }

    final fallbackHeading = closestIndex < route.length - 1
        ? _bearingDegrees(route[closestIndex], route[closestIndex + 1])
        : (closestIndex > 0
              ? _bearingDegrees(route[closestIndex - 1], route[closestIndex])
              : 0.0);

    var cue = GlanceCue.arrive;
    var cueMeters = remainingMeters;
    var distanceFromCurrent = 0.0;
    for (var index = closestIndex + 1; index < route.length - 1; index += 1) {
      distanceFromCurrent += _distanceMeters(route[index - 1], route[index]);
      if (distanceFromCurrent < 20) continue;
      final incoming = _bearingDegrees(route[index - 1], route[index]);
      final outgoing = _bearingDegrees(route[index], route[index + 1]);
      final delta = _signedAngle(outgoing - incoming);
      if (delta.abs() < 28) continue;
      cue = delta > 0 ? GlanceCue.right : GlanceCue.left;
      cueMeters = distanceFromCurrent;
      break;
    }
    if (cue == GlanceCue.arrive && remainingMeters > 35) {
      cue = GlanceCue.straight;
    }

    final destination = route.last;
    return GlanceNavigationSnapshot(
      closestIndex: closestIndex,
      progress: totalMeters <= 0
          ? 0
          : (completedMeters / totalMeters).clamp(0, 1),
      remainingMeters: remainingMeters,
      nextCueMeters: cueMeters,
      cue: cue,
      headingDegrees: headingDegrees ?? fallbackHeading,
      destinationBearingDegrees: _bearingDegrees(current, destination),
      destinationDirectMeters: _distanceMeters(current, destination),
    );
  }

  final int closestIndex;
  final double progress;
  final double remainingMeters;
  final double nextCueMeters;
  final GlanceCue cue;
  final double headingDegrees;
  final double destinationBearingDegrees;
  final double destinationDirectMeters;

  double get compassAngleRadians =>
      _signedAngle(destinationBearingDegrees - headingDegrees) * math.pi / 180;

  double get headingAngleRadians => headingDegrees * math.pi / 180;
}

class GlanceNavigator extends StatelessWidget {
  const GlanceNavigator({
    super.key,
    required this.route,
    required this.currentPoint,
    required this.recordedPoints,
    required this.routeName,
    required this.mode,
    this.headingDegrees,
    this.bottomInset = 88,
  });

  final List<LatLng> route;
  final TrackedPoint? currentPoint;
  final List<TrackedPoint> recordedPoints;
  final String routeName;
  final GlanceNavigationMode mode;
  final double? headingDegrees;
  final double bottomInset;

  @override
  Widget build(BuildContext context) {
    final russian = context.appLocale == AppLocale.ru;
    final current = currentPoint == null
        ? route.first
        : LatLng(currentPoint!.latitude, currentPoint!.longitude);
    final heading = _resolvedHeading(current);
    final snapshot = GlanceNavigationSnapshot.calculate(
      route: route,
      current: current,
      headingDegrees: heading,
    );

    return ColoredBox(
      color: const Color(0xFF050807),
      child: SafeArea(
        bottom: false,
        child: AnimatedPadding(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          padding: EdgeInsets.fromLTRB(10, 64, 10, bottomInset),
          child: Column(
            children: [
              if (mode == GlanceNavigationMode.route) ...[
                Text(
                  routeName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 14),
              ],
              Expanded(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final diameter = math.min(
                      constraints.maxWidth,
                      constraints.maxHeight,
                    );
                    return Center(
                      child: SizedBox.square(
                        key: const Key('glance-navigation-dial'),
                        dimension: diameter,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: const Color(0xFF111614),
                            border: Border.all(
                              color: const Color(0xFF35413B),
                              width: 3,
                            ),
                            boxShadow: const [
                              BoxShadow(
                                color: Color(0x99000000),
                                blurRadius: 28,
                                offset: Offset(0, 14),
                              ),
                            ],
                          ),
                          child: ClipOval(
                            child: mode == GlanceNavigationMode.route
                                ? _RouteDial(
                                    route: route,
                                    current: current,
                                    snapshot: snapshot,
                                  )
                                : _CompassDial(
                                    snapshot: snapshot,
                                    routeName: routeName,
                                  ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 16),
              if (mode == GlanceNavigationMode.route)
                _RouteGuidancePanel(snapshot: snapshot)
              else
                Text(
                  context.tr('Choose your way · {distance} direct', {
                    'distance': formatDistance(
                      snapshot.destinationDirectMeters,
                      russian: russian,
                    ),
                  }),
                  style: const TextStyle(
                    color: Color(0xFFB8C2BD),
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  double? _resolvedHeading(LatLng current) {
    if (headingDegrees != null && headingDegrees!.isFinite) {
      return headingDegrees;
    }
    final sensorHeading = currentPoint?.headingDegrees;
    if (sensorHeading != null && sensorHeading >= 0) return sensorHeading;
    if (recordedPoints.length >= 2) {
      final previous = recordedPoints[recordedPoints.length - 2];
      final latest = recordedPoints.last;
      if (distanceBetween(previous, latest) >= 2) {
        return _bearingDegrees(
          LatLng(previous.latitude, previous.longitude),
          LatLng(latest.latitude, latest.longitude),
        );
      }
    }
    if (route.length >= 2) {
      final snapshot = GlanceNavigationSnapshot.calculate(
        route: route,
        current: current,
      );
      return snapshot.headingDegrees;
    }
    return null;
  }
}

class _RouteDial extends StatelessWidget {
  const _RouteDial({
    required this.route,
    required this.current,
    required this.snapshot,
  });

  final List<LatLng> route;
  final LatLng current;
  final GlanceNavigationSnapshot snapshot;

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        CustomPaint(
          painter: _RouteDialPainter(
            route: route,
            current: current,
            closestIndex: snapshot.closestIndex,
          ),
        ),
        Center(
          child: Transform.rotate(
            key: const Key('route-heading-arrow'),
            angle: snapshot.headingAngleRadians,
            child: const Icon(
              Icons.navigation_rounded,
              color: OdoColors.lime,
              size: 48,
              shadows: [Shadow(color: Colors.black, blurRadius: 10)],
            ),
          ),
        ),
      ],
    );
  }
}

class _RouteGuidancePanel extends StatelessWidget {
  const _RouteGuidancePanel({required this.snapshot});

  final GlanceNavigationSnapshot snapshot;

  @override
  Widget build(BuildContext context) {
    final russian = context.appLocale == AppLocale.ru;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 13),
      decoration: BoxDecoration(
        color: const Color(0xFF111614),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFF35413B)),
      ),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: const BoxDecoration(
                  color: OdoColors.lime,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  _cueIcon(snapshot.cue),
                  color: OdoColors.forestDeep,
                  size: 30,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _cueLabel(context, snapshot.cue),
                      style: const TextStyle(
                        color: Color(0xFFB8C2BD),
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      formatDistance(snapshot.nextCueMeters, russian: russian),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 24,
                        height: 1,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                formatDistance(snapshot.remainingMeters, russian: russian),
                style: const TextStyle(
                  color: Color(0xFFB8C2BD),
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 13),
          ClipRRect(
            borderRadius: BorderRadius.circular(99),
            child: LinearProgressIndicator(
              minHeight: 5,
              value: snapshot.progress,
              backgroundColor: Colors.white24,
              valueColor: const AlwaysStoppedAnimation(OdoColors.lime),
            ),
          ),
        ],
      ),
    );
  }
}

class _CompassDial extends StatelessWidget {
  const _CompassDial({required this.snapshot, required this.routeName});

  final GlanceNavigationSnapshot snapshot;
  final String routeName;

  @override
  Widget build(BuildContext context) {
    final russian = context.appLocale == AppLocale.ru;
    return Stack(
      fit: StackFit.expand,
      children: [
        CustomPaint(painter: _CompassDialPainter()),
        Positioned(
          top: 28,
          left: 44,
          right: 44,
          child: Text(
            routeName,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 13,
              fontWeight: FontWeight.w900,
            ),
          ),
        ),
        Center(
          child: Transform.rotate(
            angle: snapshot.compassAngleRadians,
            child: const Icon(
              Icons.navigation_rounded,
              size: 118,
              color: OdoColors.lime,
              shadows: [Shadow(color: Colors.black, blurRadius: 18)],
            ),
          ),
        ),
        Positioned(
          left: 40,
          right: 40,
          bottom: 35,
          child: Column(
            children: [
              Text(
                formatDistance(
                  snapshot.destinationDirectMeters,
                  russian: russian,
                ),
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 28,
                  fontWeight: FontWeight.w900,
                ),
              ),
              Text(
                context.tr('DIRECT TO DESTINATION'),
                style: const TextStyle(
                  color: Color(0xFFAAB5AF),
                  fontSize: 9,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.1,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _RouteDialPainter extends CustomPainter {
  _RouteDialPainter({
    required this.route,
    required this.current,
    required this.closestIndex,
  });

  final List<LatLng> route;
  final LatLng current;
  final int closestIndex;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final scale = size.shortestSide * 0.38 / 260;
    final path = Path();
    var hasPoint = false;

    for (
      var index = math.max(0, closestIndex - 3);
      index < route.length;
      index += 1
    ) {
      final offset = _project(route[index], current, scale);
      final point = center + offset;
      if (!hasPoint) {
        path.moveTo(point.dx, point.dy);
        hasPoint = true;
      } else {
        path.lineTo(point.dx, point.dy);
      }
      if (_distanceMeters(current, route[index]) > 650 &&
          index > closestIndex + 3) {
        break;
      }
    }

    canvas.drawPath(
      path,
      Paint()
        ..color = Colors.black.withValues(alpha: 0.75)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 12
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
    canvas.drawPath(
      path,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 6
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );

    canvas.drawCircle(
      center,
      37,
      Paint()
        ..color = Colors.black.withValues(alpha: 0.26)
        ..style = PaintingStyle.fill,
    );
  }

  Offset _project(LatLng point, LatLng origin, double scale) {
    final meanLatitude = (point.latitude + origin.latitude) / 2 * math.pi / 180;
    final east =
        (point.longitude - origin.longitude) * 111320 * math.cos(meanLatitude);
    final north = (point.latitude - origin.latitude) * 110540;
    final rawX = east;
    final rawY = -north;
    return Offset(rawX * scale, rawY * scale);
  }

  @override
  bool shouldRepaint(_RouteDialPainter oldDelegate) {
    return oldDelegate.current != current ||
        oldDelegate.closestIndex != closestIndex ||
        oldDelegate.route != route;
  }
}

class _CompassDialPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final paint = Paint()
      ..color = const Color(0xFF34413A)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    for (final ratio in [0.26, 0.4]) {
      canvas.drawCircle(center, size.shortestSide * ratio, paint);
    }
    for (var index = 0; index < 12; index += 1) {
      final angle = index * math.pi / 6;
      final outer = size.shortestSide * 0.44;
      final inner = index % 3 == 0 ? outer - 14 : outer - 7;
      canvas.drawLine(
        center + Offset(math.sin(angle) * inner, -math.cos(angle) * inner),
        center + Offset(math.sin(angle) * outer, -math.cos(angle) * outer),
        paint..strokeWidth = index % 3 == 0 ? 2 : 1,
      );
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

IconData _cueIcon(GlanceCue cue) => switch (cue) {
  GlanceCue.left => Icons.turn_left_rounded,
  GlanceCue.right => Icons.turn_right_rounded,
  GlanceCue.straight => Icons.straight_rounded,
  GlanceCue.arrive => Icons.flag_rounded,
};

String _cueLabel(BuildContext context, GlanceCue cue) => switch (cue) {
  GlanceCue.left => context.tr('Route bends left'),
  GlanceCue.right => context.tr('Route bends right'),
  GlanceCue.straight => context.tr('Continue on route'),
  GlanceCue.arrive => context.tr('Destination ahead'),
};

double _distanceMeters(LatLng first, LatLng second) {
  const earthRadiusMeters = 6371000.0;
  final latitude1 = first.latitude * math.pi / 180;
  final latitude2 = second.latitude * math.pi / 180;
  final deltaLatitude = (second.latitude - first.latitude) * math.pi / 180;
  final deltaLongitude = (second.longitude - first.longitude) * math.pi / 180;
  final a =
      math.sin(deltaLatitude / 2) * math.sin(deltaLatitude / 2) +
      math.cos(latitude1) *
          math.cos(latitude2) *
          math.sin(deltaLongitude / 2) *
          math.sin(deltaLongitude / 2);
  return earthRadiusMeters * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
}

double _bearingDegrees(LatLng first, LatLng second) {
  final latitude1 = first.latitude * math.pi / 180;
  final latitude2 = second.latitude * math.pi / 180;
  final deltaLongitude = (second.longitude - first.longitude) * math.pi / 180;
  final y = math.sin(deltaLongitude) * math.cos(latitude2);
  final x =
      math.cos(latitude1) * math.sin(latitude2) -
      math.sin(latitude1) * math.cos(latitude2) * math.cos(deltaLongitude);
  return (math.atan2(y, x) * 180 / math.pi + 360) % 360;
}

double _signedAngle(double angle) => (angle + 540) % 360 - 180;
