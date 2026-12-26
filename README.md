# 🩸 LifeDrop — Backend API

\<p align="center">   \<strong>Powering LifeDrop with Secure APIs, Authentication, and Database Management.\</strong> \</p>

\<p align="center">   A RESTful backend service built to support a modern blood donation platform. \</p>

\<p align="center">   \<a href="[https://lifedrop-client-teal.vercel.app/](https://lifedrop-client-teal.vercel.app/)">🌐 Live Application\</a> •   \<a href="[https://lifedrop-server-sepia.vercel.app/](https://lifedrop-server-sepia.vercel.app/)">Backend API\</a> •   \<a href="[https://github.com/devnadiaa/lifedrop-client](https://github.com/devnadiaa/lifedrop-client)">Frontend Repository\</a> •   \<a href="[https://github.com/devnadiaa/lifedrop-server](https://github.com/devnadiaa/lifedrop-server)">Backend Repository\</a> \</p>

\<p align="center">   \<img src="[https://img.shields.io/badge/Node.js-Runtime-339933?style=for-the-badge&logo=node.js&logoColor=white](https://img.shields.io/badge/Node.js-Runtime-339933?style=for-the-badge\&logo=node.js\&logoColor=white)" alt="Node.js" />   \<img src="[https://img.shields.io/badge/Express.js-5.3.0-black?style=for-the-badge&logo=express](https://img.shields.io/badge/Express.js-5.3.0-black?style=for-the-badge\&logo=express)" alt="Express.js" />   \<img src="[https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white](https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge\&logo=mongodb\&logoColor=white)" alt="MongoDB" />   \<img src="[https://img.shields.io/badge/Better_Auth-Authentication-orange?style=for-the-badge](https://img.shields.io/badge/Better_Auth-Authentication-orange?style=for-the-badge)" alt="Better Auth" />   \<img src="[https://img.shields.io/badge/Deployment-Vercel-black?style=for-the-badge&logo=vercel](https://img.shields.io/badge/Deployment-Vercel-black?style=for-the-badge\&logo=vercel)" alt="Vercel" /> \</p>

---

## 📌 About LifeDrop Server

**LifeDrop Server** is the backend API of the LifeDrop Blood Donation Application.

It provides the server-side functionality required to manage users, authentication, blood donation requests, donor information, funding, volunteer applications, contact messages, and AI-powered chatbot interactions.

Built with Node.js, Express.js, and MongoDB, the backend provides structured REST API endpoints and protected resources for the frontend application.

### 🎯 Project Purpose

The main purpose of the backend is to:

- Provide reliable REST API services for the LifeDrop application.
- Manage user authentication and authorization.
- Store and manage blood donation-related information.
- Protect private resources through JWT verification.
- Handle funding and payment-related operations.
- Support AI-powered blood donation assistance.
- Maintain organized data management across different user roles.

---

## 🌐 Live Application & Repositories

| Resource            | Link                                                              |
| ------------------- | ----------------------------------------------------------------- |
| Live Frontend       | [LifeDrop Website](https://lifedrop-client-teal.vercel.app/)      |
| Backend API         | [LifeDrop Backend](https://lifedrop-server-sepia.vercel.app/)     |
| Frontend Repository | [GitHub Repository](https://github.com/devnadiaa/lifedrop-client) |
| Backend Repository  | [GitHub Repository](https://github.com/devnadiaa/lifedrop-server) |

---

## ✨ Key Features

### 🔐 1. Authentication & Authorization

- User authentication using Better Auth.
- MongoDB authentication adapter.
- JWT-based API authentication.
- Protected API routes.
- Role-based access control.
- Support for Admin, Donor, and Volunteer roles.
- Default donor role for newly registered users.

### 👤 2. User & Profile Management

- Retrieve authenticated user profiles.
- Update profile information.
- Manage user roles.
- Activate or block user accounts.
- Protect private user information.

### 🩸 3. Blood Donation Request Management

- Create blood donation requests.
- Retrieve public pending requests.
- Retrieve donation request details.
- Manage personal donation requests.
- Retrieve all donation requests for authorized users.
- Update donation request information.
- Delete donation requests.
- Manage donation request statuses.
- Record donation activities and history.

### 🔍 4. Donor Management

- Search registered blood donors.
- Filter donors using blood group and location.
- Retrieve donor information through API endpoints.

### 👑 5. Admin Management

- Retrieve application statistics.
- Manage registered users.
- Update user roles and account statuses.
- Manage all blood donation requests.
- Retrieve volunteer statistics.
- Access dashboard chart data.
- Review contact messages.
- Manage volunteer applications.

### 🤝 6. Volunteer Application Management

- Submit volunteer applications.
- Retrieve personal application information.
- Retrieve submitted applications for authorized management.
- Review and update application status.

### 💳 7. Funding & Payment Integration

- Create Stripe Checkout sessions.
- Retrieve personal funding history.
- Retrieve funding records for authorized users.
- Process Stripe webhook events.
- Generate PDF payment receipts.

### 🤖 8. AI-Powered Chatbot

- AI-powered blood donation assistance.
- Blood donor eligibility information.
- Donation preparation guidance.
- Blood donation process information.
- After-donation care guidance.
- Google Gemini API integration.

### 📩 9. Contact Message Management

- Receive contact form submissions.
- Store messages in MongoDB.
- Retrieve submitted messages through admin endpoints.

---

## 🛠️ Technology Stack

| Technology                | Purpose                        |
| ------------------------- | ------------------------------ |
| Node.js                   | JavaScript runtime             |
| Express.js 5              | Backend framework              |
| MongoDB                   | Database                       |
| Better Auth               | Authentication                 |
| Better Auth Mongo Adapter | MongoDB authentication storage |
| JOSE                      | JWT verification               |
| Stripe                    | Payment integration            |
| Google Gemini AI          | AI chatbot                     |
| PDFKit                    | PDF receipt generation         |
| CORS                      | Cross-origin resource sharing  |
| Dotenv                    | Environment configuration      |

---

## 📦 NPM Packages

### Dependencies

| Package                      | Purpose                         |
| ---------------------------- | ------------------------------- |
| `express`                    | REST API development            |
| `mongodb`                    | MongoDB database operations     |
| `better-auth`                | Authentication                  |
| `@better-auth/mongo-adapter` | Better Auth MongoDB adapter     |
| `jose`                       | JWT verification                |
| `cors`                       | Cross-origin resource sharing   |
| `dotenv`                     | Environment variable management |
| `stripe`                     | Payment integration             |
| `@google/genai`              | Google Gemini AI integration    |
| `pdfkit`                     | PDF generation                  |

### Development Dependencies

| Package   | Purpose                                     |
| --------- | ------------------------------------------- |
| `nodemon` | Automatic server restart during development |

---

## 🚀 Getting Started

Follow these steps to run the LifeDrop backend locally.

### 1. Clone the Repository

```bash
git clone https://github.com/devnadiaa/lifedrop-server.git
```

### 2. Navigate to the Project Directory

```bash
cd lifedrop-server
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory of the server project.

Add the following environment variables:

```env
PORT=5000

MONGODB_URI=your_mongodb_connection_string
DB_NAME=your_database_name

BETTER_AUTH_SECRET=your_better_auth_secret
BETTER_AUTH_URL=your_backend_url

CLIENT_URL=your_frontend_url

STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret

GEMINI_API_KEY=your_gemini_api_key
```

Replace the placeholder values with your actual credentials.

**Security Note:**

- Never commit your `.env` file to GitHub.
- Keep MongoDB credentials private.
- Never expose Stripe secret keys.
- Keep Better Auth secrets secure.
- Protect your Google Gemini API key.

### 5. Start the Development Server

```bash
npm run dev
```

The backend server will start using the configured port.

For the default local configuration, visit:

```text
http://localhost:5000
```

### 6. Start the Production Server

```bash
npm start
```

---

## 🔗 API Endpoints

The backend provides REST API endpoints organized into dedicated route modules.

### Authentication

| Method      | Endpoint      | Description               |
| ----------- | ------------- | ------------------------- |
| Better Auth | `/api/auth/*` | Authentication operations |

### Profile Management

| Method | Endpoint               | Description           |
| ------ | ---------------------- | --------------------- |
| GET    | `/api/private/profile` | Retrieve user profile |
| PATCH  | `/api/private/profile` | Update user profile   |

### Donation Requests

| Method | Endpoint                                   | Description                   |
| ------ | ------------------------------------------ | ----------------------------- |
| GET    | `/api/donation-requests/public`            | Retrieve public requests      |
| GET    | `/api/donation-requests/manage/all`        | Retrieve all managed requests |
| GET    | `/api/donation-requests/history`           | Retrieve donation history     |
| GET    | `/api/donation-requests`                   | Retrieve donation requests    |
| GET    | `/api/donation-requests/:id`               | Retrieve request details      |
| POST   | `/api/donation-requests`                   | Create donation request       |
| POST   | `/api/donation-requests/:id/donate`        | Submit donation information   |
| PATCH  | `/api/donation-requests/manage/:id/status` | Update managed request status |
| PATCH  | `/api/donation-requests/manage/:id`        | Update managed request        |
| DELETE | `/api/donation-requests/manage/:id`        | Delete managed request        |
| PATCH  | `/api/donation-requests/:id/status`        | Update request status         |
| PATCH  | `/api/donation-requests/:id`               | Update donation request       |
| DELETE | `/api/donation-requests/:id`               | Delete donation request       |

### Donor Search

| Method | Endpoint             | Description         |
| ------ | -------------------- | ------------------- |
| GET    | `/api/donors/search` | Search blood donors |

### Admin Management

| Method | Endpoint                      | Description                   |
| ------ | ----------------------------- | ----------------------------- |
| GET    | `/api/admin/stats`            | Retrieve dashboard statistics |
| GET    | `/api/admin/volunteer-stats`  | Retrieve volunteer statistics |
| GET    | `/api/admin/charts`           | Retrieve dashboard chart data |
| GET    | `/api/admin/volunteer-charts` | Retrieve volunteer chart data |
| GET    | `/api/admin/contact-messages` | Retrieve contact messages     |
| GET    | `/api/admin/users`            | Retrieve users                |
| PATCH  | `/api/admin/users/:id/status` | Update account status         |
| PATCH  | `/api/admin/users/:id/role`   | Update user role              |

### Funding & Payments

| Method | Endpoint                          | Description                   |
| ------ | --------------------------------- | ----------------------------- |
| POST   | `/api/funding/checkout`           | Create checkout session       |
| GET    | `/api/funding/history`            | Retrieve funding history      |
| GET    | `/api/funding/all-history`        | Retrieve all funding records  |
| GET    | `/api/funding/:paymentId/receipt` | Generate payment receipt      |
| POST   | `/api/stripe/webhook`             | Receive Stripe webhook events |

### AI Chatbot

| Method | Endpoint       | Description          |
| ------ | -------------- | -------------------- |
| POST   | `/api/ai/chat` | Send chatbot message |

### Contact Management

| Method | Endpoint       | Description            |
| ------ | -------------- | ---------------------- |
| POST   | `/api/contact` | Submit contact message |

### Volunteer Applications

| Method | Endpoint                                     | Description                   |
| ------ | -------------------------------------------- | ----------------------------- |
| POST   | `/api/volunteer-applications`                | Submit volunteer application  |
| GET    | `/api/volunteer-applications/my-application` | Retrieve personal application |
| GET    | `/api/volunteer-applications`                | Retrieve applications         |
| PATCH  | `/api/volunteer-applications/:id`            | Update application            |

**Note:** Access to protected endpoints depends on authentication and authorization requirements.

---

## 🗄️ Database Collections

LifeDrop uses MongoDB to store and manage application data.

| Collection              | Purpose                               |
| ----------------------- | ------------------------------------- |
| `user`                  | User accounts and profile information |
| `donationRequests`      | Blood donation requests               |
| `donationHistory`       | Donation activity records             |
| `volunteerApplications` | Volunteer applications                |
| `payments`              | Funding and payment records           |
| `contactMessages`       | Contact form submissions              |

---

## 📁 Project Structure

```text
lifedrop-server/
│
├── src/
│   │
│   ├── config/
│   │   ├── auth.js
│   │   ├── db.js
│   │   └── stripe.js
│   │
│   ├── knowledge/
│   │   └── lifedropKnowledge.js
│   │
│   ├── middleware/
│   │   └── verifyToken.js
│   │
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── aiChatbotRoutes.js
│   │   ├── contactRoutes.js
│   │   ├── donationRoutes.js
│   │   ├── donorRoutes.js
│   │   ├── fundingRoutes.js
│   │   ├── privateRoutes.js
│   │   ├── stripeWebhookRoutes.js
│   │   └── volunteerApplicationRoutes.js
│   │
│   └── index.js
│
├── .env
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

## 🔐 Security & API Protection

LifeDrop uses authentication and authorization mechanisms to protect backend resources.

- Better Auth for authentication.
- JWT verification using JOSE.
- Protected API endpoints.
- Role-based access control.
- Environment variables for sensitive configuration.
- CORS configuration for frontend-backend communication.
- Stripe webhook signature verification.

---

## 🔄 Frontend & Backend Integration

The LifeDrop frontend communicates with the backend through REST API requests.

**Frontend:** Next.js, React, TypeScript
**Backend:** Node.js, Express.js
**Database:** MongoDB

The backend provides the API services required by the frontend for authentication, user management, donation requests, funding, volunteer applications, and other application features.

**Frontend Repository:**
[https://github.com/devnadiaa/lifedrop-client](https://github.com/devnadiaa/lifedrop-client)

---

## 👩‍💻 Developer

\<p align="center">
&#x20; \<strong>Nadia Akter\</strong>\<br/>
&#x20; Full Stack Web Development Learner
\</p>

\<p align="center">
&#x20; \<a href="[https://github.com/devnadiaa](https://github.com/devnadiaa)">GitHub\</a> •
&#x20; \<a href="[https://nadia-portfolio-omega.vercel.app/](https://nadia-portfolio-omega.vercel.app/)">Portfolio\</a>
\</p>

---

## ❤️ Our Mission

LifeDrop is built with the belief that technology can help make blood donation more accessible and organized.

By connecting donors and recipients through a reliable platform, LifeDrop aims to encourage voluntary blood donation and support people in need.

\<h3 align="center">🩸 Give Blood. Save Lives. Be Someone's Hero.\</h3>

\<p align="center">   Made with ❤️ by Nadia Akter \</p>
