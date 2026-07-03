 # Khabr News — Backend API

Backend server for **Khabr News**, a news platform. Built with Node.js, Express, and PostgreSQL (Supabase).

---

## 🧰 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** PostgreSQL (hosted on Supabase)
- **Authentication:** JWT *(update if different)*
- **Deployment:** Railway / Render
- **Frontend (separate repo):** Next.js — deployed on Vercel

---

## 📁 Project Structure

```
khabr-news-backend/
├── src/
│   ├── config/          # DB connection, environment setup
│   ├── controllers/     # Route logic / business logic
│   ├── middleware/       # Auth, error handling, validation
│   ├── models/           # Database models / queries
│   ├── routes/            # API route definitions
│   └── utils/             # Helper functions
├── .env.example          # Sample environment variables
├── .gitignore
├── package.json
├── server.js              # App entry point
└── README.md
```

*(Adjust structure above to match your actual folders)*

---

## ⚙️ Getting Started

### Prerequisites
- Node.js (v18 or higher recommended)
- npm or yarn
- A Supabase (PostgreSQL) project

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/khabr-news-backend.git
cd khabr-news-backend

# Install dependencies
npm install
```

### Environment Variables

Create a `.env` file in the root directory based on `.env.example`:

```env
PORT=5000
DATABASE_URL=postgresql://user:password@host:port/dbname
JWT_SECRET=your_jwt_secret_here
CORS_ORIGIN=http://localhost:3000
```

> ⚠️ Never commit your `.env` file. It is excluded via `.gitignore`.

### Running Locally

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

Server will run at: `http://localhost:5000`

---

## 📡 API Endpoints

| Method | Endpoint            | Description               | Auth Required |
|--------|----------------------|---------------------------|----------------|
| GET    | `/api/news`          | Get all news articles     | No             |
| GET    | `/api/news/:id`      | Get single article        | No             |
| POST   | `/api/news`          | Create a new article      | Yes            |
| PUT    | `/api/news/:id`      | Update an article         | Yes            |
| DELETE | `/api/news/:id`      | Delete an article         | Yes            |
| POST   | `/api/auth/register`  | Register a new user       | No             |
| POST   | `/api/auth/login`     | Login and get JWT token   | No             |

*(Update this table to match your actual routes)*

---

## 🗄️ Database

This project uses **PostgreSQL** hosted on **Supabase**.

To set up the schema locally or on a new instance:

```bash
psql "your-supabase-connection-string" < schema.sql
```

*(Add migration instructions here if you're using a tool like Prisma, Knex, or Sequelize)*

---

## 🚀 Deployment

This backend is deployed on **Railway** (or Render).

1. Push code to GitHub
2. Connect the repository on Railway/Render
3. Add environment variables in the dashboard (same as `.env`)
4. Set start command: `npm start`
5. Deploy — a live URL will be generated

Make sure CORS is configured to allow requests from the deployed frontend (Vercel) domain.

---

## 🔒 Security Notes

- All secrets are stored as environment variables, never hardcoded
- Passwords are hashed before storage *(e.g., using bcrypt)*
- JWT tokens are used for protected routes
- CORS is restricted to trusted origins only

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "Add your feature"`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

## 👤 Author

**Khabr News Team**
