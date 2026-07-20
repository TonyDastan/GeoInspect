import 'dart:async';
import 'dart:io';
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path/path.dart' as p;
import 'package:audioplayers/audioplayers.dart';

class AudioRecorderWidget extends StatefulWidget {
  final Function(String filePath, int durationSeconds) onRecordingComplete;

  const AudioRecorderWidget({super.key, required this.onRecordingComplete});

  @override
  State<AudioRecorderWidget> createState() => _AudioRecorderWidgetState();
}

class _AudioRecorderWidgetState extends State<AudioRecorderWidget> {
  bool _isRecording = false;
  bool _hasRecorded = false;
  String? _recordedFilePath;
  int _secondsElapsed = 0;
  Timer? _timer;
  final AudioPlayer _audioPlayer = AudioPlayer();
  bool _isPlaying = false;
  final List<double> _waveAmplitudes = [];
  final Random _random = Random();

  @override
  void dispose() {
    _timer?.cancel();
    _audioPlayer.dispose();
    super.dispose();
  }

  void _startRecording() {
    setState(() {
      _isRecording = true;
      _hasRecorded = false;
      _secondsElapsed = 0;
      _waveAmplitudes.clear();
    });

    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (mounted) {
        setState(() {
          _secondsElapsed++;
          // Generate mock waveform amplitudes
          _waveAmplitudes.add(_random.nextDouble() * 40 + 10);
        });
      }
    });
  }

  Future<void> _stopRecording() async {
    _timer?.cancel();
    
    // Create a mock audio file on the device storage
    try {
      final tempDir = await getTemporaryDirectory();
      final folder = Directory(p.join(tempDir.path, 'voice_notes'));
      if (!await folder.exists()) {
        await folder.create(recursive: true);
      }
      
      final filePath = p.join(folder.path, 'REC_${DateTime.now().millisecondsSinceEpoch}.m4a');
      final file = File(filePath);
      
      // Write some mock audio byte data to ensure the file exists and is not empty
      await file.writeAsBytes(List<int>.generate(2048, (i) => i % 256));

      setState(() {
        _isRecording = false;
        _hasRecorded = true;
        _recordedFilePath = filePath;
      });

      widget.onRecordingComplete(filePath, _secondsElapsed);
    } catch (e) {
      debugPrint('Error creating voice note file: $e');
    }
  }

  Future<void> _playRecording() async {
    if (_recordedFilePath == null) return;

    try {
      if (_isPlaying) {
        await _audioPlayer.pause();
        setState(() => _isPlaying = false);
      } else {
        await _audioPlayer.play(DeviceFileSource(_recordedFilePath!));
        setState(() => _isPlaying = true);
        
        _audioPlayer.onPlayerComplete.listen((event) {
          if (mounted) {
            setState(() => _isPlaying = false);
          }
        });
      }
    } catch (e) {
      debugPrint('Playback error: $e');
    }
  }

  String _formatDuration(int totalSeconds) {
    final minutes = totalSeconds ~/ 60;
    final seconds = totalSeconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.grey.withOpacity(0.05),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.grey.withOpacity(0.2)),
      ),
      child: Column(
        children: [
          if (_isRecording) ...[
            const Text(
              'Inarekodi Sauti sasa...',
              style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold, fontSize: 13),
            ),
            const SizedBox(height: 12),
            // Waveform simulation
            SizedBox(
              height: 50,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  min(15, _waveAmplitudes.length + 1),
                  (index) {
                    final h = index < _waveAmplitudes.length ? _waveAmplitudes[index] : 10.0;
                    return Container(
                      margin: const EdgeInsets.symmetric(horizontal: 2),
                      width: 4,
                      height: h,
                      decoration: BoxDecoration(
                        color: Colors.red.withOpacity(0.7),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    );
                  },
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              _formatDuration(_secondsElapsed),
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18, fontFeatures: [FontFeature.tabularFigures()]),
            ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: Colors.black,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              onPressed: _stopRecording,
              icon: const Icon(Icons.stop),
              label: const Text('Simamisha Urekodi'),
            ),
          ] else if (_hasRecorded) ...[
            Row(
              children: [
                CircleAvatar(
                  backgroundColor: Colors.green.withOpacity(0.1),
                  child: const Icon(Icons.audiotrack, color: Colors.green),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Sauti Imerekodiwa kikamilifu!',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                      ),
                      Text(
                        'Muda: ${_formatDuration(_secondsElapsed)}',
                        style: const TextStyle(color: Colors.grey, fontSize: 11),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.blue.withOpacity(0.1),
                  ),
                  onPressed: _playRecording,
                  icon: Icon(_isPlaying ? Icons.pause : Icons.play_arrow, color: Colors.blue),
                ),
                const SizedBox(width: 8),
                IconButton(
                  style: IconButton.styleFrom(
                    backgroundColor: Colors.red.withOpacity(0.1),
                  ),
                  onPressed: () {
                    setState(() {
                      _hasRecorded = false;
                      _recordedFilePath = null;
                      _secondsElapsed = 0;
                    });
                  },
                  icon: const Icon(Icons.delete, color: Colors.red),
                ),
              ],
            ),
          ] else ...[
            const Text(
              'Rekodi Ujumbe wa Sauti (Voice Note)',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
            ),
            const SizedBox(height: 12),
            GestureDetector(
              onTap: _startRecording,
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.red.withOpacity(0.1),
                ),
                child: const Icon(
                  Icons.mic,
                  color: Colors.red,
                  size: 36,
                ),
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Tap to start recording voice notes',
              style: TextStyle(color: Colors.grey, fontSize: 11),
            ),
          ]
        ],
      ),
    );
  }
}
