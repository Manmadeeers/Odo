String formatDistance(num meters) {
  if (meters < 1000) return '${meters.round()} m';
  final kilometers = meters / 1000;
  final digits = kilometers >= 100 ? 0 : 1;
  return '${kilometers.toStringAsFixed(digits)} km';
}

String formatDuration(int seconds) {
  final hours = seconds ~/ 3600;
  final minutes = (seconds % 3600) ~/ 60;
  if (hours == 0) return '${minutes.clamp(1, 59)} min';
  if (minutes == 0) return '$hours h';
  return '$hours h $minutes min';
}

String formatSavedDate(DateTime date) {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  final local = date.toLocal();
  return '${local.day} ${months[local.month - 1]} ${local.year}';
}
