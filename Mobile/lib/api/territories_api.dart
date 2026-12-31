import 'dart:convert';
import 'dart:ui';

import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';

import '../config/app_config.dart';
import 'api_exception.dart';

typedef TerritoryPolygon = ({List<LatLng> outer, List<List<LatLng>> holes});

class Territory {
  const Territory({
    required this.ownerName,
    required this.isOwn,
    required this.color,
    required this.polygons,
    required this.areaSquareMeters,
    required this.capturedAt,
  });

  final String ownerName;
  final bool isOwn;
  final Color color;
  final List<TerritoryPolygon> polygons;
  final int areaSquareMeters;
  final DateTime capturedAt;

  static List<LatLng> _ring(List coordinates) {
    if (coordinates.length < 3) {
      throw const FormatException('Invalid territory');
    }
    return coordinates
        .map((pair) {
          if (pair case [
            num longitude,
            num latitude,
          ] when longitude.abs() <= 180 && latitude.abs() <= 90) {
            return LatLng(latitude.toDouble(), longitude.toDouble());
          }
          throw const FormatException('Invalid territory coordinates');
        })
        .toList(growable: false);
  }

  factory Territory.fromJson(Map<String, dynamic> json) {
    final color = json['color'] as String;
    final parts =
        json['polygons'] as List? ??
        [
          [json['coordinates']],
        ];
    if (!RegExp(r'^#[a-fA-F0-9]{6}$').hasMatch(color) || parts.isEmpty) {
      throw const FormatException('Invalid territory');
    }
    return Territory(
      ownerName: json['ownerName'] as String,
      isOwn: json['isOwn'] as bool,
      color: Color(int.parse('ff${color.substring(1)}', radix: 16)),
      polygons: [
        for (final rings in parts.cast<List>())
          (
            outer: _ring(rings.first as List),
            holes: rings.skip(1).cast<List>().map(_ring).toList(),
          ),
      ],
      areaSquareMeters: json['areaSquareMeters'] as int,
      capturedAt: DateTime.parse(json['capturedAt'] as String),
    );
  }
}

abstract final class TerritoriesApi {
  static Future<List<Territory>> list(String accessToken) async {
    final response = await http
        .get(
          Uri.parse('${AppConfig.apiBaseUrl}/territories'),
          headers: {
            'Accept': 'application/json',
            'Authorization': 'Bearer $accessToken',
          },
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      throw ApiException(response.statusCode, 'Could not load territories.');
    }
    try {
      final data =
          jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
      return (data['territories'] as List)
          .map((item) => Territory.fromJson(item as Map<String, dynamic>))
          .toList(growable: false);
    } on Object {
      throw const ApiException(0, 'Could not load territories.');
    }
  }
}
