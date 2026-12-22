package expo.modules.gxpip

import android.app.PendingIntent
import android.app.PictureInPictureParams
import android.app.RemoteAction
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.drawable.Icon
import android.os.Build
import android.util.Rational
import androidx.annotation.RequiresApi
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val TOGGLE = "bb.geocentrix.lk.app.PIP_TOGGLE"

class GxPipModule : Module() {
  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("GxPip")
    Events("onToggle")

    AsyncFunction("enter") {
      val activity = appContext.currentActivity
      if (activity == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) false
      else try { activity.enterPictureInPictureMode(params(activity)) } catch (e: Exception) { false }
    }.runOnQueue(Queues.MAIN)

    OnCreate {
      val context = appContext.reactContext
      if (context != null) {
        val r = object : BroadcastReceiver() {
          override fun onReceive(c: Context?, i: Intent?) { sendEvent("onToggle", emptyMap<String, Any>()) }
        }
        val filter = IntentFilter(TOGGLE)
        if (Build.VERSION.SDK_INT >= 33) context.registerReceiver(r, filter, Context.RECEIVER_NOT_EXPORTED)
        else context.registerReceiver(r, filter)
        receiver = r
      }
    }

    OnDestroy {
      receiver?.let { appContext.reactContext?.unregisterReceiver(it) }
      receiver = null
    }
  }

  @RequiresApi(Build.VERSION_CODES.O)
  private fun params(context: Context): PictureInPictureParams {
    val intent = PendingIntent.getBroadcast(
      context, 0, Intent(TOGGLE).setPackage(context.packageName), PendingIntent.FLAG_IMMUTABLE
    )
    val action = RemoteAction(
      Icon.createWithResource(context, android.R.drawable.ic_media_play), "Play / Pause", "Play or pause", intent
    )
    return PictureInPictureParams.Builder()
      .setAspectRatio(Rational(16, 9))
      .setActions(listOf(action))
      .build()
  }
}
