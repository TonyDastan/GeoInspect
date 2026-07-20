import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geoinspect_pro/main.dart';
import 'package:geoinspect_pro/features/auth/presentation/providers/auth_provider.dart';

// Create a mock notifier that overrides checkSession to run entirely synchronously
class MockAuthNotifier extends AuthNotifier {
  MockAuthNotifier(super.ref);

  @override
  Future<void> checkSession() async {
    state = AuthState(isLoading: false);
  }
}

void main() {
  testWidgets('Login page elements rendering test', (WidgetTester tester) async {
    // Build our app with Riverpod overrides.
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith((ref) => MockAuthNotifier(ref)),
        ],
        child: const MyApp(),
      ),
    );

    // Pump frame to settle
    await tester.pump();

    // Verify that the login page is loaded by checking header text
    expect(find.text('GEOINSPECT PRO'), findsOneWidget);
    expect(find.text('Tanzania Rural Energy Agency (REA)'), findsOneWidget);

    // Verify that the username and password inputs exist
    expect(find.byType(TextFormField), findsNWidgets(2));
    
    // Verify that the login button is present with text
    expect(find.byType(ElevatedButton), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
  });
}
