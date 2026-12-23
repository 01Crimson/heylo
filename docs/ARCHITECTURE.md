# Architecture

```
Browser / Capacitor app
  pages -> components -> design tokens
  Zustand stores -> services/api.ts
        |  HTTPS (REST)          |  WSS (signaling, chat: Phase 5+)
        v                        v
      FastAPI:  api -> services -> database
        |                        |
      MySQL (permanent)        Redis (queues, presence, locks)

Browser <== WebRTC media via TURN relay ==> Browser   (Phase 6)
```

## Decisions

- **Media never passes through the API.** Calls go through a TURN relay, so strangers do not see each other's IP address.
- **MySQL is the record, Redis is disposable.** Losing Redis may end a search, never an account or a message. Redis refuses writes when full, because silently evicting a call lock would allow double matches.
- **Alembic owns the schema.** Never edit tables in phpMyAdmin. Create a migration with `python -m alembic revision --autogenerate -m "what changed"`, and import new model modules in `app/models/__init__.py`.
- **Collation is `utf8mb4_unicode_ci`.** It exists in both MariaDB (XAMPP) and MySQL 8. MySQL 8's own default does not exist in MariaDB.
- **The API starts even when MySQL or Redis is down**, and `/api/v1/health/ready` answers 503 saying which one. Causes go to the log only.
- **One error format:** `{"error": {"code", "message", "request_id", "fields"?}}`. Submitted values are never echoed, because they may be passwords.
- **Unsafe production settings stop the server** (empty passwords, the root database user, `http://` origins, wildcard hosts).

## Design system

Colors live in `frontend/src/styles/tokens.css`, and `tokens.test.ts` fails if text contrast drops below WCAG AA. Glass has three levels, chosen in `utils/appearance.ts`:

| Level | When | What |
| --- | --- | --- |
| full | most devices | blur; plus edge refraction in Chromium browsers |
| lite | 4 or fewer CPU threads, or 3 GB memory or less | smaller blur, still background |
| solid | Reduce transparency, in the app or the device | opaque surfaces |

Use the `glass` class by default. `LensSurface` (refraction) costs more, so keep it for surfaces that float over moving content. All components are shown at `/design` in development builds.

## Folders added when they are first needed

`websocket/` and `matchmaking/` (Phase 5), `webrtc/` and `infrastructure/coturn/` (Phase 6), `infrastructure/nginx/` (Phase 12).
