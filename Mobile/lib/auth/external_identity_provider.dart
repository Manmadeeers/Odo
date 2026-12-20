import 'package:firebase_auth/firebase_auth.dart';
import 'package:google_sign_in/google_sign_in.dart';

abstract interface class ExternalIdentityProvider {
  /// Returns a fresh Firebase ID token, or `null` when the user cancels.
  Future<String?> signInWithGoogle();

  Future<void> signOut();
}

class ExternalIdentityException implements Exception {
  const ExternalIdentityException(this.message);

  final String message;

  @override
  String toString() => message;
}

class FirebaseGoogleIdentityProvider implements ExternalIdentityProvider {
  FirebaseGoogleIdentityProvider({
    FirebaseAuth? firebaseAuth,
    GoogleSignIn? googleSignIn,
  }) : _firebaseAuth = firebaseAuth ?? FirebaseAuth.instance,
       _googleSignIn = googleSignIn ?? GoogleSignIn.instance;

  final FirebaseAuth _firebaseAuth;
  final GoogleSignIn _googleSignIn;
  Future<void>? _initialization;

  Future<void> _ensureInitialized() {
    return _initialization ??= _googleSignIn.initialize();
  }

  @override
  Future<String?> signInWithGoogle() async {
    await _ensureInitialized();
    try {
      final googleUser = await _googleSignIn.authenticate();
      final googleIdToken = googleUser.authentication.idToken;
      if (googleIdToken == null) {
        throw const ExternalIdentityException(
          'Google did not return a valid sign-in token. Please try again.',
        );
      }

      final credential = GoogleAuthProvider.credential(idToken: googleIdToken);
      final result = await _firebaseAuth.signInWithCredential(credential);
      final firebaseIdToken = await result.user?.getIdToken(true);
      if (firebaseIdToken == null) {
        throw const ExternalIdentityException(
          'Firebase could not complete Google sign-in. Please try again.',
        );
      }
      return firebaseIdToken;
    } on GoogleSignInException catch (error) {
      if (error.code == GoogleSignInExceptionCode.canceled) return null;
      throw const ExternalIdentityException(
        'Google sign-in is unavailable right now. Please try again.',
      );
    } on FirebaseAuthException catch (error) {
      throw ExternalIdentityException(
        error.message ??
            'Firebase could not complete Google sign-in. Please try again.',
      );
    }
  }

  @override
  Future<void> signOut() async {
    await Future.wait([
      _firebaseAuth.signOut(),
      _ensureInitialized().then((_) => _googleSignIn.signOut()),
    ]);
  }
}
