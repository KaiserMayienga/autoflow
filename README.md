# AutoFlow - Automotive Workshop Management (React + Django)

Customers submit vehicle service requests in React; Django REST Framework validates and stores them in SQLite; workshop staff manage them on the dashboard.

## Run it (two terminals)

**Backend** (`backend/`)
```bash
python -m venv venv
venv\Scripts\activate            # PowerShell: .\venv\Scripts\Activate.ps1 | Linux: source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser # optional, for /admin/
python manage.py runserver
```

**Frontend** (`frontend/`)
```bash
npm install
npm run dev
```

- React: http://localhost:5173/
- API root: http://127.0.0.1:8000/api/
- Admin: http://127.0.0.1:8000/admin/

Run backend tests: `python manage.py test`

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/services/ | List services |
| POST | /api/requests/ | Submit a request (nested customer + vehicle) |
| GET | /api/requests/ | List requests (`?search=` `?status=`) |
| GET | /api/requests/<id>/ | Retrieve one |
| PATCH | /api/requests/<id>/ | Update status etc. |
| DELETE | /api/requests/<id>/ | Delete |

## Demo script
1. Start both servers. 2. Open **Request Service**, submit a real request. 3. Open **Dashboard**, find it. 4. Change status `New` -> `In Progress`. 5. Refresh the page: the status persists.

## Notes
MVP access is open (no auth) and CORS allows only the Vite dev origin. Add staff authentication before any public deployment.
