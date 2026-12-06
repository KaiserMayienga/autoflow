# Deploying AutoFlow: PythonAnywhere (API) + Netlify or Vercel (React)

Access is gated by one shared password (`SHARED_PASSWORD`). Every API endpoint except login needs a token issued after it is entered. Staging only: use real staff accounts and PostgreSQL before real customer data goes in.

Replace `<user>` with your PythonAnywhere username.

## 1. Push to GitHub (your machine)
First create an empty repository named `autoflow` at https://github.com/new (no README, no .gitignore; the project already has one). Public is simplest for PythonAnywhere to clone; a private repo needs a personal access token for `git clone`.

```bash
cd autoflow
git init && git add . && git commit -m "AutoFlow"
git branch -M main
git remote add origin https://github.com/KaiserMayienga/autoflow.git
git push -u origin main
```

## 2. Backend on PythonAnywhere (Bash console)
```bash
git clone https://github.com/KaiserMayienga/autoflow.git
cd autoflow/backend
mkvirtualenv autoflow --python=python3.12
pip install -r requirements.txt
python -c "import secrets; print(secrets.token_urlsafe(50))"   # copy: your DJANGO_SECRET_KEY
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser                                # optional, for /admin/
```
**Web tab** (dashboard, no terminal equivalent):
1. Add a new web app > Manual configuration > Python 3.12.
2. Source code: `/home/<user>/autoflow/backend`. Virtualenv: `/home/<user>/.virtualenvs/autoflow`.
3. Static files: URL `/static/` -> `/home/<user>/autoflow/backend/staticfiles`.
4. Turn on **Force HTTPS**.
5. Replace the WSGI file contents with:
```python
import os, sys
path = "/home/<user>/autoflow/backend"
if path not in sys.path:
    sys.path.insert(0, path)
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
os.environ["DJANGO_DEBUG"] = "0"
os.environ["DJANGO_SECRET_KEY"] = "<generated key>"
os.environ["SHARED_PASSWORD"] = "<password you will share>"
os.environ["DJANGO_ALLOWED_HOSTS"] = "<user>.pythonanywhere.com"
os.environ["CORS_ALLOWED_ORIGINS"] = "https://<your-site>.netlify.app"   # fill in after step 3
from django.core.wsgi import get_wsgi_application
application = get_wsgi_application()
```
6. Click **Reload**. Check: `https://<user>.pythonanywhere.com/api/requests/` should return 401 (locked); `/api/services/` returns the public service list.

## 3. Frontend on Netlify (your machine)
```bash
cd frontend
npm install
# the API URL is baked in at build time
VITE_API_URL=https://<user>.pythonanywhere.com/api npm run build      # PowerShell: $env:VITE_API_URL="https://<user>.pythonanywhere.com/api"; npm run build
npm install -g netlify-cli
netlify login
netlify deploy --prod --dir=dist        # first run: create a new site, note the URL
```
Vercel instead: `npx vercel --prod` (set `VITE_API_URL` in the project's environment variables first).

## 4. Close the loop
Put the real site URL (no trailing slash) into `CORS_ALLOWED_ORIGINS` in the PythonAnywhere WSGI file and **Reload**. Open the site, enter the password.

## Updating later
Backend: `cd ~/autoflow && git pull && cd backend && python manage.py migrate && python manage.py collectstatic --noinput`, then Reload. Frontend: rebuild and run `netlify deploy --prod --dir=dist`.

## Troubleshooting
- Login says "Cannot reach the server": wrong `VITE_API_URL`, or you forgot to rebuild after changing it.
- Browser console shows a CORS error: `CORS_ALLOWED_ORIGINS` doesn't exactly match the site URL (scheme included, no trailing slash).
- "Incorrect password" for the right password: `SHARED_PASSWORD` is missing in the WSGI file (empty means locked).
- 400 "Invalid HTTP_HOST": add the domain to `DJANGO_ALLOWED_HOSTS`.
- Local dev: the shared password defaults to `autoflow` when `DJANGO_DEBUG` is on.
