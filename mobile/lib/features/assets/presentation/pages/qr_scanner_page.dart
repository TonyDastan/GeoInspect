import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

class QrScannerPage extends StatefulWidget {
  const QrScannerPage({super.key});

  @override
  State<QrScannerPage> createState() => _QrScannerPageState();
}

class _QrScannerPageState extends State<QrScannerPage> {
  MobileScannerController? _controller;
  bool _hasScanned = false;
  String? _scannedValue;

  /// Camera QR scanning only works on Android and iOS.
  bool get _isScannerSupported {
    if (kIsWeb) return false;
    return Platform.isAndroid || Platform.isIOS;
  }

  @override
  void initState() {
    super.initState();
    if (_isScannerSupported) {
      _controller = MobileScannerController(
        detectionSpeed: DetectionSpeed.noDuplicates,
        facing: CameraFacing.back,
      );
    }
  }

  void _onDetect(BarcodeCapture capture) {
    if (_hasScanned) return;
    final barcode = capture.barcodes.firstWhere(
      (b) => b.rawValue != null,
      orElse: () => const Barcode(),
    );
    if (barcode.rawValue == null) return;

    setState(() {
      _hasScanned = true;
      _scannedValue = barcode.rawValue;
    });

    _controller?.stop();
    Navigator.pop(context, barcode.rawValue);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scan QR Code'),
        actions: _isScannerSupported
            ? [
                // Flash toggle
                IconButton(
                  tooltip: 'Toggle Flash',
                  icon: ValueListenableBuilder(
                    valueListenable: _controller!,
                    builder: (_, state, __) => Icon(
                      state.torchState == TorchState.on
                          ? Icons.flash_on
                          : Icons.flash_off,
                    ),
                  ),
                  onPressed: () => _controller?.toggleTorch(),
                ),
                // Camera flip
                IconButton(
                  tooltip: 'Flip Camera',
                  icon: const Icon(Icons.flip_camera_ios),
                  onPressed: () => _controller?.switchCamera(),
                ),
              ]
            : null,
      ),
      body: _isScannerSupported ? _buildScannerUI() : _buildDesktopFallback(),
    );
  }

  Widget _buildScannerUI() {
    return Stack(
      children: [
        // Camera preview
        MobileScanner(
          controller: _controller!,
          onDetect: _onDetect,
          errorBuilder: (context, error, child) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.error_outline, color: Colors.red, size: 48),
                  const SizedBox(height: 12),
                  Text(
                    'Camera error: ${error.errorDetails?.message ?? error.errorCode.name}',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Colors.red),
                  ),
                ],
              ),
            );
          },
        ),

        // Scanning overlay
        Positioned.fill(
          child: CustomPaint(painter: _ScannerOverlayPainter()),
        ),

        // Bottom status label
        Positioned(
          bottom: 32,
          left: 0,
          right: 0,
          child: Center(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
              decoration: BoxDecoration(
                color: Colors.black.withOpacity(0.6),
                borderRadius: BorderRadius.circular(24),
              ),
              child: Text(
                _scannedValue != null
                    ? 'Scanned: $_scannedValue'
                    : 'Align the QR code inside the frame',
                style: const TextStyle(color: Colors.white, fontSize: 14),
              ),
            ),
          ),
        ),
      ],
    );
  }

  /// On Windows / macOS / Linux — show a manual entry form instead.
  Widget _buildDesktopFallback() {
    final textController = TextEditingController();
    return Padding(
      padding: const EdgeInsets.all(32.0),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.qr_code_scanner, size: 64, color: Colors.grey),
          const SizedBox(height: 16),
          const Text(
            'Camera QR scanning is only available on Android & iOS.\n'
            'On desktop, enter the asset code manually:',
            textAlign: TextAlign.center,
            style: TextStyle(color: Colors.grey),
          ),
          const SizedBox(height: 24),
          TextField(
            controller: textController,
            autofocus: true,
            decoration: const InputDecoration(
              labelText: 'Asset Code',
              hintText: 'REA-POL-0001',
              border: OutlineInputBorder(),
              prefixIcon: Icon(Icons.qr_code),
            ),
            onSubmitted: (val) {
              if (val.trim().isNotEmpty) Navigator.pop(context, val.trim());
            },
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            icon: const Icon(Icons.check),
            label: const Text('Use This Code'),
            onPressed: () {
              final val = textController.text.trim();
              if (val.isNotEmpty) Navigator.pop(context, val);
            },
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }
}

/// Draws the scanner viewfinder overlay.
class _ScannerOverlayPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const cutoutSize = 260.0;
    final cx = size.width / 2;
    final cy = size.height / 2;
    final rect = Rect.fromCenter(
      center: Offset(cx, cy),
      width: cutoutSize,
      height: cutoutSize,
    );

    // Dim background
    final dimPaint = Paint()..color = Colors.black.withOpacity(0.55);
    canvas.drawPath(
      Path.combine(
        PathOperation.difference,
        Path()..addRect(Offset.zero & size),
        Path()..addRRect(RRect.fromRectAndRadius(rect, const Radius.circular(12))),
      ),
      dimPaint,
    );

    // Corner brackets
    final bracketPaint = Paint()
      ..color = Colors.white
      ..strokeWidth = 3.5
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    const bl = 30.0; // bracket length
    final l = rect.left;
    final t = rect.top;
    final r = rect.right;
    final b = rect.bottom;

    for (final path in [
      // Top-left
      Path()
        ..moveTo(l, t + bl)
        ..lineTo(l, t)
        ..lineTo(l + bl, t),
      // Top-right
      Path()
        ..moveTo(r - bl, t)
        ..lineTo(r, t)
        ..lineTo(r, t + bl),
      // Bottom-left
      Path()
        ..moveTo(l, b - bl)
        ..lineTo(l, b)
        ..lineTo(l + bl, b),
      // Bottom-right
      Path()
        ..moveTo(r - bl, b)
        ..lineTo(r, b)
        ..lineTo(r, b - bl),
    ]) {
      canvas.drawPath(path, bracketPaint);
    }

    // Primary colour border
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, const Radius.circular(12)),
      Paint()
        ..color = Colors.yellow.withOpacity(0.6)
        ..strokeWidth = 1.5
        ..style = PaintingStyle.stroke,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
