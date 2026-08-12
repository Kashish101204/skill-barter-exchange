# Skill Barter Exchange Platform

A full-stack skill-sharing platform where users can **offer their skills, discover skills from other users, and exchange them through structured barter requests**.

Built with **React, Node.js/Express, and PostgreSQL**, with JWT authentication, transactional barter workflows, reviews, notifications, search, filtering, pagination, rate limiting, and deployment configurations.

## ✨ Features

* 🔐 **Authentication & Authorization**

  * JWT-based access authentication
  * HTTP-only refresh-token cookies
  * Password hashing with bcrypt
  * Protected routes

* 🛠️ **Skills Marketplace**

  * Create, read, update, and delete skills
  * Skill categories
  * Full-text search
  * Filtering and pagination

* 🤝 **Barter Exchange Workflow**

  * Send barter requests
  * Accept, reject, or cancel requests
  * Counter-offers
  * Two-sided exchange completion
  * Transaction-safe state transitions

* ⭐ **Reviews & Ratings**

  * Review completed exchanges
  * User ratings and feedback

* 🔔 **Notifications**

  * Notifications for important barter and platform events

* 📊 **Dashboard**

  * Aggregate user activity and exchange information

* 🛡️ **Production Hardening**

  * Input validation
  * Centralized error handling
  * Rate limiting
  * Responsive UI
  * Deployment configurations for Railway and Vercel

---

## 🛠️ Tech Stack

### Frontend

* React
* Vite
* Axios
* React Router

### Backend

* Node.js
* Express.js
* JWT
* bcrypt

### Database

* PostgreSQL

### Deployment

* Railway — Backend & PostgreSQL
* Vercel — Frontend

---

## 🏗️ Project Architecture

```text
skill-barter-exchange/
│
├── backend/
│   ├── src/
│   │   ├── controllers/
│   │   ├── db/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── utils/
│   │   └── validators/
│   │
│   ├── server.js
│   ├── package.json
│   ├── railway.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── routes/
│   │
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json
│   └── .env.example
│
└── README.md
```

---

## 📌 Development Milestones

### 1. Authentication

Implemented secure authentication with:

* JWT access tokens
* HTTP-only refresh-token cookies
* bcrypt password hashing
* Protected API routes
* Authentication middleware

### 2. Skills Marketplace

Implemented the core marketplace functionality:

* Skill CRUD operations
* Categories
* Full-text search
* Filters
* Pagination

### 3. Barter Exchange Workflow

Implemented the complete exchange lifecycle:

```text
Send Request
     ↓
Accept / Reject / Counter Offer
     ↓
Negotiation
     ↓
Accepted Exchange
     ↓
Two-sided Completion
```

The workflow uses database transactions to maintain consistent state during critical operations.

### 4. Production Hardening

Added:

* Reviews and ratings
* Notifications
* Aggregate dashboard
* API rate limiting
* Input validation
* Centralized error handling
* Responsive frontend
* Railway deployment configuration
* Vercel deployment configuration

---

## 🚀 Local Setup

### Backend

```bash
cd backend
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Fill in your PostgreSQL connection string and JWT secrets.

Run database migrations:

```bash
npm run migrate
```

Start the development server:

```bash
npm run dev
```

Backend runs at:

```text
http://localhost:5000
```

### Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Set:

```text
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend runs at:

```text
http://localhost:5173
```

---

## ☁️ Deployment

### Backend → Railway

1. Create a Railway project.
2. Add a PostgreSQL database.
3. Deploy the `backend/` directory as the backend service.
4. Configure the required environment variables:

```text
DATABASE_URL
NODE_ENV=production
PGSSL=true
JWT_ACCESS_SECRET
JWT_REFRESH_SECRET
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CLIENT_ORIGIN
```

Generate secure JWT secrets with:

```bash
openssl rand -hex 32
```

5. Run the database migration:

```bash
npm run migrate
```

6. Deploy the backend.
7. Verify that:

```text
GET /health
```

returns:

```text
200
```

### Frontend → Vercel

1. Import the `frontend/` directory into Vercel.
2. Select **Vite** as the framework.
3. Configure:

```text
VITE_API_BASE_URL=https://<your-railway-app>.up.railway.app/api
```

4. Deploy the frontend.
5. Set the resulting Vercel URL as `CLIENT_ORIGIN` on Railway.

The included `vercel.json` configures SPA fallback routing so routes such as `/dashboard` and `/requests` work correctly after refresh.

---

## 📂 Important Files

| Path                        | Purpose                                                      |
| --------------------------- | ------------------------------------------------------------ |
| `backend/src/db/schema.sql` | PostgreSQL database schema                                   |
| `backend/src/controllers/`  | Business logic for application domains                       |
| `backend/src/models/`       | Database models and queries                                  |
| `backend/src/routes/`       | API route definitions                                        |
| `backend/src/validators/`   | Request validation                                           |
| `backend/src/middleware/`   | Authentication, validation, rate limiting and error handling |
| `frontend/src/pages/`       | Application pages                                            |
| `frontend/src/components/`  | Reusable UI components                                       |
| `frontend/src/api/`         | Frontend API clients                                         |

---

## 🔒 Environment Variables

Actual environment files containing secrets are **not committed to this repository**.

Use the provided examples:

```text
backend/.env.example
frontend/.env.example
```

Create local `.env` files based on these templates.

---

## 📈 Future Improvements

* Real-time notifications using WebSockets
* User profiles and skill portfolios
* Advanced recommendation system
* Image uploads
* Improved search ranking
* Admin dashboard
* Automated testing and CI/CD pipeline

---

## 👩‍💻 Author

**Kashish Gupta**

Computer Engineering — Thapar Institute of Engineering and Technology
