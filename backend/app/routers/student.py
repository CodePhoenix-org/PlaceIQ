"""Student portal — all operations derive ownership from the authenticated JWT.

STUDENT can only: read own record, edit own developer profile, own projects, own internships.
STUDENT cannot: change CGPA, board marks, backlog count, OA outcomes, company rules, view other students.
Enforcement is in the backend via linked_student() and owned_item(). Frontend hiding is NOT relied on.
"""
import asyncio
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.auth import require_role
from app.cache import cached_call
from app.db import get_db
from app.models.tables import Student
from app.models.placement import (
    StudentDeveloperProfile, StudentProject, StudentInternship, StudentSkillAssessment,
)
from app.schemas.student import (
    DeveloperProfileUpdate, ProjectCreate, ProjectUpdate,
    InternshipCreate, InternshipUpdate,
)
from app.services.diagnosis import diagnosis, student_dict, company_catalog
from app.services.readiness.interview_readiness import compute_interview_readiness
from app.services.eligibility import evaluate, lockout
from app.services.platforms import leetcode, codeforces, codechef, github
from app.services.platforms.url_parser import extract_platform_handle
from app.services.student_intelligence import (
    build_oa_intelligence, _dev_profile_dict, _project_dict, _internship_dict,
)
from app.services.readiness import service_track, product_track, technical
from app.ml.predict import predict_oa_readiness
from app.services.explainability.shap_service import explain_oa_prediction
from app.services.counterfactual.counterfactual_engine import generate_counterfactuals
from app.services.verification.project_verifier import auto_verify_project
from app.services.pdf.dossier_generator import build_dossier_pdf
from app.services.reports.dossier_docx import docx_attachment_response

router = APIRouter(prefix="/api/student", tags=["Student portal"])


# ── Dependencies ──────────────────────────────────────────

def linked_student(db: Session = Depends(get_db), user=Depends(require_role("STUDENT"))):
    """Resolve the authenticated student. Raises 403 if no linked profile."""
    if not user.get("student_id"):
        raise HTTPException(403, "Your account needs a linked student profile. Contact your TPC.")
    student = db.get(Student, UUID(user["student_id"]))
    if student is None:
        raise HTTPException(404, "Linked student profile not found")
    return student


def _student_id(student: Student) -> UUID:
    return student.id


# ── Basic info ────────────────────────────────────────────

@router.get("/me")
def me(student=Depends(linked_student)):
    return student_dict(student)


@router.get("/export-pdf")
def export_pdf(student=Depends(linked_student), db: Session = Depends(get_db)):
    """Generate and download personal Placement Readiness Dossier PDF."""
    pdf_bytes = build_dossier_pdf(db, student)
    safe_name = "".join(c for c in (student.name or "student") if c.isalnum() or c in (" ", "_")).strip().replace(" ", "_")
    filename = f"PlaceIQ_Dossier_{safe_name}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.get("/export-docx")
def export_docx(student=Depends(linked_student), db: Session = Depends(get_db)):
    """Generate and download personal Placement Readiness Dossier DOCX."""
    return docx_attachment_response(db, student)


@router.get("/dashboard")
def dashboard_endpoint(student=Depends(linked_student), db: Session = Depends(get_db)):
    """Use the same intelligence response as staff diagnosis."""
    return cached_call(f"student:diag:{student.id}", 30.0, lambda: diagnosis(db, student))


@router.get("/oa-readiness")
def oa_readiness(
    company_id: UUID | None = Query(None, description="Optional target company ID for company-specific criteria"),
    target_track: str = Query("PRODUCT", description="Target track context (PRODUCT or SERVICE)"),
    student=Depends(linked_student),
    db: Session = Depends(get_db),
):
    """Return OA-stage model inference and explanations using the shared service."""
    return build_oa_intelligence(db, student, target_track, company_id)


@router.get("/interview-readiness")
def interview_readiness(student=Depends(linked_student), db: Session = Depends(get_db)):
    """
    Gate 3 — Technical Interview Readiness Index.

    Computes a transparent weighted index (not a black-box probability) using
    three layers that the OA readiness model ignores:
      - Layer 1 (40%): Skill Depth — DSA, System Design, OOP, DBMS, OS, CN
      - Layer 2 (35%): Evidence Depth — project complexity, tech breadth, internship
      - Layer 3 (25%): Engineering Activity — GitHub activity, competitive coding

    Returns factor contributions (SHAP-style), gaps, and actionable recommendations.
    """
    assessment = db.query(StudentSkillAssessment).filter_by(
        student_id=student.id
    ).order_by(StudentSkillAssessment.assessed_at.desc()).first()

    projects = db.query(StudentProject).filter_by(student_id=student.id).all()
    internships = db.query(StudentInternship).filter_by(student_id=student.id).all()
    dev_profile_obj = db.query(StudentDeveloperProfile).filter_by(student_id=student.id).first()

    assessment_dict = {
        "dsa_score":           assessment.dsa_score if assessment else None,
        "system_design_score": assessment.system_design_score if assessment else None,
        "oop_score":           assessment.oop_score if assessment else None,
        "dbms_score":          assessment.dbms_score if assessment else None,
        "os_score":            assessment.os_score if assessment else None,
        "cn_score":            assessment.cn_score if assessment else None,
    } if assessment else None

    projects_list = [
        {
            "verification_status": p.verification_status,
            "complexity_score":    p.complexity_score,
            "tech_stack":          p.tech_stack or [],
        }
        for p in projects
    ]

    internships_list = [
        {
            "verification_status": i.verification_status,
            "duration_months":     i.duration_months,
            "tech_stack":          i.tech_stack or [],
        }
        for i in internships
    ]

    dev_dict = _dev_profile_dict(dev_profile_obj) if dev_profile_obj else None

    return cached_call(
        f"student:interview:{student.id}",
        30.0,
        lambda: compute_interview_readiness(
            skill_assessment=assessment_dict,
            projects=projects_list,
            internships=internships_list,
            dev_profile=dev_dict,
        ),
    )


@router.get("/eligibility")
@router.get("/companies")
def eligibility(student=Depends(linked_student), db: Session = Depends(get_db)):
    return cached_call(f"student:diag:{student.id}", 30.0, lambda: diagnosis(db, student))


@router.get("/actions")
def actions(student=Depends(linked_student), db: Session = Depends(get_db)):
    return diagnosis(db, student, include_model=False)["recommendations"]


# ── Developer Profile ─────────────────────────────────────

@router.get("/developer-profile")
def get_developer_profile(student=Depends(linked_student), db: Session = Depends(get_db)):
    profile = db.query(StudentDeveloperProfile).filter_by(student_id=student.id).first()
    if profile is None:
        return {"student_id": str(student.id), "exists": False}
    return {**_dev_profile_dict(profile), "exists": True}


PLATFORM_STATS_MAP = {
    "leetcode_username": ("leetcode", ["leetcode_total_solved", "leetcode_easy", "leetcode_medium", "leetcode_hard", "leetcode_contest_rating", "leetcode_contests"]),
    "codeforces_handle": ("codeforces", ["codeforces_rating", "codeforces_max_rating", "codeforces_rank", "codeforces_max_rank", "codeforces_contests", "codeforces_solved_count"]),
    "codechef_username": ("codechef", ["codechef_rating", "codechef_highest_rating", "codechef_stars", "codechef_contests"]),
    "github_username": ("github", ["github_public_repos", "github_followers", "github_contributions_signal"]),
}


@router.put("/developer-profile")
def update_developer_profile(
    data: DeveloperProfileUpdate,
    student=Depends(linked_student),
    db: Session = Depends(get_db),
):
    """Save/update platform handles. Only handles — stats come from sync."""
    profile = db.query(StudentDeveloperProfile).filter_by(student_id=student.id).first()
    if profile is None:
        profile = StudentDeveloperProfile(student_id=student.id)
        db.add(profile)

    current_sync_status = dict(profile.sync_status or {})

    # Only update handle fields (student cannot set stats directly)
    # Extracts clean username even if student inputs a full URL or handle
    for field, (platform_key, stats_fields) in PLATFORM_STATS_MAP.items():
        value = getattr(data, field)
        if value and value.strip():
            clean = extract_platform_handle(platform_key, value)
            setattr(profile, field, clean)
        else:
            setattr(profile, field, None)
            # Clear stale cached stats for this platform when handle is cleared
            for stat in stats_fields:
                setattr(profile, stat, None)
            current_sync_status.pop(platform_key, None)

    profile.sync_status = current_sync_status

    if data.portfolio_url is not None:
        p_url = data.portfolio_url.strip() if data.portfolio_url else None
        # Never store github profile URLs as the portfolio link
        if p_url and "github.com/" in p_url.lower():
            profile.portfolio_url = None
        else:
            profile.portfolio_url = p_url

    db.commit()
    db.refresh(profile)
    return {**_dev_profile_dict(profile), "exists": True}


# ── Platform Sync ─────────────────────────────────────────

SYNC_COOLDOWN_SECONDS = 300  # 5 minutes


@router.post("/platforms/sync")
async def sync_platforms(
    force: bool = False,
    student=Depends(linked_student),
    db: Session = Depends(get_db),
):
    """Trigger refresh of platform data with 5-minute cooldown protection."""
    profile = db.query(StudentDeveloperProfile).filter_by(student_id=student.id).first()
    if profile is None:
        raise HTTPException(400, "Save your platform handles first before syncing")

    # Enforce 5-minute cooldown unless force=True
    if not force and profile.last_synced_at:
        last_sync = profile.last_synced_at
        if last_sync.tzinfo is None:
            last_sync = last_sync.replace(tzinfo=timezone.utc)
        elapsed = (datetime.now(timezone.utc) - last_sync).total_seconds()
        if elapsed < SYNC_COOLDOWN_SECONDS:
            remaining = int(SYNC_COOLDOWN_SECONDS - elapsed)
            raise HTTPException(
                status_code=429,
                detail=f"Sync cooldown active. Next sync available in {remaining}s (cooldown is 5 minutes).",
                headers={"Retry-After": str(remaining)},
            )

    results = {}

    # Run all fetches concurrently with force_refresh=True for real-time sync
    tasks = {}
    if profile.leetcode_username:
        tasks["leetcode"] = leetcode.fetch_profile(profile.leetcode_username, force_refresh=True)
    if profile.codeforces_handle:
        tasks["codeforces"] = codeforces.fetch_profile(profile.codeforces_handle, force_refresh=True)
    if profile.codechef_username:
        tasks["codechef"] = codechef.fetch_profile(profile.codechef_username, force_refresh=True)
    if profile.github_username:
        tasks["github"] = github.fetch_profile(profile.github_username, force_refresh=True)

    if not tasks:
        return {"message": "No platform handles configured", "results": {}}

    results = {}
    raw_snapshots = {}

    fetched = await asyncio.gather(*tasks.values(), return_exceptions=True)

    for platform, data in zip(tasks.keys(), fetched):
        if isinstance(data, Exception):
            results[platform] = {"status": "ERROR", "message": str(data)}
            continue
        if data is None:
            results[platform] = {"status": "UNAVAILABLE", "message": "Platform API unreachable or rate-limited"}
            continue

        if data.get("status") == "NOT_FOUND":
            results[platform] = {
                "status": "NOT_FOUND",
                "message": data.get("message", "User/handle not found on platform"),
            }
            continue

        # Extract summary details and raw snapshot
        summary = data.get("summary") or {}
        raw_snapshots[platform] = data.get("raw_data") or {}

        # Apply model attributes
        for key, value in data.items():
            if key not in ("summary", "raw_data") and hasattr(profile, key):
                setattr(profile, key, value)

        default_sources = {
            "leetcode": "PUBLIC_GRAPHQL",
            "codeforces": "OFFICIAL_API",
            "codechef": "COMMUNITY_API",
            "github": "OFFICIAL_API",
        }
        source = summary.get("source") or data.get("sync_source") or default_sources.get(platform, "PUBLIC_API")
        ownership = summary.get("ownership_status") or data.get("ownership_status") or "SELF_DECLARED"
        results[platform] = {
            "status": "SUCCESS",
            "source": source,
            "ownership_status": ownership,
            **summary,
        }

    profile.sync_status = results
    profile.raw_snapshot = raw_snapshots
    profile.last_synced_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(profile)

    return {"results": results, "profile": _dev_profile_dict(profile)}


# ── Projects CRUD ─────────────────────────────────────────

@router.get("/projects")
def list_projects(student=Depends(linked_student), db: Session = Depends(get_db)):
    projects = db.query(StudentProject).filter_by(student_id=student.id).order_by(StudentProject.created_at.desc()).all()
    return [_project_dict(p) for p in projects]


@router.post("/projects", status_code=201)
def create_project(data: ProjectCreate, student=Depends(linked_student), db: Session = Depends(get_db)):
    # Limit to 20 projects per student
    count = db.query(StudentProject).filter_by(student_id=student.id).count()
    if count >= 20:
        raise HTTPException(400, "Maximum 20 projects allowed")

    project = StudentProject(
        student_id=student.id,
        title=data.title,
        description=data.description,
        github_url=data.github_url,
        live_url=data.live_url,
        tech_stack=data.tech_stack,
        project_type=data.project_type,
        verified=False,
        verification_source=None,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return _project_dict(project)


@router.put("/projects/{project_id}")
def update_project(project_id: UUID, data: ProjectUpdate, student=Depends(linked_student), db: Session = Depends(get_db)):
    project = _owned_project(db, project_id, student)
    for field in ("title", "description", "github_url", "live_url", "tech_stack", "project_type"):
        setattr(project, field, getattr(data, field))
    # Student cannot change verification status
    db.commit()
    db.refresh(project)
    return _project_dict(project)


@router.delete("/projects/{project_id}")
def delete_project(project_id: UUID, student=Depends(linked_student), db: Session = Depends(get_db)):
    project = _owned_project(db, project_id, student)
    db.delete(project)
    db.commit()
    return {"deleted": str(project_id)}


@router.post("/projects/{project_id}/auto-check")
def self_check_project(
    project_id: UUID,
    student=Depends(linked_student),
    db: Session = Depends(get_db),
):
    """Student can self-inspect their live deployment and GitHub link."""
    project = _owned_project(db, project_id, student)
    report = auto_verify_project(project, apply=False, db=db)
    return {
        "report": report,
        "project": _project_dict(project),
    }


def _owned_project(db, project_id, student):
    project = db.get(StudentProject, project_id)
    if project is None or project.student_id != student.id:
        raise HTTPException(404, "Project not found")
    return project


# ── Internships CRUD ──────────────────────────────────────

@router.get("/internships")
def list_internships(student=Depends(linked_student), db: Session = Depends(get_db)):
    internships = db.query(StudentInternship).filter_by(student_id=student.id).order_by(StudentInternship.created_at.desc()).all()
    return [_internship_dict(i) for i in internships]


@router.post("/internships", status_code=201)
def create_internship(data: InternshipCreate, student=Depends(linked_student), db: Session = Depends(get_db)):
    count = db.query(StudentInternship).filter_by(student_id=student.id).count()
    if count >= 10:
        raise HTTPException(400, "Maximum 10 internships allowed")

    internship = StudentInternship(
        student_id=student.id,
        company_name=data.company_name,
        role=data.role,
        start_date=data.start_date,
        end_date=data.end_date,
        duration_months=data.duration_months,
        description=data.description,
        tech_stack=data.tech_stack,
        verification_status="UNVERIFIED",
    )
    db.add(internship)
    db.commit()
    db.refresh(internship)
    return _internship_dict(internship)


@router.put("/internships/{internship_id}")
def update_internship(internship_id: UUID, data: InternshipUpdate, student=Depends(linked_student), db: Session = Depends(get_db)):
    internship = _owned_internship(db, internship_id, student)
    for field in ("company_name", "role", "start_date", "end_date", "duration_months", "description", "tech_stack"):
        setattr(internship, field, getattr(data, field))
    # Student cannot change verification status
    db.commit()
    db.refresh(internship)
    return _internship_dict(internship)


@router.delete("/internships/{internship_id}")
def delete_internship(internship_id: UUID, student=Depends(linked_student), db: Session = Depends(get_db)):
    internship = _owned_internship(db, internship_id, student)
    db.delete(internship)
    db.commit()
    return {"deleted": str(internship_id)}


def _owned_internship(db, internship_id, student):
    internship = db.get(StudentInternship, internship_id)
    if internship is None or internship.student_id != student.id:
        raise HTTPException(404, "Internship not found")
    return internship
