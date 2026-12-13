import 'package:flutter_test/flutter_test.dart';
import 'package:odo_mobile/tracking/heading_utils.dart';

void main() {
  test('uses GPS course while the rider is moving', () {
    expect(
      preferredHeading(
        gpsHeading: 90,
        speedMetersPerSecond: 4,
        compassHeading: 180,
      ),
      90,
    );
  });

  test('uses compass orientation while stationary', () {
    expect(
      preferredHeading(
        gpsHeading: 90,
        speedMetersPerSecond: 0.3,
        compassHeading: 180,
      ),
      180,
    );
  });

  test('smooths across north using the shortest turn', () {
    final heading = smoothHeading(359, 1, smoothingFactor: 0.5);

    expect(heading, closeTo(0, 0.001));
  });

  test('falls back to GPS when a compass is unavailable', () {
    expect(
      preferredHeading(
        gpsHeading: 270,
        speedMetersPerSecond: 0,
        compassHeading: null,
      ),
      270,
    );
  });
}
