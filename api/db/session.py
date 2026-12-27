from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base, Session
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from typing import Annotated
from fastapi import Depends


engine = create_engine("sqlite:///./database.db", connect_args={"check_same_thread": False})

SessionLocal = sessionmaker(engine)

Base = declarative_base()

def get_db():
    with SessionLocal() as db:
        yield db

        
DBSession = Annotated[Session, Depends(get_db)]
