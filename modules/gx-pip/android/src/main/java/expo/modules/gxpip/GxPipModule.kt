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
  companion object {
    @Volatile private var instance: GxPipModule? = null
    @Volatile private var auto = false

    // Android 8-11: called from MainActivity when the user leaves the app
    fun userLeaving(activity: android.app.Activity) {
      if (auto && Build.VERSION.SDK_INT in 26..30) instance?.let {
        try { activity.enterPictureInPictureMode(it.params(activity)) } catch (e: Exception) {}
      }
    }

    fun modeChanged(active: Boolean, closed: Boolean) {
      instance?.sendEvent("onMode", mapOf("active" to active, "closed" to closed))
    }
  }

  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("GxPip")
    Events("onToggle", "onMode")

    AsyncFunction("setAuto") { on: Boolean ->
      auto = on
      val activity = appContext.currentActivity
      if (activity != null && Build.VERSION.SDK_INT >= 31) {
        try { activity.setPictureInPictureParams(params(activity)) } catch (e: Exception) {}
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("enter") {
      val activity = appContext.currentActivity
      if (activity == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) false
      else try { activity.enterPictureInPictureMode(params(activity)) } catch (e: Exception) { false }
    }.runOnQueue(Queues.MAIN)

    OnCreate {
      instance = this@GxPipModule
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
      instance = null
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
    val builder = PictureInPictureParams.Builder()
      .setAspectRatio(Rational(16, 9))
      .setActions(listOf(action))
    if (Build.VERSION.SDK_INT >= 31) builder.setAutoEnterEnabled(auto)
    return builder.build()
  }
}
