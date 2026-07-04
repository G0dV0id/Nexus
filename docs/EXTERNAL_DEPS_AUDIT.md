# Nexus — External Dependencies Audit (Phase 3.1)

> Date: 2026-06-26
> Scope: Verify the MVP contains no external API calls, CDN references, or third-party service dependencies.

---

## Findings Summary

**✅ PASS — Nexus is fully self-contained. No external network calls are required for MVP operation.**

---

## Backend Audit

### Python Dependencies
All packages listed in `requirements.txt` are **open-source libraries** that run locally:

| Package | Purpose | External API? |
|---------|---------|---------------|
| fastapi | Web framework | ❌ No |
| uvicorn | ASGI server | ❌ No |
| sqlalchemy | ORM + SQLite driver | ❌ No |
| alembic | DB migrations | ❌ No |
| python-jose | JWT signing/verification | ❌ No |
| bcrypt | Password hashing | ❌ No |
| pydantic-settings | Config management | ❌ No |
| fpdf2 | PDF generation | ❌ No |
| websockets | WebSocket protocol (stdlib bridge) | ❌ No |
| pytest / httpx / pytest-asyncio | Test tooling only | ❌ No |

### Code Search for External API Calls
Searched `app/` for patterns that could indicate external HTTP calls:
- `requests.get/post/put/delete` → ❌ None found
- `httpx.AsyncClient` → ❌ Only in tests
- `urllib.request` → ❌ None found
- `http.client` → ❌ None found
- Full URLs (`http://`, `https://`) outside of CORS config → ❌ None found

**Conclusion:** Backend never calls any external service.

---

## Frontend Audit

### Network Dependencies
Searched all source files for external network calls:

| Check | Result |
|-------|--------|
| `fetch()` to non-localhost URLs | ❌ None found |
| Axios calls to non-localhost | ❌ None found (all go to `http://localhost:8000`) |
| Google Fonts, Google Analytics, etc. | ❌ None found |
| Any `<script src="...">` pointing outside | ❌ None found in `index.html` |
| CDN imports in JS/TS | ❌ None found |

### `index.html`
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Nexus</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```
**No external resources.** Everything is bundled by Vite.

### npm Dependencies (production)
All are frontend libraries (React, Axios, TanStack Query, etc.) — **none make external API calls on their own**. All network traffic is application-defined (to `localhost:8000`).

**Conclusion:** Frontend has no accidental external network dependencies.

---

## Electron Agent Audit

| Check | Result |
|-------|--------|
| External WebSocket endpoints (other than backend) | ❌ None |
| External HTTP calls | ❌ None |
| Telemetry/analytics | ❌ None |

Agent only connects to `ws://localhost:8000/ws` (the backend).

---

## Manual Verification Steps (Recommended before go-live)

1. Start the full app (`npm run dev` in frontend, `uvicorn` in backend).
2. Disconnect the host machine from the internet (unplug ethernet/WiFi).
3. Verify:
   - Login works
   - Seat grid loads
   - Session lifecycle functions
   - PDF receipts generate
   - WebSocket real-time sync works
4. Check browser DevTools → Network tab for any red (failed) external requests.

**Expected result:** All functionality works offline. No failed network requests appear.

---

## Recommendation

**Document that the MVP does not require internet access.** Add this to the deployment runbook for venue owners.

---

*Audit completed: 2026-06-26*
*Auditor: Code review + static analysis*
