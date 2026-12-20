from datetime import date, datetime, timezone
from pathlib import Path
import os

from flask import Flask, request, send_from_directory, session
from dotenv import load_dotenv
from sqlalchemy.exc import IntegrityError

from models import Application, FollowUpTask, ProgressSummary, User, db

app = Flask(__name__)
load_dotenv(Path(__file__).with_name(".env"))

app.config["SQLALCHEMY_DATABASE_URI"] = os.environ["DATABASE_URL"]
app.config["SECRET_KEY"] = os.environ["SECRET_KEY"]
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = (
    os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true"
)
db.init_app(app)

@app.before_request
def require_tracker_login():
    protected_paths = ("/api/applications", "/api/summaries")

    if request.path.startswith(protected_paths):
        user_id = session.get("user_id")

        if user_id is None or db.session.get(User, user_id) is None:
            return {"error": "Authentication required."}, 401

@app.before_request
def protect_api_requests():
    if (
        request.path.startswith("/api/")
        and request.method in ("POST", "PUT", "PATCH", "DELETE")
    ):
        if request.headers.get("X-Tracker-Request") != "1":
            return {"error": "Invalid request header."}, 403


def get_owned_application(application_id):
    return db.session.scalar(
        db.select(Application).where(
            Application.id == application_id,
            Application.user_id == session["user_id"],
        )
    )


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.cli.command("init-db")
def init_db():
    db.create_all()
    print("Tracker database is ready.")

def application_to_dict(application):
    return {
        "id": application.id,
        "company": application.company,
        "role": application.role,
        "applied_on": (
            application.applied_on.isoformat() if application.applied_on else None
        ),
        "status": application.status,
        "notes": application.notes,
    }

def paginate_results(statement, key, serializer):
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 10, type=int)

    if page < 1 or not 1 <= per_page <= 50:
        return {"error": "Invalid pagination parameters."}, 400

    results = db.paginate(
        statement,
        page=page,
        per_page=per_page,
        error_out=False,
    )

    return {
        key: [serializer(item) for item in results.items],
        "pagination": {
            "page": results.page,
            "per_page": results.per_page,
            "total": results.total,
            "total_pages": results.pages,
            "has_next": results.has_next,
            "has_prev": results.has_prev,
        },
    }


@app.get("/api/applications")
def list_applications():
    statement = db.select(Application).where(
        Application.user_id == session["user_id"]
    ).order_by(Application.id.desc())

    return paginate_results(
        statement, "applications", application_to_dict
    )


@app.post("/api/applications")
@app.patch("/api/applications/<int:application_id>")
def save_application(application_id=None):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return {"error": "Send a JSON object with the application details."}, 400

    if application_id is None:
        application = Application(user_id=session["user_id"])
    else:
        application = get_owned_application(application_id)
        if application is None:
            return {"error": "Application not found."}, 404

        data = {**application_to_dict(application), **data}

    company = data.get("company")
    role = data.get("role")

    if not isinstance(company, str) or not 1 <= len(company.strip()) <= 120:
        return {"error": "Company must be between 1 and 120 characters."}, 400

    if not isinstance(role, str) or not 1 <= len(role.strip()) <= 120:
        return {"error": "Role must be between 1 and 120 characters."}, 400

    status = data.get("status", "Saved")
    if status not in ("Saved", "Applied", "Interviewing", "Offer", "Closed"):
        return {"error": "Choose a valid application status."}, 400

    applied_on = data.get("applied_on")
    if applied_on not in (None, ""):
        try:
            applied_on = date.fromisoformat(applied_on)
        except (TypeError, ValueError):
            return {"error": "Use YYYY-MM-DD for the application date."}, 400
    else:
        applied_on = None

    notes = data.get("notes", "")
    if not isinstance(notes, str):
        return {"error": "Notes must be text."}, 400

    application.company = company.strip()
    application.role = role.strip()
    application.applied_on = applied_on
    application.status = status
    application.notes = notes.strip()

    db.session.add(application)
    db.session.commit()

    return application_to_dict(application), 201 if application_id is None else 200


@app.delete("/api/applications/<int:application_id>")
def delete_application(application_id):
    application = get_owned_application(application_id)

    if application is None:
        return {"error": "Application not found."}, 404

    db.session.delete(application)
    db.session.commit()

    return "", 204

def task_to_dict(task):
    return {
        "id": task.id,
        "application_id": task.application_id,
        "description": task.description,
        "due_date": task.due_date.isoformat(),
        "completed": task.completed,
    }


@app.get("/api/applications/<int:application_id>/tasks")
def list_tasks(application_id):
    application = get_owned_application(application_id)

    if application is None:
        return {"error": "Application not found."}, 404

    return {"tasks": [task_to_dict(task) for task in application.tasks]}


@app.post("/api/applications/<int:application_id>/tasks")
def create_task(application_id):
    application = get_owned_application(application_id)

    if application is None:
        return {"error": "Application not found."}, 404

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {"error": "Send a JSON object with the task details."}, 400

    description = data.get("description")
    if not isinstance(description, str) or not 1 <= len(description.strip()) <= 250:
        return {"error": "Description must be between 1 and 250 characters."}, 400

    try:
        due_date = date.fromisoformat(data.get("due_date"))
    except (TypeError, ValueError):
        return {"error": "Enter a due date in YYYY-MM-DD format."}, 400

    task = FollowUpTask(
        application=application,
        description=description.strip(),
        due_date=due_date,
        completed=False,
    )
    db.session.add(task)
    db.session.commit()

    return task_to_dict(task), 201

@app.patch("/api/applications/<int:application_id>/tasks/<int:task_id>")
def update_task(application_id, task_id):
    task = db.session.get(FollowUpTask, task_id)
    if (
    task is None
    or task.application_id != application_id
    or get_owned_application(application_id) is None
):
        return {"error": "Follow-up task not found."}, 404

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {"error": "Send a JSON object with the task changes."}, 400

    description = data.get("description", task.description)
    if not isinstance(description, str) or not 1 <= len(description.strip()) <= 250:
        return {"error": "Description must be between 1 and 250 characters."}, 400

    try:
        due_date = date.fromisoformat(data.get("due_date", task.due_date.isoformat()))
    except (TypeError, ValueError):
        return {"error": "Enter a due date in YYYY-MM-DD format."}, 400

    completed = data.get("completed", task.completed)
    if not isinstance(completed, bool):
        return {"error": "Completed must be true or false."}, 400

    task.description = description.strip()
    task.due_date = due_date
    task.completed = completed
    db.session.commit()

    return task_to_dict(task)


@app.delete("/api/applications/<int:application_id>/tasks/<int:task_id>")
def delete_task(application_id, task_id):
    task = db.session.get(FollowUpTask, task_id)
    if (
    task is None
    or task.application_id != application_id
    or get_owned_application(application_id) is None
):
        return {"error": "Follow-up task not found."}, 404

    db.session.delete(task)
    db.session.commit()

    return "", 204

def summary_to_dict(summary):
    return {
        "id": summary.id,
        "created_at": summary.created_at,
        "report": summary.report,
    }


@app.post("/api/summaries")
def generate_summary():
    status_counts = {}
    statuses = db.session.scalars(
        db.select(Application.status).where(
            Application.user_id == session["user_id"]
        )
    ).all()

    for status in statuses:
        status_counts[status] = status_counts.get(status, 0) + 1

    statement = (
        db.select(FollowUpTask, Application)
        .join(Application, FollowUpTask.application_id == Application.id)
        .where(
            Application.user_id == session["user_id"],
            FollowUpTask.completed.is_(False),
            FollowUpTask.due_date < date.today(),
        )
        .order_by(FollowUpTask.due_date, FollowUpTask.id)
    )

    overdue_tasks = [
        {
            "id": task.id,
            "description": task.description,
            "due_date": task.due_date.isoformat(),
            "company": application.company,
            "role": application.role,
        }
        for task, application in db.session.execute(statement)
    ]

    summary = ProgressSummary(
        user_id=session["user_id"],
        created_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        report={
            "total_applications": len(statuses),
            "status_counts": status_counts,
            "overdue_tasks": overdue_tasks,
        },
    )
    db.session.add(summary)
    db.session.commit()

    return summary_to_dict(summary), 201


@app.get("/api/summaries")
def list_summaries():
    statement = db.select(ProgressSummary).where(
        ProgressSummary.user_id == session["user_id"]
    ).order_by(ProgressSummary.id.desc())

    return paginate_results(
        statement, "summaries", summary_to_dict
    )

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "dist"


@app.get("/")
@app.get("/tracker")
@app.get("/shortlist")
@app.get("/jobs/<job_id>")
def serve_frontend(job_id=None):
    return send_from_directory(FRONTEND_DIST, "index.html")


@app.get("/<path:filename>")
def serve_frontend_file(filename):
    return send_from_directory(FRONTEND_DIST, filename)

@app.post("/api/auth/signup")
def signup():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return {"error": "Invalid request."}, 400

    email = data.get("email", "")
    password = data.get("password", "")

    if not isinstance(email, str) or not isinstance(password, str):
        return {"error": "Invalid email or password."}, 400

    email = email.strip().lower()

    if not email or "@" not in email or len(email) > 255:
        return {"error": "Enter a valid email address."}, 400

    if not 12 <= len(password) <= 128:
        return {"error": "Password must be 12–128 characters."}, 400

    user = User(email=email)
    user.set_password(password)

    try:
        db.session.add(user)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return {"error": "Email is already registered."}, 409

    session.clear()
    session["user_id"] = user.id

    return {"id": user.id, "email": user.email}, 201


@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return {"error": "Invalid request."}, 400

    email = data.get("email", "")
    password = data.get("password", "")

    if not isinstance(email, str) or not isinstance(password, str):
        return {"error": "Invalid email or password."}, 400

    if len(password) > 128:
        return {"error": "Invalid email or password."}, 401

    user = db.session.scalar(
        db.select(User).where(User.email == email.strip().lower())
    )

    if user is None or not user.check_password(password):
        return {"error": "Invalid email or password."}, 401

    session.clear()
    session["user_id"] = user.id

    return {"id": user.id, "email": user.email}


@app.post("/api/auth/logout")
def logout():
    if not request.is_json:
        return {"error": "JSON request required."}, 415

    session.clear()

    return {"message": "Logged out successfully."}


@app.get("/api/auth/me")
def current_user():
    user_id = session.get("user_id")
    user = db.session.get(User, user_id) if user_id is not None else None

    if user is None:
        session.clear()
        return {"error": "Authentication required."}, 401

    return {"id": user.id, "email": user.email}