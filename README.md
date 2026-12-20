# Remote Job Board & Application Tracker

A full-stack productivity application that helps job seekers
discover remote job opportunities, track applications, manage
follow-up tasks, and generate progress summaries.

## Technologies Used

- React
- JavaScript
- HTML and CSS
- Vite
- Python
- Flask
- SQLAlchemy
- PostgreSQL
- REST APIs
- Git and GitHub
- Render

## Core Features

- Browse and search remote job listings using the Remotive API
- View job descriptions and salary information
- Save jobs to a shortlist
- Create user accounts, log in, and log out
- Manage job applications with full CRUD functionality
- Manage follow-up tasks with full CRUD functionality
- Generate and retrieve saved progress summaries
- Restrict tracker records to their authenticated owners
- Paginate application records and progress summaries
- Handle loading states and failed requests

## Local Setup

Clone the repository:

```bash
git clone https://github.com/ashleylopez8976/remote-job-board.git
cd remote-job-board
git switch project-2-final
```

Install and start PostgreSQL. Create a database user and database:

```bash
sudo -u postgres createuser --pwprompt tracker_user
sudo -u postgres createdb -O tracker_user remote_job_tracker
```

### Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` file inside the backend directory containing:

```env
DATABASE_URL=postgresql+psycopg://tracker_user:YOUR_URL_ENCODED_PASSWORD@localhost:5432/remote_job_tracker
SECRET_KEY=YOUR_RANDOM_SECRET_KEY
SESSION_COOKIE_SECURE=false
```

Replace the placeholders with your database credentials and a securely
generated secret key. Keep this file private.

Initialize the database and start Flask:

```bash
python -m flask --app app init-db
python -m flask --app app run
```

### Frontend Setup

Open a separate terminal in the project root:

```bash
npm ci
npm run dev
```

Open http://127.0.0.1:5173 in your browser.

## Security Features

- Password hashing
- Session-based authentication
- Ownership-based authorization
- CSRF protection using a custom request header
- Environment variables for database credentials and secret keys
- Input validation and error handling

## Project Purpose

This application was developed as part of my Cyber Engineering
program at Flatiron School to demonstrate full-stack development,
database integration, authentication, authorization, and
REST API design.