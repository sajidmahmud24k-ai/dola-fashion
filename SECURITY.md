# Security — Dola Fashion (demo)

This is a static demo prototype. There is no real backend, no real login, no real payment and no real SMS. The in-browser Admin/Staff/POS views are labelled demos and are **not** real access control.

Hardening applied:
- Content-Security-Policy with no inline scripts; self-hosted fonts; zero third-party requests.
- All interpolated data is HTML-escaped; URL parameters are allowlisted.
- localStorage reads are guarded (try/catch + shape/version checks).
- Forms use maxlength, honeypots and double-submit guards; uploads validate type/size (max 8 MB).
- Referrer-Policy: strict-origin-when-cross-origin; external links use rel="noopener noreferrer".

For a real launch, authentication, payments, order storage and notifications must move to a server with proper session security, rate limiting and audit logs. See LAUNCH-CHECKLIST.md.
