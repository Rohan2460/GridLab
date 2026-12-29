import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import Boolean, DateTime, Enum as SAEnum, ForeignKey, String, Text
from sqlalchemy import UniqueConstraint, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from api.models.enums import ActivityType, CourseStatus, SubmissionStatus, UserRole


def enum_column(enum_class, name: str):
    return SAEnum(
        enum_class,
        name=name,
        native_enum=False,
        values_callable=lambda cls: [item.value for item in cls],
    )


def owned(back_populates: str):
    """Children that are deleted with their parent, by the database."""
    return relationship(
        back_populates=back_populates,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "user"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True)
    role: Mapped[UserRole] = mapped_column(enum_column(UserRole, "user_role"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    disabled: Mapped[bool] = mapped_column(Boolean, default=False)

    membership: Mapped[list["CourseMembership"]] = owned("user")
    submissions: Mapped[list["Submission"]] = owned("user")
    sessions: Mapped[list["UserSession"]] = owned("user")
    # "all" leaves it to the database to refuse deleting a creator
    created_activities: Mapped[list["Activity"]] = relationship(
        back_populates="creator", passive_deletes="all"
    )
    # Same here: a user who teaches a course can't be deleted
    taught_courses: Mapped[list["Course"]] = relationship(
        back_populates="instructor", passive_deletes="all"
    )


class Course(Base):
    __tablename__ = "course"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True)
    title: Mapped[str] = mapped_column(String(200))
    status: Mapped[CourseStatus] = mapped_column(
        enum_column(CourseStatus, "course_status")
    )
    instructor_id: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="RESTRICT"), index=True
    )

    instructor: Mapped["User"] = relationship(back_populates="taught_courses")

    membership: Mapped[list["CourseMembership"]] = owned("course")
    activities: Mapped[list["Activity"]] = owned("course")


class CourseMembership(Base):
    __tablename__ = "course_membership"
    __table_args__ = (
        UniqueConstraint("course_id", "user_id", name="uq_course_membership"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("course.id", ondelete="CASCADE")
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )

    course: Mapped["Course"] = relationship(back_populates="membership")
    user: Mapped["User"] = relationship(back_populates="membership")


class Activity(Base):
    __tablename__ = "activity"

    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("course.id", ondelete="CASCADE"), index=True
    )
    created_by: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="RESTRICT"), index=True
    )
    type: Mapped[ActivityType] = mapped_column(
        enum_column(ActivityType, "activity_type")
    )
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    due_on: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    course: Mapped["Course"] = relationship(back_populates="activities")
    creator: Mapped["User"] = relationship(back_populates="created_activities")
    submissions: Mapped[list["Submission"]] = relationship(
        back_populates="activity", passive_deletes=True
    )


class Submission(Base):
    __tablename__ = "submission"

    id: Mapped[int] = mapped_column(primary_key=True)
    activity_id: Mapped[int | None] = mapped_column(
        ForeignKey("activity.id", ondelete="SET NULL"), index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[SubmissionStatus] = mapped_column(
        enum_column(SubmissionStatus, "submission_status")
    )
    # TODO: what to do with this path field
    # path: Mapped[str] = mapped_column(String(500))
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    activity: Mapped["Activity | None"] = relationship(back_populates="submissions")
    user: Mapped["User"] = relationship(back_populates="submissions")


class Workspace(Base):
    __tablename__ = "workspace"
    # One workspace per student per activity
    __table_args__ = (
        UniqueConstraint("activity_id", "user_id", name="uq_workspace"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    activity_id: Mapped[int | None] = mapped_column(
        ForeignKey("activity.id", ondelete="SET NULL")
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[SubmissionStatus] = mapped_column(
        enum_column(SubmissionStatus, "submission_status")
    )
    path: Mapped[str] = mapped_column(String(500))


class UserSession(Base):
    __tablename__ = "user_session"

    id: Mapped[int] = mapped_column(primary_key=True)
    token: Mapped[str] = mapped_column(String(64), index=True, unique=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    user: Mapped["User"] = relationship(back_populates="sessions")

    @classmethod
    def create_new_session(cls, user_id: int, days: int = 20) -> "UserSession":
        return cls(
            token=secrets.token_urlsafe(32),
            user_id=user_id,
            expires_at=datetime.now(timezone.utc) + timedelta(days=days),
        )