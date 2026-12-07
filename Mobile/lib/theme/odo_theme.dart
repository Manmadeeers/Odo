import 'package:flutter/material.dart';

abstract final class OdoColors {
  static const ink = Color(0xFF17211B);
  static const inkSoft = Color(0xFF526158);
  static const forest = Color(0xFF153F2C);
  static const forestDeep = Color(0xFF0D2A1D);
  static const lime = Color(0xFFC7F36B);
  static const paper = Color(0xFFF7F7F1);
  static const line = Color(0xFFD9DFD9);
  static const danger = Color(0xFFA93232);
  static const dangerBackground = Color(0xFFFFF0EF);
  static const success = Color(0xFF23653D);
  static const successBackground = Color(0xFFEDF8EF);
  static const info = Color(0xFF345B72);
  static const infoBackground = Color(0xFFEDF5F8);

  static const darkPaper = Color(0xFF07130D);
  static const darkSurface = Color(0xFF102219);
  static const darkInk = Color(0xFFF0F6F1);
  static const darkInkSoft = Color(0xFFA9B9AE);
  static const darkLine = Color(0xFF2C4335);
  static const darkSuccess = Color(0xFF83D7A0);
  static const darkInfo = Color(0xFF8CC7E3);
}

extension OdoThemeColors on ThemeData {
  bool get isDark => brightness == Brightness.dark;
  Color get odoSuccess => isDark ? OdoColors.darkSuccess : OdoColors.success;
  Color get odoInfo => isDark ? OdoColors.darkInfo : OdoColors.info;
  Color get odoSuccessContainer => isDark
      ? OdoColors.darkSuccess.withValues(alpha: 0.14)
      : OdoColors.successBackground;
}

ThemeData buildOdoLightTheme() => _buildOdoTheme(Brightness.light);

ThemeData buildOdoDarkTheme() => _buildOdoTheme(Brightness.dark);

ThemeData _buildOdoTheme(Brightness brightness) {
  final isDark = brightness == Brightness.dark;
  final ink = isDark ? OdoColors.darkInk : OdoColors.ink;
  final inkSoft = isDark ? OdoColors.darkInkSoft : OdoColors.inkSoft;
  final surface = isDark ? OdoColors.darkSurface : Colors.white;
  final paper = isDark ? OdoColors.darkPaper : OdoColors.paper;
  final line = isDark ? OdoColors.darkLine : OdoColors.line;
  final primary = isDark ? OdoColors.lime : OdoColors.forest;
  final onPrimary = isDark ? OdoColors.forestDeep : Colors.white;
  final scheme = ColorScheme.fromSeed(
    brightness: brightness,
    seedColor: OdoColors.forest,
    primary: primary,
    onPrimary: onPrimary,
    secondary: OdoColors.lime,
    onSecondary: OdoColors.forestDeep,
    surface: surface,
    onSurface: ink,
    error: isDark ? const Color(0xFFFFB4AB) : OdoColors.danger,
    outline: line,
  );
  final border = OutlineInputBorder(
    borderRadius: BorderRadius.circular(12),
    borderSide: BorderSide(color: line),
  );

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: scheme,
    scaffoldBackgroundColor: paper,
    appBarTheme: AppBarTheme(
      backgroundColor: surface,
      surfaceTintColor: surface,
      foregroundColor: ink,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: surface,
      indicatorColor: isDark ? OdoColors.lime.withValues(alpha: 0.18) : null,
    ),
    dividerTheme: DividerThemeData(color: line),
    cardColor: surface,
    textTheme: TextTheme(
      displaySmall: TextStyle(
        color: ink,
        fontSize: 38,
        height: 1.08,
        fontWeight: FontWeight.w800,
        letterSpacing: -1.5,
      ),
      headlineSmall: TextStyle(
        color: ink,
        fontSize: 25,
        height: 1.15,
        fontWeight: FontWeight.w800,
        letterSpacing: -0.6,
      ),
      bodyLarge: TextStyle(color: inkSoft, height: 1.55),
      bodyMedium: TextStyle(color: inkSoft, height: 1.5),
      labelLarge: const TextStyle(fontWeight: FontWeight.w800),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
      border: border,
      enabledBorder: border,
      focusedBorder: border.copyWith(
        borderSide: BorderSide(
          color: isDark ? OdoColors.lime : OdoColors.success,
          width: 1.5,
        ),
      ),
      errorBorder: border.copyWith(borderSide: BorderSide(color: scheme.error)),
      focusedErrorBorder: border.copyWith(
        borderSide: BorderSide(color: scheme.error, width: 1.5),
      ),
      labelStyle: TextStyle(color: inkSoft),
      floatingLabelStyle: TextStyle(
        color: primary,
        fontWeight: FontWeight.w700,
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(54),
        foregroundColor: OdoColors.forestDeep,
        backgroundColor: OdoColors.lime,
        disabledBackgroundColor: OdoColors.lime.withValues(alpha: 0.5),
        textStyle: const TextStyle(fontWeight: FontWeight.w800),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: primary,
        textStyle: const TextStyle(fontWeight: FontWeight.w800),
      ),
    ),
  );
}
