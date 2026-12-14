from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Application(db.Model):
    __tablename__ = "applications"

    id = db.Column(db.Integer, primary_key=True)
    company = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(120), nullable=False)
    applied_on = db.Column(db.Date)
    status = db.Column(db.String(30), nullable=False, default="Saved")
    notes = db.Column(db.Text)

    tasks = db.relationship(
        "FollowUpTask",
        back_populates="application",
        cascade="all, delete-orphan",
    )


class FollowUpTask(db.Model):
    __tablename__ = "follow_up_tasks"

    id = db.Column(db.Integer, primary_key=True)
    application_id = db.Column(
        db.Integer,
        db.ForeignKey("applications.id"),
        nullable=False,
    )
    description = db.Column(db.String(250), nullable=False)
    due_date = db.Column(db.Date, nullable=False)
    completed = db.Column(db.Boolean, nullable=False, default=False)

    application = db.relationship("Application", back_populates="tasks")

class ProgressSummary(db.Model):
    __tablename__ = "progress_summaries"

    id = db.Column(db.Integer, primary_key=True)
    created_at = db.Column(db.String(32), nullable=False)
    report = db.Column(db.JSON, nullable=False)