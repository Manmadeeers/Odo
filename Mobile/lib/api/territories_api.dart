import 'dart:convert';
import 'dart:ui';

import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';

import '../config/app_config.dart';
import 'api_exception.dart';

class Territory {
  const Territory({
    required this.ownerName,
    required this.isOwn,
    required this.color,
    required this.points,
    required this.areaSquareMeters,
    required this.capturedAt,
  });

  final String ownerName;
  final bool isOwn;
  final Color color;
  final List<LatLng> points;
  final int areaSquareMeters;
  final DateTime capturedAt;

  factory Territory.fromJson(Map<String, dynamic> json) {
    final color = json['color'] as String;
    final coordinates = json['coordinates'] as List;
    if (!RegExp(r'^#[a-fA-F0-9]{6}$').hasMatch(color) ||
        coordinates.length < 3) {
      throw const FormatException('Invalid territory');
    }
    final points = coordinates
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
    return Territory(
      ownerName: json['ownerName'] as String,
      isOwn: json['isOwn'] as bool,
      color: Color(int.parse('ff${color.substring(1)}', radix: 16)),
      points: points,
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
