"""Seed the local API with demo data.

Run from the project root while the API server is running:

    python seed.py
"""

from urllib.parse import urljoin

import requests
from sqlalchemy import inspect

from api.db.session import engine
from api.models import Base

BASE_URL = "http://127.0.0.1:8000/"
ALREADY_EXISTS = (400, 409)
INSTRUCTOR = "instructor1"

# One session for the whole script. It stores the login cookie.
session = requests.Session()

# username: (password, full name, role)
USERS = {
    "admin": ("admin", "Admin Dude", "admin"),
    "instructor1": ("pass", "Alex Instructor", "instructor"),
    "student1": ("pass", "Sam Student", "student"),
    "student2": ("pass", "Jamie Student", "student"),
}

COURSES = [
    {
        "key": "python101",
        "code": "PY101",
        "title": "Introduction to Python",
        "status": "live",
        "students": ["student1", "student2"],
        "activities": [
            {"type": "programming", "title": "Python Basics", "description": "Practice basic Python."},
            {"type": "quiz", "title": "Python Quiz", "description": "A short Python quiz."},
            {"type": "exam", "title": "Python Practical Exam", "description": "Programming practice exam."},
        ],
    },
    {
        "key": "dbms101",
        "code": "DB101",
        "title": "Database Management Systems",
        "status": "upcoming",
        "students": ["student1"],
        "activities": [
            {"type": "programming", "title": "SQL Practice", "description": "Practice SQL queries."},
        ],
    },
]


def request(method, path, data=None, allowed_errors=()):
    """Send a request, print the result, and stop on an unexpected error."""
    url = urljoin(BASE_URL, path.lstrip("/"))
    response = session.request(method, url, json=data, timeout=10)
    print(f"{method:<5} {path:<28} {response.status_code}  {response.text}")

    if not response.ok and response.status_code not in allowed_errors:
        raise SystemExit(f"Stopped: {method} {path} returned {response.status_code}")
    return response


def create_db():
    Base.metadata.create_all(engine)
    print("Database ready:", ", ".join(inspect(engine).get_table_names()))


def create_users():
    print("\n--- Creating users ---")

    for username, (password, full_name, role) in USERS.items():
        user = {
            "username": username,
            "password": password,
            "full_name": full_name,
            "email": f"{username}@example.com",
            "role": role,
        }
        request("POST", "/create_user", user, allowed_errors=ALREADY_EXISTS)


def login(username):
    """Switch the global session to this user."""
    print(f"\n--- Logging in as {username} ---")
    session.cookies.clear()  # forget the previous user
    request("POST", "/login", {"username": username, "password": USERS[username][0]})

    if not session.cookies:
        raise SystemExit("Stopped: login did not set a session cookie")

    # requests will not send a "Secure" cookie over plain http, which gives
    # "Not authenticated" on the next call. This script is for local use only.
    for cookie in session.cookies:
        cookie.secure = False


def create_courses():
    """Create all courses and return the codes of the new ones."""
    new_codes = []
    for course in COURSES:
        data = {field: course[field] for field in ("code", "title", "status")}
        response = request("POST", "/courses", data, allowed_errors=ALREADY_EXISTS)
        if response.ok:
            new_codes.append(course["code"])
    return new_codes


def list_courses():
    return request("GET", "/courses/mine").json()


def create_activities(course_ids, new_codes):
    # Only new courses get activities, so running again adds no duplicates.
    for course in COURSES:
        if course["code"] in new_codes:
            path = f"/courses/{course_ids[course['code']]}/activities"
            for activity in course["activities"]:
                request("POST", path, activity)


def list_activities():
    request("GET", "/activities/mine")


def enroll(username, course_ids):
    for course in COURSES:
        if username in course["students"]:
            path = f"/courses/{course_ids[course['code']]}/enroll"
            request("POST", path, allowed_errors=ALREADY_EXISTS)


def main():
    create_db()
    create_users()

    login(INSTRUCTOR)
    new_codes = create_courses()
    course_ids = {course["code"]: course["id"] for course in list_courses()}
    create_activities(course_ids, new_codes)
    list_activities()

    for username, (_, _, role) in USERS.items():
        if role == "student":
            login(username)
            enroll(username, course_ids)
            list_courses()
            list_activities()


if __name__ == "__main__":
    main()