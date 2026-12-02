import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:url_launcher/url_launcher.dart';

void main() => runApp(const RookhavenApp());

const _assetHost = 'appassets.androidplatform.net';
const _gamePath = '/assets/flutter_assets/assets/game/';
const _gameUrl = 'https://$_assetHost${_gamePath}index.html';

class RookhavenApp extends StatelessWidget {
  const RookhavenApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Rookhaven',
      theme: ThemeData.dark(),
      home: const _GameScreen(),
    );
  }
}

class _GameScreen extends StatefulWidget {
  const _GameScreen();

  @override
  State<_GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<_GameScreen> {
  InAppWebViewController? _controller;

  bool _isGamePage(Uri uri) =>
      uri.scheme == 'https' &&
      uri.host == _assetHost &&
      uri.path.startsWith(_gamePath);

  Future<void> _goBack() async {
    final controller = _controller;
    if (controller != null && await controller.canGoBack()) {
      await controller.goBack();
    } else {
      await SystemNavigator.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _goBack();
      },
      child: Scaffold(
        backgroundColor: const Color(0xFF15111F),
        body: SafeArea(
          child: InAppWebView(
            initialUrlRequest: URLRequest(url: WebUri(_gameUrl)),
            initialSettings: InAppWebViewSettings(
              javaScriptEnabled: true,
              domStorageEnabled: true,
              allowFileAccess: false,
              allowContentAccess: false,
              useShouldOverrideUrlLoading: true,
              webViewAssetLoader: WebViewAssetLoader(
                pathHandlers: [AssetsPathHandler(path: '/assets/')],
              ),
            ),
            onWebViewCreated: (controller) {
              _controller = controller;
              controller.addJavaScriptHandler(
                handlerName: 'copyDraft',
                callback: (arguments) async {
                  final currentUrl = await controller.getUrl();
                  if (currentUrl == null ||
                      !_isGamePage(currentUrl.uriValue) ||
                      arguments.length != 1 ||
                      arguments.first is! String) {
                    return false;
                  }
                  await Clipboard.setData(
                    ClipboardData(text: arguments.first as String),
                  );
                  return true;
                },
              );
            },
            shouldOverrideUrlLoading: (controller, action) async {
              final url = action.request.url?.uriValue;
              if (url != null && _isGamePage(url)) {
                return NavigationActionPolicy.ALLOW;
              }
              if (url?.scheme == 'mailto') {
                try {
                  if (await launchUrl(
                    url!,
                    mode: LaunchMode.externalApplication,
                  )) {
                    return NavigationActionPolicy.CANCEL;
                  }
                } on PlatformException {
                  // Show a fallback message when no email app can handle it.
                }
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'No email app is available. Copy the message instead.',
                      ),
                    ),
                  );
                }
              }
              return NavigationActionPolicy.CANCEL;
            },
          ),
        ),
      ),
    );
  }
}
