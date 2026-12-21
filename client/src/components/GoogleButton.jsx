import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

let gsiPromise = null;
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () => {
        gsiPromise = null;
        reject(new Error('Could not load Google'));
      };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

// "Continue with Google". Always visible. Works once GOOGLE_CLIENT_ID is set in server/.env.
export default function GoogleButton() {
  const { googleLogin } = useAuth();
  const navigate = useNavigate();
  const box = useRef(null);
  const [clientId, setClientId] = useState(null); // null = loading, '' = not set up
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api('/auth/config')
      .then((d) => setClientId(d.googleClientId || ''))
      .catch(() => setClientId(''));
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (resp) => {
            setMsg('');
            try {
              await googleLogin(resp.credential);
              navigate('/categories');
            } catch (e) {
              setMsg(e.message);
            }
          },
        });
        window.google.accounts.id.renderButton(box.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          width: Math.min(400, box.current.offsetWidth || 360),
        });
      })
      .catch(() => setMsg('Could not load Google sign-in. Check your internet connection and try again.'));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line
  }, [clientId]);

  return (
    <>
      {clientId ? (
        <div className="google-wrap" ref={box} />
      ) : (
        <button
          type="button"
          className="google-btn"
          disabled={clientId === null}
          onClick={() =>
            setMsg('Google sign-in is not set up yet. Add GOOGLE_CLIENT_ID to server/.env, restart the server, then refresh this page.')
          }
        >
          <GoogleLogo />
          Continue with Google
        </button>
      )}
      {msg && <div className="error">{msg}</div>}
      <div className="divider"><span>or</span></div>
    </>
  );
}
