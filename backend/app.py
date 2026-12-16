from datetime import date, datetime, timezone
from pathlib import Path

from flask import Flask, request, send_from_directory

from models import Application, FollowUpTask, ProgressSummary, db

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///tracker.db"
db.init_app(app)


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


@app.get("/api/applications")
def list_applications():
    statement = db.select(Application).order_by(Application.id.desc())
    applications = db.session.scalars(statement).all()
    return {"applications": [application_to_dict(item) for item in applications]}


@app.post("/api/applications")
@app.patch("/api/applications/<int:application_id>")
def save_application(application_id=None):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return {"error": "Send a JSON object with the application details."}, 400

    if application_id is None:
        application = Application()
    else:
        application = db.session.get(Application, application_id)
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
    application = db.session.get(Application, application_id)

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
    application = db.session.get(Application, application_id)

    if application is None:
        return {"error": "Application not found."}, 404

    return {"tasks": [task_to_dict(task) for task in application.tasks]}


@app.post("/api/applications/<int:application_id>/tasks")
def create_task(application_id):
    application = db.session.get(Application, application_id)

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
    if task is None or task.application_id != application_id:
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
    if task is None or task.application_id != application_id:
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
    statuses = db.session.scalars(db.select(Application.status)).all()

    for status in statuses:
        status_counts[status] = status_counts.get(status, 0) + 1

    statement = (
        db.select(FollowUpTask, Application)
        .join(Application, FollowUpTask.application_id == Application.id)
        .where(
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
    statement = db.select(ProgressSummary).order_by(ProgressSummary.id.desc())
    summaries = db.session.scalars(statement).all()
    return {"summaries": [summary_to_dict(summary) for summary in summaries]}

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