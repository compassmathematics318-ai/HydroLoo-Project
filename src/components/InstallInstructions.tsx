import { Smartphone, Monitor } from 'lucide-react';
export function InstallInstructions() {
  return (
    <div className="install-grid">
      <article>
        <Smartphone size={26} />
        <h3>iPhone & iPad</h3>
        <p>
          Open Hydroloo in Safari. Tap the Share button, choose <strong>Add to Home Screen</strong>,
          then tap Add. If offered, enable “Open as Web App”.
        </p>
      </article>
      <article>
        <Smartphone size={26} />
        <h3>Android</h3>
        <p>
          Open Hydroloo in Chrome or a compatible browser. Open the browser menu and choose{' '}
          <strong>Install app</strong> or <strong>Add to Home screen</strong> when available.
        </p>
      </article>
      <article>
        <Monitor size={26} />
        <h3>Desktop</h3>
        <p>
          Use the app directly in your browser. Supporting browsers also show an install icon in the
          address bar. The same URL opens the same shared workspace.
        </p>
      </article>
    </div>
  );
}
