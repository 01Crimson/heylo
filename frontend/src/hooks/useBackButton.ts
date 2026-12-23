import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useCall } from '@/stores/call';
import { isNativeApp } from '@/utils/platform';

const roots = ['/', '/home', '/welcome', '/login', '/verify', '/setup', '/suspended'];

/** Android's back button: close what is on top, then go back, then leave the app. */
export function useBackButton() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isNativeApp()) return;
    const listener = import('@capacitor/app').then(({ App }) =>
      App.addListener('backButton', ({ canGoBack }) => {
        const sheet = [...document.querySelectorAll('dialog[open]')].at(-1);
        const { phase, chatOpen, openChat } = useCall.getState();
        if (sheet) sheet.dispatchEvent(new Event('cancel', { cancelable: true }));
        else if (chatOpen) openChat(false);
        // Never end a call by accident: there is a button for that.
        else if (phase !== 'idle') void App.minimizeApp();
        else if (roots.includes(window.location.pathname) || !canGoBack) void App.minimizeApp();
        else void navigate(-1);
      }),
    );
    return () => void listener.then((l) => l.remove());
  }, [navigate]);
}
