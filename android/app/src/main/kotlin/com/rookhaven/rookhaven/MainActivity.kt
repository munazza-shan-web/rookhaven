package com.rookhaven.rookhaven

import android.content.Context
import android.view.View
import io.flutter.FlutterInjector
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMessageCodec
import io.flutter.plugin.platform.PlatformView
import io.flutter.plugin.platform.PlatformViewFactory

class MainActivity : FlutterActivity() {
    private var gameView: GameWebView? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val loader = FlutterInjector.instance().flutterLoader()
        flutterEngine.platformViewsController.registry.registerViewFactory(
            VIEW_TYPE,
            object : PlatformViewFactory(StandardMessageCodec.INSTANCE) {
                override fun create(context: Context, viewId: Int, args: Any?): PlatformView {
                    val game = GameWebView(context, loader::getLookupKeyForAsset)
                    gameView = game
                    return object : PlatformView {
                        override fun getView(): View = game
                        override fun dispose() {
                            if (gameView === game) gameView = null
                            game.dispose()
                        }
                    }
                }
            }
        )
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, VIEW_TYPE)
            .setMethodCallHandler { call, result ->
                if (call.method == "goBack") {
                    result.success(gameView?.goBack() ?: false)
                } else {
                    result.notImplemented()
                }
            }
    }

    companion object {
        private const val VIEW_TYPE = "com.rookhaven.rookhaven/game"
    }
}
