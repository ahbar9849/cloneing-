# Forma storefront frontend (frontend only)

This folder contains only the React + Vite frontend. It does not contain or modify your FastAPI backend.

## What it connects to

The frontend calls the routes already present in your backend:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/products/`
- `GET /api/v1/categories/`
- `GET/PATCH /api/v1/users/me`
- `GET/POST /api/v1/cart` and `/api/v1/cart/items`
- `PATCH/DELETE /api/v1/cart/items/{item_id}`
- `GET/POST /api/v1/address/`
- `GET/POST /api/v1/orders`
- `POST /api/v1/orders/{order_id}/cancel`
- `GET /api/v1/orders/{order_id}/bill`
- `GET /api/v1/bills`

The backend's product response has no image URL field, so the product cards use CSS artwork.

## Run it without changing the backend

### 1. Start your existing backend exactly as you normally do

From your backend project folder, activate your Python environment and run:

```bash
uvicorn app.main:app --reload
```

Confirm the API is available at `http://127.0.0.1:8000` (open `http://127.0.0.1:8000/docs` to check).

### 2. Start this frontend in a separate terminal

Open a terminal inside this `frontend` folder and run:

```bash
npm install
npm run dev
```

Open the local URL Vite prints, usually `http://localhost:5173`.

### Why no backend CORS change is needed locally

`vite.config.js` proxies browser requests beginning with `/api` to `http://127.0.0.1:8000`. The browser talks to the Vite origin, and Vite forwards the API request to FastAPI. This avoids changing your backend's `main.py` or adding CORS middleware for local development.

The default API base is intentionally empty so requests use this proxy. Do not set `VITE_API_URL` for the standard local setup.

## If your backend runs on a different host or port

Change only the `target` in `vite.config.js` to your backend URL, for example:

```js
target: 'http://127.0.0.1:9000'
```

Restart `npm run dev` after changing it.

For production deployment, configure a reverse proxy (such as Nginx) to forward `/api` to FastAPI, or configure the backend's CORS settings for the deployed frontend origin. The local Vite proxy is a development convenience, not a production proxy.
