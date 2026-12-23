# Heylo

Random video calls between adults who share interests. React + FastAPI + MySQL + Redis + WebRTC, with Firebase for hosting, Google sign-in and push notifications.

**Status: Phase 1 of 12 (foundation).** There are no accounts, matching or calls yet. Do not make it public until the safety features of Phase 9 work.

## What you need

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 22.22.2+ or 24.15+ | check with `node -v` |
| Python | 3.11 or newer | check with `py --version` |
| XAMPP | any recent | only its MySQL (MariaDB) is used |
| Redis | 6 or newer | Windows has no official build, see below |

## Set up on Windows (PowerShell)

**1. Create the database.** Start MySQL in the XAMPP Control Panel, open <http://localhost/phpmyadmin> (this page also needs Apache running), choose the **SQL** tab, change the password, and run:

```sql
CREATE DATABASE heylo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'heylo'@'localhost' IDENTIFIED BY 'choose-a-password';
CREATE USER 'heylo'@'127.0.0.1' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON heylo.* TO 'heylo'@'localhost';
GRANT ALL PRIVILEGES ON heylo.* TO 'heylo'@'127.0.0.1';
```

**2. Start Redis.** Pick one:

- WSL: `wsl --install`, then inside Ubuntu `sudo apt install redis-server` and `sudo service redis-server start`
- [Memurai Developer](https://www.memurai.com/), a Redis-compatible Windows service
- Docker: `docker compose up -d redis`

**3. Create your settings file** in the project folder, then put your password after `MYSQL_PASSWORD=`:

```powershell
Copy-Item .env.example .env
notepad .env
```

**4. Backend** (first terminal):

```powershell
cd backend
py -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m alembic upgrade head
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

**5. Frontend** (second terminal):

```powershell
cd frontend
npm ci
npm run dev
```

Open <http://localhost:5173>. The Home screen shows whether the API, MySQL and Redis are really running, and what to do if one is not.

API reference: <http://localhost:8000/api/docs>

## Checks

```powershell
# in frontend: lint, types, tests, production build
npm run check

# in backend
.venv\Scripts\python -m ruff check .
.venv\Scripts\python -m mypy
.venv\Scripts\python -m pytest
```

Backend tests that need a real database and Redis are skipped by default. To run them, create a second database named `heylo_test`, give the `heylo` user access to it, then:

```powershell
$env:HEYLO_INTEGRATION=1; $env:MYSQL_DATABASE="heylo_test"
.venv\Scripts\python -m pytest
Remove-Item Env:HEYLO_INTEGRATION, Env:MYSQL_DATABASE
```

## More

- [Architecture](docs/ARCHITECTURE.md)
- [Firebase and other outside services](docs/SERVICES.md)
