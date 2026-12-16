import React from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import type { NotificationPermissionState } from '../pwa/usePwaNotifications';

interface PwaHudButtonProps {
  canPromptInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  isOnline: boolean;
  notificationPermission: NotificationPermissionState;
  onOpenPrompt: () => void;
}

export const PwaHudButton: React.FC<PwaHudButtonProps> = ({
  canPromptInstall,
  isStandalone,
  isIos,
  isOnline,
  notificationPermission,
  onOpenPrompt,
}) => {
  const alertsGranted = notificationPermission === 'granted';
  const alertsDenied = notificationPermission === 'denied';
  const showInstallHint = !isStandalone && (canPromptInstall || isIos);

  return (
    <div className="flex items-center gap-1">
      {!isOnline && (
        <span
          title="Offline Mode — cached assets active; progress syncs when reconnected"
          className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-500/20 text-amber-200 border border-amber-400/50"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Offline</span>
        </span>
      )}

      <button
        type="button"
        onClick={onOpenPrompt}
        title={
          alertsGranted
            ? 'Phone Alerts Active'
            : showInstallHint
              ? 'Install Emberward & Enable Phone Alerts'
              : 'Enable Phone Alerts'
        }
        className={`flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
          alertsGranted && isStandalone
            ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/45 hover:bg-emerald-900/80'
            : alertsDenied
              ? 'bg-slate-950/90 text-slate-400 border-slate-700/80 hover:bg-slate-900'
              : 'bg-slate-950/90 text-amber-300 border-amber-500/45 hover:bg-slate-900'
        }`}
      >
        {alertsGranted ? (
          <BellRing className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        ) : alertsDenied ? (
          <BellOff className="w-3.5 h-3.5 shrink-0" />
        ) : showInstallHint ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Bell className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="hidden md:inline">
          {alertsGranted
            ? isStandalone
              ? 'Alerts On'
              : showInstallHint
                ? 'Install App'
                : 'Alerts On'
            : showInstallHint
              ? 'Install App'
              : 'Phone Alerts'}
        </span>
      </button>
    </div>
  );
};

interface PwaInstallPromptProps {
  visible: boolean;
  canPromptInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  isOnline: boolean;
  notificationPermission: NotificationPermissionState;
  onInstallAndEnable: () => void;
  onEnableAlertsOnly: () => void;
  onDismiss: () => void;
}

export const PwaInstallPrompt: React.FC<PwaInstallPromptProps> = ({
  visible,
  canPromptInstall,
  isStandalone,
  isIos,
  isOnline,
  notificationPermission,
  onInstallAndEnable,
  onEnableAlertsOnly,
  onDismiss,
}) => {
  if (!visible) return null;

  const alertsGranted = notificationPermission === 'granted';
  const alertsDenied = notificationPermission === 'denied';
  const iosNeedsHomeScreen = isIos && !isStandalone;

  // Hide automatically when already installed AND notifications are granted
  if (isStandalone && alertsGranted && isOnline) return null;

  return (
    <div
      role="region"
      aria-label="Install App and Enable Phone Alerts"
      className="fixed bottom-24 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,26rem)] pointer-events-auto"
    >
      <div className="rounded-2xl bg-slate-950/96 border border-emerald-500/45 shadow-2xl p-3 sm:p-3.5 backdrop-blur-md">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
            {iosNeedsHomeScreen ? (
              <Smartphone className="w-4 h-4" />
            ) : (
              <BellRing className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white">
                {iosNeedsHomeScreen
                  ? 'Install Emberward for Phone Alerts'
                  : canPromptInstall
                    ? 'Install App / Enable Phone Alerts'
                    : 'Enable Emberward Phone Alerts'}
              </div>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss install and alerts prompt"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {iosNeedsHomeScreen ? (
              <p className="text-[11px] sm:text-xs text-slate-200 leading-snug">
                Tap the <Share className="w-3.5 h-3.5 inline-block text-sky-400 mx-0.5 -mt-0.5" /> Share button and select &lsquo;Add to Home Screen&rsquo; to enable phone alerts.
              </p>
            ) : (
              <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                Get lock-screen &amp; banner alerts for the 15:00–19:00 Crisis Window, harvest readiness, solar panel care, and El Niño events.
              </p>
            )}

            {!isOnline && (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[10px] font-mono text-amber-200">
                <WifiOff className="w-3 h-3" />
                <span>Offline — cached app shell active</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {canPromptInstall && (
                <button
                  type="button"
                  onClick={onInstallAndEnable}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{alertsGranted ? 'Add to Home Screen' : 'Install App & Enable Alerts'}</span>
                </button>
              )}

              {!alertsGranted && !alertsDenied && (!canPromptInstall || iosNeedsHomeScreen) && (
                <button
                  type="button"
                  onClick={onEnableAlertsOnly}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow cursor-pointer transition-colors"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Enable Phone Alerts</span>
                </button>
              )}

              {alertsGranted && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Notifications enabled</span>
                </span>
              )}

              {alertsDenied && (
                <span className="text-[11px] text-amber-300">
                  Notifications blocked in browser settings — allow notifications in site settings to receive phone alerts.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
