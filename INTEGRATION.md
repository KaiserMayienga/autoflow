# Connecting the AutoFlow AI landing site to the Django API

Base URL: `https://kaisermayienga.pythonanywhere.com/api`

Public endpoints (no password): `GET /services/` and `POST /requests/`. Everything else needs the staff token.
The landing site's origin must be listed in `CORS_ALLOWED_ORIGINS` on PythonAnywhere (comma-separated).

## Services (single source of truth)
```js
const services = await (await fetch(`${API}/services/`)).json();
// [{ name: "Brakes", description: "...", safety_check: true }, ...]
```
`safety_check: true` = a technician must review the job before it is quoted or confirmed.

## Book a visit
```js
const res = await fetch(`${API}/requests/`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    customer: { full_name, email, phone },
    vehicle: { registration, make, model, year },        // all four are required
    service_type: "Brakes",                              // must be a name from /services/
    description,                                         // max 2000 characters
    appointment_date: "2026-12-10",                      // YYYY-MM-DD, not in the past
  }),
});
```
- `201`: booking saved. Show `data.id` as the reference. `data.needs_technician_check` tells you whether to say "a technician will review this first".
- `400`: field errors shaped like `{ "customer": { "email": ["..."] }, "vehicle": { "year": ["..."] }, "appointment_date": ["..."] }`.
- `429`: too many bookings from this network (30 per hour); ask the customer to try later.
- Bookings arrive on the staff dashboard tagged "Web" and, for safety jobs, "Safety check".
