import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../constants/api_constants.dart';

class DioClient {
  final Dio _dio;
  final _secureStorage = const FlutterSecureStorage();

  DioClient()
      : _dio = Dio(
          BaseOptions(
            baseUrl: ApiConstants.baseUrl,
            connectTimeout: const Duration(seconds: 15),
            receiveTimeout: const Duration(seconds: 15),
            headers: {'Content-Type': 'application/json'},
          ),
        ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _secureStorage.read(key: 'access_token');
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          return handler.next(options);
        },
        onError: (DioException e, handler) async {
          if (e.response?.statusCode == 401) {
            // Attempt to silently refresh the access token
            final refreshToken = await _secureStorage.read(key: 'refresh_token');
            if (refreshToken != null) {
              try {
                final response = await Dio(
                  BaseOptions(
                    baseUrl: ApiConstants.baseUrl,
                    connectTimeout: const Duration(seconds: 10),
                    receiveTimeout: const Duration(seconds: 10),
                  ),
                ).post(
                  ApiConstants.refresh,
                  data: {'refreshToken': refreshToken},
                );

                final newAccessToken = response.data['accessToken'] as String?;
                final newRefreshToken = response.data['refreshToken'] as String?;

                if (newAccessToken == null) {
                  // Refresh endpoint returned no token — session is invalid
                  await _clearSession();
                  return handler.next(_sessionExpiredError(e));
                }

                await _secureStorage.write(key: 'access_token', value: newAccessToken);
                if (newRefreshToken != null) {
                  await _secureStorage.write(key: 'refresh_token', value: newRefreshToken);
                }

                // Retry original request with the new token
                final opts = e.requestOptions;
                opts.headers['Authorization'] = 'Bearer $newAccessToken';

                final cloneReq = await _dio.request(
                  opts.path,
                  options: Options(method: opts.method, headers: opts.headers),
                  data: opts.data,
                  queryParameters: opts.queryParameters,
                );

                return handler.resolve(cloneReq);
              } on DioException catch (refreshErr) {
                // If the refresh endpoint itself returns 401/403 → session expired
                final refreshStatus = refreshErr.response?.statusCode;
                if (refreshStatus == 401 || refreshStatus == 403) {
                  await _clearSession();
                  return handler.next(_sessionExpiredError(e));
                }
                // Any other error (network, 500) → don't delete tokens, just fail
                return handler.next(e);
              } catch (_) {
                // Non-Dio error during refresh → don't delete tokens, just fail
                return handler.next(e);
              }
            } else {
              // No refresh token stored → session is fully expired
              return handler.next(_sessionExpiredError(e));
            }
          }
          return handler.next(e);
        },
      ),
    );
  }

  Future<void> _clearSession() async {
    await _secureStorage.delete(key: 'access_token');
    await _secureStorage.delete(key: 'refresh_token');
  }

  /// Wraps the original error with a human-readable session-expired message
  /// so the sync layer can detect and display it clearly.
  DioException _sessionExpiredError(DioException original) {
    return DioException(
      requestOptions: original.requestOptions,
      response: original.response,
      type: original.type,
      error: 'SESSION_EXPIRED: Your session has expired. Please log out and log in again.',
    );
  }

  Dio get dio => _dio;
}
