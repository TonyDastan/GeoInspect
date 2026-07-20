import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:dio/dio.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/constants/api_constants.dart';
import '../../domain/entities/user.dart';
import '../../../../core/database/database_provider.dart';

class AuthState {
  final User? user;
  final String? error;
  final bool isLoading;

  AuthState({
    this.user,
    this.error,
    this.isLoading = false,
  });

  AuthState copyWith({
    User? user,
    String? error,
    bool? isLoading,
  }) {
    return AuthState(
      user: user ?? this.user,
      error: error,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  final Ref _ref;
  final _secureStorage = const FlutterSecureStorage();
  final _dio = DioClient().dio;

  AuthNotifier(this._ref) : super(AuthState()) {
    checkSession();
  }

  Future<void> checkSession() async {
    state = state.copyWith(isLoading: true);
    try {
      final token = await _secureStorage.read(key: 'access_token');
      final userString = await _secureStorage.read(key: 'user_profile');

      if (token != null && userString != null) {
        final user = User.fromJson(jsonDecode(userString));
        state = AuthState(user: user);
      } else {
        state = AuthState();
      }
    } catch (e) {
      state = AuthState(error: 'Failed to read offline session');
    }
  }

  Future<bool> login(String username, String password, String deviceId) async {
    state = state.copyWith(isLoading: true);
    try {
      final response = await _dio.post(
        ApiConstants.login,
        data: {
          'username': username,
          'password': password,
          'deviceId': deviceId,
        },
      );

      final accessToken = response.data['accessToken'];
      final refreshToken = response.data['refreshToken'];
      final user = User.fromJson(response.data['user']);

      // Save tokens
      await _secureStorage.write(key: 'access_token', value: accessToken);
      await _secureStorage.write(key: 'refresh_token', value: refreshToken);
      await _secureStorage.write(key: 'user_profile', value: jsonEncode(user.toJson()));

      state = AuthState(user: user);
      return true;
    } on DioException catch (e) {
      final errorMsg = e.response?.data['message'] ?? 'Authentication failed';
      state = AuthState(error: errorMsg);
      return false;
    } catch (e) {
      state = AuthState(error: 'An unexpected error occurred');
      return false;
    }
  }

  Future<void> logout() async {
    state = state.copyWith(isLoading: true);
    await _secureStorage.delete(key: 'access_token');
    await _secureStorage.delete(key: 'refresh_token');
    await _secureStorage.delete(key: 'user_profile');
    // Reset the sync timestamp so the next login gets a full pull
    await _secureStorage.delete(key: 'last_synced_at');

    // Only clear server-cached data (projects, configs).
    // NEVER wipe unsynced local assets/inspections — those must
    // survive logout so they can be pushed when connectivity returns.
    try {
      await _ref.read(databaseProvider).clearServerCachedData();
    } catch (_) {
      // Non-fatal — tokens are already cleared above
    }

    state = AuthState();
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(ref);
});
