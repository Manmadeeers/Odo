import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import 'api_exception.dart';

enum RideMetric {
  distance('distanceKm', 'Total distance', 'km', '250'),
  speed('speedKmh', 'Average speed', 'km/h', '24'),
  pace('paceSecondsPerKm', 'Average pace', 'min/km', '2:30');

  const RideMetric(this.field, this.label, this.unit, this.example);
  final String field;
  final String label;
  final String unit;
  final String example;

  num? parse(String input) {
    final text = input.trim();
    if (text.isEmpty) return null;
    if (this == pace) {
      if (!RegExp(r'^\d{1,3}:[0-5]\d$').hasMatch(text)) {
        throw const FormatException();
      }
      final parts = text.split(':');
      final seconds = int.parse(parts.first) * 60 + int.parse(parts.last);
      if (seconds == 0) throw const FormatException();
      return seconds;
    }
    if (!RegExp(r'^\d+([.,]\d+)?$').hasMatch(text)) {
      throw const FormatException();
    }
    final value = double.parse(text.replaceAll(',', '.'));
    if (value <= 0 || value > (this == speed ? 1000 : 100000)) {
      throw const FormatException();
    }
    return value;
  }

  String format(num value, {required bool russian, bool editing = false}) {
    if (this == pace) {
      final seconds = value.round();
      return '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
    }
    final text = editing
        ? value.toString()
        : value.toStringAsFixed(2).replaceFirst(RegExp(r'\.?0+$'), '');
    return russian ? text.replaceAll('.', ',') : text;
  }

  double progress(num? actual, num target) {
    if (actual == null || actual <= 0) return 0;
    return (this == pace ? target / actual : actual / target)
        .clamp(0, 1)
        .toDouble();
  }
}

typedef RideMetrics = Map<RideMetric, num?>;

RideMetrics _metrics(Map<String, dynamic> json) => {
  for (final metric in RideMetric.values) metric: json[metric.field] as num?,
};

class MonthlyProgress {
  const MonthlyProgress({required this.goals, required this.actual});
  final RideMetrics goals;
  final RideMetrics actual;
}

abstract final class MonthlyGoalsApi {
  static Future<MonthlyProgress> read(String token, String month) async {
    final data = await _request(token, month);
    return MonthlyProgress(
      goals: _metrics(data['goals'] as Map<String, dynamic>),
      actual: _metrics(data['actual'] as Map<String, dynamic>),
    );
  }

  static Future<RideMetrics> save(
    String token,
    String month,
    RideMetrics goals,
  ) async {
    final data = await _request(token, month, goals: goals);
    return _metrics(data);
  }

  static Future<Map<String, dynamic>> _request(
    String token,
    String month, {
    RideMetrics? goals,
  }) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}/activities/goals/$month');
    final headers = {
      'Authorization': 'Bearer $token',
      'Accept': 'application/json',
      if (goals != null) 'Content-Type': 'application/json',
    };
    final request = goals == null
        ? http.get(uri, headers: headers)
        : http.put(
            uri,
            headers: headers,
            body: jsonEncode({
              for (final metric in RideMetric.values)
                metric.field: goals[metric],
            }),
          );
    final response = await request.timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      throw ApiException(response.statusCode, 'Could not load monthly goals.');
    }
    return jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
  }
}
