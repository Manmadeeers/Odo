String formatDistance(num meters, {bool russian = false}) {
  if (meters < 1000) return '${meters.round()} ${russian ? 'м' : 'm'}';
  final kilometers = meters / 1000;
  final digits = kilometers >= 100 ? 0 : 1;
  return '${kilometers.toStringAsFixed(digits)} ${russian ? 'км' : 'km'}';
}

String formatDuration(int seconds, {bool russian = false}) {
  final hours = seconds ~/ 3600;
  final minutes = (seconds % 3600) ~/ 60;
  final hourUnit = russian ? 'ч' : 'h';
  final minuteUnit = russian ? 'мин' : 'min';
  if (hours == 0) return '${minutes.clamp(1, 59)} $minuteUnit';
  if (minutes == 0) return '$hours $hourUnit';
  return '$hours $hourUnit $minutes $minuteUnit';
}

String formatSavedDate(DateTime date, {bool russian = false}) {
  const englishMonths = [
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
  const russianMonths = [
    'янв',
    'фев',
    'мар',
    'апр',
    'май',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
  ];
  final local = date.toLocal();
  final months = russian ? russianMonths : englishMonths;
  return '${local.day} ${months[local.month - 1]} ${local.year}';
}
