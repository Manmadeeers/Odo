import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

enum AppLocale { en, ru }

abstract interface class LocalePreferenceStorage {
  Future<String?> readLocale();
  Future<void> writeLocale(String value);
}

class SecureLocalePreferenceStorage implements LocalePreferenceStorage {
  const SecureLocalePreferenceStorage({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _localeKey = 'odo.locale';

  final FlutterSecureStorage _storage;

  @override
  Future<String?> readLocale() => _storage.read(key: _localeKey);

  @override
  Future<void> writeLocale(String value) =>
      _storage.write(key: _localeKey, value: value);
}

class LocaleController extends ChangeNotifier {
  LocaleController({LocalePreferenceStorage? storage})
    : _storage = storage ?? const SecureLocalePreferenceStorage();

  final LocalePreferenceStorage _storage;
  AppLocale _locale = AppLocale.en;

  AppLocale get locale => _locale;
  Locale get materialLocale => Locale(_locale.name);
  bool get isRussian => _locale == AppLocale.ru;

  Future<void> initialize() async {
    try {
      _locale = await _storage.readLocale() == AppLocale.ru.name
          ? AppLocale.ru
          : AppLocale.en;
    } catch (_) {
      _locale = AppLocale.en;
    } finally {
      notifyListeners();
    }
  }

  Future<void> toggle() async {
    _locale = isRussian ? AppLocale.en : AppLocale.ru;
    notifyListeners();
    try {
      await _storage.writeLocale(_locale.name);
    } catch (_) {
      // The in-memory preference still works if device storage is unavailable.
    }
  }

  String translate(String english, [Map<String, Object> values = const {}]) {
    var message = isRussian ? (_russian[english] ?? english) : english;
    for (final entry in values.entries) {
      message = message.replaceAll('{${entry.key}}', '${entry.value}');
    }
    return message;
  }
}

class LocaleControllerScope extends InheritedNotifier<LocaleController> {
  const LocaleControllerScope({
    super.key,
    required LocaleController controller,
    required super.child,
  }) : super(notifier: controller);

  static LocaleController of(BuildContext context) {
    final scope = context
        .dependOnInheritedWidgetOfExactType<LocaleControllerScope>();
    assert(scope != null, 'LocaleControllerScope was not found');
    return scope!.notifier!;
  }
}

extension OdoLocalization on BuildContext {
  LocaleController get localeController => LocaleControllerScope.of(this);
  AppLocale get appLocale => localeController.locale;

  String tr(String english, [Map<String, Object> values = const {}]) =>
      localeController.translate(english, values);
}

const _russian = <String, String>{
  'Back': 'Назад',
  'Cancel': 'Отмена',
  'Delete': 'Удалить',
  'Done': 'Готово',
  'Settings': 'Настройки',
  'Try again': 'Повторить',
  'Refresh': 'Обновить',
  'Email address': 'Адрес электронной почты',
  'Password': 'Пароль',
  'New password': 'Новый пароль',
  'Confirm password': 'Подтвердите пароль',
  'Confirm new password': 'Подтвердите новый пароль',
  'Current password': 'Текущий пароль',
  'Use at least 12 characters.': 'Используйте не менее 12 символов.',
  'Show password': 'Показать пароль',
  'Hide password': 'Скрыть пароль',
  'Switch to light theme': 'Переключить на светлую тему',
  'Switch to dark theme': 'Переключить на тёмную тему',
  'Switch to Russian': 'Переключить на русский язык',
  'Switch to English': 'Переключить на английский язык',
  'RIDE. REMEMBER. REPEAT.': 'ЕДЬТЕ. ПОМНИТЕ. ПОВТОРЯЙТЕ.',
  'Every kilometre tells part of your story.':
      'Каждый километр — часть вашей истории.',
  'Loading your account…': 'Загружаем ваш аккаунт…',
  'Welcome back': 'С возвращением',
  'Sign in to Odo': 'Войдите в Odo',
  'Pick up where your last ride ended.':
      'Продолжайте с того места, где закончилась последняя поездка.',
  'New to Odo?': 'Впервые в Odo?',
  'Create an account': 'Создать аккаунт',
  'Forgot password?': 'Забыли пароль?',
  'Sign in': 'Войти',
  'Signing in…': 'Выполняется вход…',
  'OR': 'ИЛИ',
  'Continue with Google': 'Продолжить с Google',
  'Google did not return a valid sign-in token. Please try again.':
      'Google не вернул корректный токен. Повторите попытку.',
  'Firebase could not complete Google sign-in. Please try again.':
      'Firebase не смог завершить вход через Google. Повторите попытку.',
  'Google sign-in is unavailable right now. Please try again.':
      'Вход через Google сейчас недоступен. Повторите попытку.',
  'An Odo account already exists with this email. Sign in with your password.':
      'Аккаунт Odo с этой почтой уже существует. Войдите с паролем.',
  'Join the ride': 'Присоединяйтесь',
  'Create your account': 'Создайте аккаунт',
  'Start building a record of every road, route, and milestone.':
      'Сохраняйте каждую дорогу, маршрут и важное достижение.',
  'Already have an account?': 'Уже есть аккаунт?',
  'Create account': 'Создать аккаунт',
  'Creating account…': 'Создаём аккаунт…',
  'Account recovery': 'Восстановление аккаунта',
  'Reset your password': 'Сбросьте пароль',
  'Enter your account email and we will send you a secure reset link.':
      'Введите почту аккаунта, и мы отправим безопасную ссылку для сброса.',
  'Back to sign in': 'Вернуться ко входу',
  'Send reset link': 'Отправить ссылку',
  'Sending reset link…': 'Отправляем ссылку…',
  'Choose a new password': 'Выберите новый пароль',
  'Secure your account': 'Защитите аккаунт',
  'Your new password will sign out any other active sessions.':
      'Новый пароль завершит все остальные активные сеансы.',
  'Update password': 'Обновить пароль',
  'Updating password…': 'Обновляем пароль…',
  'This password reset link is missing its token.':
      'В ссылке сброса пароля отсутствует токен.',
  'Passwords do not match': 'Пароли не совпадают',
  'New passwords do not match': 'Новые пароли не совпадают',
  'Your new password must be different from your current password':
      'Новый пароль должен отличаться от текущего',
  'Password changed successfully': 'Пароль успешно изменён',
  'Enter your email address': 'Введите адрес электронной почты',
  'Enter a valid email address': 'Введите корректный адрес электронной почты',
  'Enter your password': 'Введите пароль',
  'Enter a password': 'Введите пароль',
  'Use at least 12 characters': 'Используйте не менее 12 символов',
  'Use no more than 128 characters': 'Используйте не более 128 символов',
  'Invalid email or password': 'Неверная почта или пароль',
  'Current password is incorrect': 'Текущий пароль неверен',
  'Your session has expired': 'Срок действия сеанса истёк',
  'Unable to reach Odo. Check your connection and try again.':
      'Не удалось связаться с Odo. Проверьте подключение и повторите попытку.',
  'Something went wrong': 'Что-то пошло не так',
  'Authentication required': 'Требуется авторизация',
  'Invalid or expired access token':
      'Недействительный или истёкший токен доступа',
  'Session is no longer active': 'Сеанс больше не активен',
  'Invalid or expired refresh token':
      'Недействительный или истёкший токен обновления',
  'Insufficient permissions': 'Недостаточно прав',
  'Saved route not found': 'Сохранённый маршрут не найден',
  'Shared route not found': 'Опубликованный маршрут не найден',
  'The routing service is unavailable': 'Сервис маршрутизации недоступен',
  'The routing service could not respond': 'Сервис маршрутизации не ответил',
  'Odo took too long to respond. Please try again.':
      'Odo отвечает слишком долго. Повторите попытку.',
  'Odo took too long to calculate the route. Please try again.':
      'Odo слишком долго строит маршрут. Повторите попытку.',
  'The Odo server address is invalid.': 'Адрес сервера Odo указан неверно.',
  'The Odo server returned an invalid response.':
      'Сервер Odo вернул некорректный ответ.',
  'The Odo server returned an invalid route.':
      'Сервер Odo вернул некорректный маршрут.',
  'The Odo server returned invalid routes.':
      'Сервер Odo вернул некорректные маршруты.',
  'The Odo server returned an invalid ride.':
      'Сервер Odo вернул некорректную поездку.',
  'The ride is saved and waiting to sync.':
      'Поездка сохранена и ожидает синхронизации.',
  'The ride could not be synced.': 'Не удалось синхронизировать поездку.',
  'Registration successful. You can now sign in':
      'Регистрация завершена. Теперь вы можете войти',
  'If an account exists for that email, a password reset link has been sent':
      'Если аккаунт с такой почтой существует, ссылка для сброса отправлена',
  'Password reset successfully': 'Пароль успешно сброшен',
  'YOUR PROFILE': 'ВАШ ПРОФИЛЬ',
  'Ready for the next ride?': 'Готовы к следующей поездке?',
  'Ride': 'Поездка',
  'Profile': 'Профиль',
  'My routes': 'Мои маршруты',
  'Create route': 'Создать маршрут',
  'Search destination': 'Найти пункт назначения',
  'City, village, or address': 'Город, деревня или адрес',
  'Search': 'Найти',
  'Searching…': 'Ищем…',
  'Destination search is temporarily unavailable. Try again.':
      'Поиск временно недоступен. Попробуйте ещё раз.',
  'No matching place or address found. Try the local spelling or add the city.':
      'Место или адрес не найдены. Попробуйте местное написание или укажите город.',
  'Place data © OpenStreetMap contributors':
      'Данные о местах © участники OpenStreetMap',
  'Tap the map to set your starting point.':
      'Нажмите на карту, чтобы выбрать точку старта.',
  'Tap the map to add stops before the destination.':
      'Нажмите на карту, чтобы добавить остановки по пути.',
  'Choose a starting point different from the destination.':
      'Выберите точку старта, отличную от пункта назначения.',
  'Route points: {count}/25': 'Точки маршрута: {count}/25',
  'Tap the map to add route points in order.':
      'Нажимайте на карту, чтобы добавить точки маршрута по порядку.',
  'Undo last point': 'Отменить последнюю точку',
  'Clear points': 'Очистить точки',
  'Route preference': 'Тип маршрута',
  'Fastest': 'Самый быстрый',
  'Bike-oriented': 'Велосипедный',
  'Hybrid': 'Гибридный',
  'Generate route': 'Построить маршрут',
  'Generating route…': 'Строим маршрут…',
  'Save route': 'Сохранить маршрут',
  'Route name': 'Название маршрута',
  'Enter a route name': 'Введите название маршрута',
  'Share in Social': 'Опубликовать в Сообществе',
  'Other Odo users can view and download this route.':
      'Другие пользователи Odo смогут увидеть и скачать этот маршрут.',
  'Route saved to your profile.': 'Маршрут сохранён в вашем профиле.',
  'Route saved and shared in Social.':
      'Маршрут сохранён и опубликован в Сообществе.',
  'Route saved. Sharing could not be confirmed. Check My routes.':
      'Маршрут сохранён. Не удалось подтвердить публикацию. Проверьте раздел «Мои маршруты».',
  'Monthly goals': 'Цели на месяц',
  'Goal month': 'Месяц',
  'Total distance': 'Общее расстояние',
  'Average speed': 'Средняя скорость',
  'Average pace': 'Средний темп',
  'km': 'км',
  'km/h': 'км/ч',
  'min/km': 'мин/км',
  'Target': 'Цель',
  'Reached': 'Достигнута',
  'No target': 'Цель не задана',
  'Set goals': 'Задать цели',
  'Edit goals': 'Изменить цели',
  'Save goals': 'Сохранить цели',
  'Enter pace as m:ss per km. Leave a field blank to clear that goal.':
      'Укажите темп в формате м:сс на км. Чтобы убрать цель, очистите поле.',
  'Use a pace from 0:01 to 999:59.': 'Укажите темп от 0:01 до 999:59.',
  'Enter positive values up to 1,000 km/h and 100,000 km.':
      'Введите положительные значения до 1 000 км/ч и 100 000 км.',
  'Could not load monthly goals.': 'Не удалось загрузить цели на месяц.',
  'Could not save your goals. Try again.':
      'Не удалось сохранить цели. Повторите попытку.',
  'Statistics': 'Статистика',
  'Security': 'Безопасность',
  'Sign out': 'Выйти',
  'Signing out…': 'Выходим…',
  'RIDER DETAILS': 'ДАННЫЕ ВЕЛОСИПЕДИСТА',
  'Make your profile yours': 'Настройте свой профиль',
  'These details stay in sync anywhere you use Odo. Your display name appears with routes you share.':
      'Эти данные синхронизируются на всех устройствах Odo. Имя будет видно рядом с опубликованными маршрутами.',
  'Display name': 'Отображаемое имя',
  'Enter a display name': 'Введите отображаемое имя',
  'Cycling level': 'Уровень подготовки',
  'Beginner': 'Начинающий',
  'Intermediate': 'Любитель',
  'Advanced': 'Продвинутый',
  'Professional': 'Профессионал',
  'Bike type': 'Тип велосипеда',
  'Not selected': 'Не выбран',
  'Road bike': 'Шоссейный',
  'Mountain bike': 'Горный',
  'Gravel bike': 'Гравийный',
  'City bike': 'Городской',
  'Hybrid bike': 'Гибридный',
  'Touring bike': 'Туринговый',
  'Electric bike': 'Электровелосипед',
  'BMX': 'BMX',
  'Other': 'Другой',
  'City': 'Город',
  'About you': 'О себе',
  'Save profile': 'Сохранить профиль',
  'Saving…': 'Сохраняем…',
  'Your profile was updated.': 'Профиль обновлён.',
  'Delete saved route?': 'Удалить сохранённый маршрут?',
  '“{name}” will be permanently removed from your profile.':
      'Маршрут «{name}» будет навсегда удалён из профиля.',
  '“{name}” was deleted.': 'Маршрут «{name}» удалён.',
  'Share this route?': 'Поделиться маршрутом?',
  'Other Odo users will be able to view “{name}” and download its GPX track.':
      'Другие пользователи Odo смогут увидеть маршрут «{name}» и скачать GPX-трек.',
  'Share': 'Поделиться',
  'Shared': 'Опубликован',
  '“{name}” is now visible in Social.':
      'Маршрут «{name}» теперь виден в Сообществе.',
  '“{name}” is no longer shared.': 'Маршрут «{name}» больше не опубликован.',
  'GPX route exported from Odo.': 'GPX-маршрут экспортирован из Odo.',
  'Loading your routes…': 'Загружаем ваши маршруты…',
  'Routes could not be loaded': 'Не удалось загрузить маршруты',
  'No saved routes yet': 'Сохранённых маршрутов пока нет',
  'Routes you save in Odo will appear here, ready for your next ride.':
      'Сохранённые в Odo маршруты появятся здесь и будут готовы к поездке.',
  'Your planned routes and synced recorded rides.':
      'Ваши запланированные маршруты и синхронизированные записи поездок.',
  'Delete route': 'Удалить маршрут',
  'View “{name}” on the map': 'Показать маршрут «{name}» на карте',
  'Open map': 'Открыть карту',
  'Saved {date}': 'Сохранён {date}',
  'Completed {date}': 'Завершён {date}',
  'DISTANCE': 'РАССТОЯНИЕ',
  'RIDE TIME': 'ВРЕМЯ В ПУТИ',
  'TIME': 'ВРЕМЯ',
  'AVG SPEED': 'СР. СКОРОСТЬ',
  'POINTS': 'ТОЧКИ',
  'PLANNED': 'ЗАПЛАНИРОВАН',
  'COMPLETED': 'ЗАВЕРШЁН',
  'Preparing…': 'Подготавливаем…',
  'Export GPX': 'Экспорт GPX',
  'ACCOUNT SETTINGS': 'НАСТРОЙКИ АККАУНТА',
  'Manage how you sign in to {email}.': 'Настройте вход для {email}.',
  'Updating it signs out your other Odo sessions.':
      'Обновление завершит другие сеансы Odo.',
  'Statistics could not be loaded': 'Не удалось загрузить статистику',
  'Save a route to start building your riding overview.':
      'Сохраните маршрут, чтобы начать собирать статистику поездок.',
  'RIDE STATISTICS': 'СТАТИСТИКА ПОЕЗДОК',
  'Your riding overview': 'Обзор ваших поездок',
  'A snapshot built from every route saved to your profile.':
      'Сводка по всем маршрутам, сохранённым в профиле.',
  'TOTAL DISTANCE': 'ОБЩАЯ ДИСТАНЦИЯ',
  'SAVED ROUTES': 'МАРШРУТОВ',
  'ESTIMATED TIME': 'РАСЧЁТНОЕ ВРЕМЯ',
  'AVERAGE ROUTE': 'СРЕДНИЙ МАРШРУТ',
  'Personal bests': 'Личные рекорды',
  'Longest route': 'Самый длинный маршрут',
  'Longest estimated ride': 'Самая долгая поездка',
  'Where are we riding?': 'Куда поедем?',
  'Record a new ride or follow one of your saved routes.':
      'Запишите новую поездку или выберите сохранённый маршрут.',
  'Track ride': 'Записать поездку',
  'Capture territory': 'Захватить территорию',
  'Planned route': 'Маршрут',
  'PLANNED RIDE': 'ЗАПЛАНИРОВАННАЯ ПОЕЗДКА',
  'Start this route': 'Начать маршрут',
  'Clear planned route': 'Убрать маршрут',
  'Choose a saved route': 'Выберите сохранённый маршрут',
  'Create a route with the plus button first.':
      'Сначала создайте маршрут с помощью кнопки «+».',
  'Routing you to the start of “{name}”.':
      'Строим путь к началу маршрута «{name}».',
  'The ride could not be started. Please try again.':
      'Не удалось начать поездку. Повторите попытку.',
  'Odo could not plan a route to the starting point. Please try again.':
      'Odo не удалось построить путь к начальной точке. Повторите попытку.',
  'That planned route could not be loaded.':
      'Не удалось загрузить запланированный маршрут.',
  'Finish this ride?': 'Завершить поездку?',
  'The completed ride will be saved to your account.':
      'Завершённая поездка будет сохранена в аккаунте.',
  'Your ride will be saved. You’ll claim all land inside your loop, including territory held by other riders.':
      'Поездка сохранится. Вы захватите всю землю внутри маршрута, включая территории других велосипедистов.',
  'Return to your starting point after riding at least 300 m to capture this territory.':
      'Вернитесь в точку старта, проехав не менее 300 м, чтобы захватить территорию.',
  'The final GPS point was outside the capture zone. Move closer to your start and try again.':
      'Последняя GPS-точка оказалась вне зоны захвата. Вернитесь ближе к старту и повторите попытку.',
  'The ride will be saved. Its planned route will only be marked completed if you are near the finish point.':
      'Поездка будет сохранена. Маршрут завершится только рядом с финишной точкой.',
  'Keep riding': 'Продолжить поездку',
  'Finish ride': 'Завершить',
  'Ride saved': 'Поездка сохранена',
  'This ride is synced with your Odo account.':
      'Поездка синхронизирована с аккаунтом Odo.',
  'This ride is stored on your phone and will sync automatically.':
      'Поездка сохранена на телефоне и синхронизируется автоматически.',
  'The planned route remains planned because Odo could not confirm that you finished near its destination.':
      'Маршрут остаётся запланированным: Odo не удалось подтвердить финиш рядом с конечной точкой.',
  'The planned route is now completed.': 'Маршрут завершён.',
  'The planned route will be completed when the ride syncs.':
      'Маршрут завершится после синхронизации поездки.',
  'Open Territories from the menu to see your capture.':
      'Откройте «Территории» в меню, чтобы увидеть свой захват.',
  'Your capture will appear in Territories after it syncs.':
      'Захваченная зона появится в разделе «Территории» после синхронизации.',
  'Create a team and add riders by display name. Only the team admin can change the roster.':
      'Создайте команду и добавляйте участников по отображаемому имени. Только администратор команды может менять состав.',
  'My teams': 'Мои команды',
  'Team name': 'Название команды',
  'Type at least 2 characters': 'Введите хотя бы 2 символа',
  'Searching riders…': 'Ищем участников…',
  'No matching riders.': 'Подходящих участников нет.',
  'Could not load suggestions.': 'Не удалось загрузить подсказки.',
  'Delete team': 'Удалить команду',
  'Only the team admin can delete this team.':
      'Только администратор команды может удалить её.',
  'Delete “{team}”?': 'Удалить команду «{team}»?',
  'This permanently deletes the team and its roster for everyone.':
      'Команда и её состав будут навсегда удалены для всех участников.',
  'River riders': 'Велоклуб',
  'Add rider': 'Добавить',
  'Create team': 'Создать команду',
  'Remove {rider} from {team}?': 'Исключить {rider} из команды «{team}»?',
  'Could not load teams.': 'Не удалось загрузить команды.',
  'You haven’t joined a team yet. Create one or share your display name with a team admin.':
      'Вы пока не в команде. Создайте свою или сообщите своё отображаемое имя администратору команды.',
  'Riders: {count}': 'Участников: {count}',
  'Team admin': 'Администратор',
  'Remove': 'Исключить',
  'Remove {name}': 'Исключить участника {name}',
  'You already manage a team with this name.':
      'У вас уже есть команда с таким названием.',
  'No rider has that display name.':
      'Пользователь с таким отображаемым именем не найден.',
  'Several riders use that display name. Select one from the suggestions.':
      'Это имя используют несколько человек. Выберите участника из списка.',
  'You are already the team admin.': 'Вы уже администратор этой команды.',
  'This rider is already on the team.': 'Этот участник уже в команде.',
  'The team admin cannot be removed.':
      'Администратора команды нельзя исключить.',
  'Only the team admin can change members.':
      'Только администратор команды может менять состав.',
  'Team not found.': 'Команда не найдена.',
  'Could not update the team. Try again.':
      'Не удалось обновить команду. Повторите попытку.',
  'Social': 'Сообщество',
  'Territories': 'Территории',
  'All riders': 'Все',
  'Mine': 'Мои',
  'No territories captured yet.': 'Пока нет захваченных территорий.',
  'You haven’t captured any territories yet.':
      'У вас пока нет захваченных территорий.',
  'Could not load territories.': 'Не удалось загрузить территории.',
  'Your territory': 'Ваша территория',
  'Tap a territory for details.':
      'Нажмите на территорию, чтобы узнать подробности.',
  'Discard this ride?': 'Удалить эту поездку?',
  'The recorded route and ride statistics will be lost.':
      'Записанный путь и статистика поездки будут потеряны.',
  'Keep ride': 'Оставить поездку',
  'Discard': 'Удалить',
  'RECORDING RIDE': 'ЗАПИСЬ ПОЕЗДКИ',
  'CAPTURING TERRITORY': 'ЗАХВАТ ТЕРРИТОРИИ',
  'RIDE PAUSED': 'ПОЕЗДКА ПРИОСТАНОВЛЕНА',
  'Discard ride': 'Удалить поездку',
  'Resume': 'Продолжить',
  'Pause': 'Пауза',
  'Finish': 'Финиш',
  'Expand ride controls': 'Развернуть управление поездкой',
  'Collapse ride controls': 'Свернуть управление поездкой',
  'Center on my location': 'Показать моё местоположение',
  'Map view': 'Карта',
  'Glance view': 'Навигация',
  'Route bends left': 'Маршрут поворачивает налево',
  'Route bends right': 'Маршрут поворачивает направо',
  'Continue on route': 'Продолжайте по маршруту',
  'Destination ahead': 'Финиш впереди',
  'Your location is unavailable right now.':
      'Сейчас ваше местоположение недоступно.',
  'GPS signal was lost. Odo will continue when it returns.':
      'Сигнал GPS потерян. Odo продолжит запись после его восстановления.',
  'GPS accuracy is too low. Waiting for a better signal.':
      'Низкая точность GPS. Ожидаем более точный сигнал.',
  'Location permission is needed to track your route.':
      'Для записи маршрута требуется доступ к местоположению.',
  'Allow location access in Settings to track your route.':
      'Разрешите доступ к местоположению в настройках.',
  'Turn on location services to track a ride.':
      'Включите геолокацию для записи поездки.',
};
