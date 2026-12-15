# Security

## Reporting

Please report vulnerabilities privately using GitHub’s **Security → Report a vulnerability** feature on the repository. Do not open a public issue for a security problem. Include affected browser/version, steps to reproduce, and impact.

## Design notes

- **No backend.** Softlight is a static client-side app. There is no server to compromise and no photo upload path.
- **Local-only photo processing.** Images stay in browser memory. Favorites, recent presets, and AI settings are stored in `localStorage` under `softlight-preferences`.
- **Optional Gemini key.** The key is stored in `localStorage` and sent only to the Gemini API as the `x-goog-api-key` header when the user presses the AI button. This is suitable for a personal local deployment; for a public deployment, proxy the request through your own server so the key is not exposed to the browser.
- **HEIC decoder.** `heic2any` is loaded on demand from the app’s own assets and cached by the service worker on first use.
- **No analytics or third-party runtime scripts** are included by default. Sample photos are served from the same origin.

## Supported versions

The latest release on `main` is supported with security fixes. This is a small project without a formal LTS window.
