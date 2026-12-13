const movingHeadingThresholdMetersPerSecond = 1.5;

double normalizeHeading(double heading) => (heading % 360 + 360) % 360;

double? preferredHeading({
  required double? gpsHeading,
  required double? speedMetersPerSecond,
  required double? compassHeading,
}) {
  final validGps = gpsHeading != null && gpsHeading.isFinite;
  final validCompass = compassHeading != null && compassHeading.isFinite;
  if (validGps &&
      speedMetersPerSecond != null &&
      speedMetersPerSecond >= movingHeadingThresholdMetersPerSecond) {
    return normalizeHeading(gpsHeading);
  }
  if (validCompass) return normalizeHeading(compassHeading);
  return validGps ? normalizeHeading(gpsHeading) : null;
}

double smoothHeading(
  double? previous,
  double target, {
  double smoothingFactor = 0.22,
}) {
  final normalizedTarget = normalizeHeading(target);
  if (previous == null || !previous.isFinite) return normalizedTarget;
  final normalizedPrevious = normalizeHeading(previous);
  final shortestDelta =
      (normalizedTarget - normalizedPrevious + 540) % 360 - 180;
  return normalizeHeading(
    normalizedPrevious + shortestDelta * smoothingFactor.clamp(0, 1),
  );
}
