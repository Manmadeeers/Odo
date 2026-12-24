enum RouteProfile { fastest, bike, hybrid }

class RoutePoint {
  const RoutePoint({required this.latitude, required this.longitude});

  final double latitude;
  final double longitude;

  Map<String, double> toJson() => {'lat': latitude, 'lon': longitude};

  factory RoutePoint.fromJson(Map<String, dynamic> json) => RoutePoint(
    latitude: (json['lat'] as num).toDouble(),
    longitude: (json['lon'] as num).toDouble(),
  );
}

class DestinationMatch {
  const DestinationMatch({
    required this.label,
    required this.context,
    required this.point,
  });

  factory DestinationMatch.fromJson(Map<String, dynamic> json) =>
      DestinationMatch(
        label: json['label'] as String,
        context: json['context'] as String,
        point: RoutePoint.fromJson(json['point'] as Map<String, dynamic>),
      );

  final String label;
  final String context;
  final RoutePoint point;
}

class RouteManeuver {
  const RouteManeuver({
    required this.instruction,
    required this.distanceMeters,
    required this.durationSeconds,
    required this.beginShapeIndex,
    required this.endShapeIndex,
    required this.type,
  });

  factory RouteManeuver.fromJson(Map<String, dynamic> json) {
    return RouteManeuver(
      instruction: json['instruction'] as String,
      distanceMeters: json['distanceMeters'] as int,
      durationSeconds: json['durationSeconds'] as int,
      beginShapeIndex: json['beginShapeIndex'] as int,
      endShapeIndex: json['endShapeIndex'] as int,
      type: json['type'] as int,
    );
  }

  final String instruction;
  final int distanceMeters;
  final int durationSeconds;
  final int beginShapeIndex;
  final int endShapeIndex;
  final int type;
}

class RouteLeg {
  const RouteLeg({
    required this.distanceMeters,
    required this.durationSeconds,
    required this.encodedPolyline,
    required this.maneuvers,
  });

  factory RouteLeg.fromJson(Map<String, dynamic> json) {
    return RouteLeg(
      distanceMeters: json['distanceMeters'] as int,
      durationSeconds: json['durationSeconds'] as int,
      encodedPolyline: json['encodedPolyline'] as String,
      maneuvers: (json['maneuvers'] as List<dynamic>)
          .map((item) => RouteManeuver.fromJson(item as Map<String, dynamic>))
          .toList(growable: false),
    );
  }

  final int distanceMeters;
  final int durationSeconds;
  final String encodedPolyline;
  final List<RouteManeuver> maneuvers;
}

class RoutePreview {
  const RoutePreview({
    required this.distanceMeters,
    required this.durationSeconds,
    required this.polylinePrecision,
    required this.legs,
  });

  factory RoutePreview.fromJson(Map<String, dynamic> json) {
    return RoutePreview(
      distanceMeters: json['distanceMeters'] as int,
      durationSeconds: json['durationSeconds'] as int,
      polylinePrecision: json['polylinePrecision'] as int,
      legs: (json['legs'] as List<dynamic>)
          .map((item) => RouteLeg.fromJson(item as Map<String, dynamic>))
          .toList(growable: false),
    );
  }

  final int distanceMeters;
  final int durationSeconds;
  final int polylinePrecision;
  final List<RouteLeg> legs;
}

enum SavedRouteStatus { planned, completed }

class SavedRoute {
  const SavedRoute({
    required this.id,
    required this.name,
    required this.distanceMeters,
    required this.durationSeconds,
    required this.waypointCount,
    required this.createdAt,
    required this.status,
    required this.completedAt,
    required this.isShared,
    required this.sharedAt,
  });

  factory SavedRoute.fromJson(Map<String, dynamic> json) {
    return SavedRoute(
      id: json['id'] as String,
      name: json['name'] as String,
      distanceMeters: json['distanceMeters'] as int,
      durationSeconds: json['durationSeconds'] as int,
      waypointCount: json['waypointCount'] as int,
      createdAt: DateTime.parse(json['createdAt'] as String),
      status: SavedRouteStatus.values.byName(
        json['status'] as String? ?? SavedRouteStatus.planned.name,
      ),
      completedAt: json['completedAt'] == null
          ? null
          : DateTime.parse(json['completedAt'] as String),
      isShared: json['isShared'] as bool,
      sharedAt: json['sharedAt'] == null
          ? null
          : DateTime.parse(json['sharedAt'] as String),
    );
  }

  final String id;
  final String name;
  final int distanceMeters;
  final int durationSeconds;
  final int waypointCount;
  final DateTime createdAt;
  final SavedRouteStatus status;
  final DateTime? completedAt;
  final bool isShared;
  final DateTime? sharedAt;
}

class SavedRouteDetail {
  const SavedRouteDetail({required this.route, required this.encodedPolylines});

  factory SavedRouteDetail.fromJson(Map<String, dynamic> json) {
    return SavedRouteDetail(
      route: SavedRoute.fromJson(json),
      encodedPolylines: (json['encodedPolylines'] as List<dynamic>)
          .cast<String>(),
    );
  }

  final SavedRoute route;
  final List<String> encodedPolylines;
}

class GpxRouteDownload {
  const GpxRouteDownload({required this.filename, required this.content});

  final String filename;
  final String content;
}
