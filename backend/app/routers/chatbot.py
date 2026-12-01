"""
chatbot.py — Placement Copilot API router

POST /api/chat  — Ask a placement question (authenticated)
"""
from __future__ import annotations

import logging
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from uuid import UUID

from app.auth import get_current_user
from app.db import get_db
from app.models.tables import Student
from app.services.chatbot.gemini_service import (
    build_student_context,
    build_cohort_context,
    build_role_visuals,
    answer_placement_question,
)

router = APIRouter(prefix="/api", tags=["CareerCompass"])
logger = logging.getLogger(__name__)


class ChatRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=2000, description="The user's question")
    context_type: Literal["student", "cohort"] = Field(
        "student",
        description="'student' for personal data, 'cohort' for TPC/Admin aggregate view",
    )


class ChatResponse(BaseModel):
    answer: str
    context_type: str
    role: str
    metrics: list[dict] = []
    charts: list[dict] = []


@router.post("/chat", response_model=ChatResponse)
def chat(
    body: ChatRequest,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    """
    Ask the Placement Copilot a question.

    - **STUDENT**: always gets their own profile context regardless of context_type.
    - **TPC_COORDINATOR / ADMIN**: can request 'cohort' (default) or a specific 'student' (not yet).
    """
    role = user.get("role", "STUDENT")

    try:
        # Build context based on role
        if role == "STUDENT":
            student_id = user.get("student_id")
            if not student_id:
                raise HTTPException(403, "No linked student profile found.")
            student = db.get(Student, UUID(student_id))
            if not student:
                raise HTTPException(404, "Student profile not found.")
            context = build_student_context(db, student)
            ctx_label = "student"
        else:
            # TPC_COORDINATOR / ADMIN → cohort-level by default
            context = build_cohort_context(db)
            ctx_label = "cohort"

        answer = answer_placement_question(body.question, context, role)
        metrics, charts = build_role_visuals(db, role)

        return ChatResponse(
            answer=answer,
            context_type=ctx_label,
            role=role,
            metrics=metrics,
            charts=charts,
        )

    except RuntimeError as e:
        logger.error("Chatbot error: %s", e)
        raise HTTPException(503, f"Placement Copilot unavailable: {str(e)}")
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Unexpected chatbot error: %s", e)
        raise HTTPException(500, "Internal error in Placement Copilot")
