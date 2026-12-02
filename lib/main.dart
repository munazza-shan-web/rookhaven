import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

void main() => runApp(const RookhavenApp());

const _viewType = 'com.rookhaven.rookhaven/game';
const _gameChannel = MethodChannel(_viewType);

class RookhavenApp extends StatelessWidget {
  const RookhavenApp({super.key});

  static Future<void> _goBack() async {
    if (await _gameChannel.invokeMethod<bool>('goBack') != true) {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Rookhaven',
      theme: ThemeData.dark(),
      home: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _goBack();
        },
        child: Scaffold(
          backgroundColor: const Color(0xFF15111F),
          body: SafeArea(
            child: PlatformViewLink(
              viewType: _viewType,
              surfaceFactory: (context, controller) {
                return AndroidViewSurface(
                  controller: controller as AndroidViewController,
                  gestureRecognizers: const <Factory<OneSequenceGestureRecognizer>>{},
                  hitTestBehavior: PlatformViewHitTestBehavior.opaque,
                );
              },
              onCreatePlatformView: (params) {
                return PlatformViewsService.initExpensiveAndroidView(
                  id: params.id,
                  viewType: params.viewType,
                  layoutDirection: TextDirection.ltr,
                  onFocus: () => params.onFocusChanged(true),
                )
                  ..addOnPlatformViewCreatedListener(params.onPlatformViewCreated)
                  ..create();
              },
            ),
          ),
        ),
      ),
    );
  }
}
