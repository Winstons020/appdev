import { Platform } from 'react-native';

// Pop-up notifications from the web browser (the Notification API).
// They show while the AEON TenantCare tab is open, even when the user is in another tab
// or app. Pop-ups when the site is fully closed would need a push server, which this
// project does not use (no separate backend server).

export type PopupPermission = 'unsupported' | 'default' | 'granted' | 'denied';

const supported = () => Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window;

export function popupPermission(): PopupPermission {
  return supported() ? window.Notification.permission : 'unsupported';
}

// Must be called from a button press; browsers block the prompt otherwise.
export async function askForPopups(): Promise<PopupPermission> {
  if (!supported()) return 'unsupported';
  return window.Notification.requestPermission();
}

// Only pop up when the user is not looking at the app; otherwise the bell is enough.
export function showPopup(message: string, onClick: () => void): void {
  if (popupPermission() !== 'granted' || document.hasFocus()) return;
  const popup = new window.Notification('AEON TenantCare', { body: message, icon: '/favicon.ico' });
  popup.onclick = () => {
    window.focus();
    onClick();
    popup.close();
  };
}
