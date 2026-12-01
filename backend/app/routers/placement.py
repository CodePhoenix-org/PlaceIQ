import csv
import io
import json
from collections import Counter
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, BackgroundTasks
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from datetime import datetime, timezone
from app.auth import get_current_user, require_role
from app.cache import cached_call, invalidate_prefix
from app.db import get_db
from app.models.tables import Student, AuditLog, Intervention
from app.models.placement import (
    Company, CompanyCriteria, CompanyVisit, RecruitmentRoundResult, ImportRun, Profile,
    StudentProject, StudentInternship, StudentDeveloperProfile,
)
from app.schemas.placement import (
    CriteriaInput, ActionInput, ProfileUpdate,
    ProjectVerificationInput, InternshipVerificationInput,
)
from app.routers.student import _project_dict, _internship_dict, _dev_profile_dict
from app.services.ingestion import parse_file, ingest, criteria_dict, company_key
from app.services.diagnosis import student_dict, company_catalog, diagnosis, UNAVAILABLE
from app.services.eligibility import evaluate, lockout
from app.services.verification.project_verifier import auto_verify_project
from app.services.pdf.dossier_generator import build_dossier_pdf
from app.services.reports.dossier_docx import docx_attachment_response
from app.services.readiness.interview_readiness import compute_interview_readiness
from app.services.notifications.email_service import (
    notify_action_plan_assigned,
    notify_project_verified,
    SENT_EMAILS_LOG,
)

router = APIRouter(prefix="/api", tags=["PlaceIQ"])
staff = require_role("ADMIN", "TPC_COORDINATOR", "MENTOR")
admin = require_role("ADMIN")


def audit(db, user, action, entity, entity_id=None):
    db.add(AuditLog(user_id=user["id"], action=action, entity_type=entity, entity_id=str(entity_id) if entity_id else None))


def owned_student(db, student_id, user):
    if user["role"] == "STUDENT" and user.get("student_id") != str(student_id):
        raise HTTPException(403, "You can only access your own diagnosis")
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(404, "Student not found")
    return student


@router.get("/me")
def me(user=Depends(get_current_user)):
    return user


@router.get("/students")
def students(db: Session = Depends(get_db), user=Depends(get_current_user)):
    query = db.query(Student)
    if user["role"] == "STUDENT":
        if not user.get("student_id"):
            return []
        query = query.filter(Student.id == UUID(user["student_id"]))
    return [student_dict(s) for s in query.order_by(Student.name).all()]


@router.get("/students/{student_id}")
def student(student_id: UUID, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return student_dict(owned_student(db, student_id, user))


@router.get("/students/{student_id}/diagnosis")
def student_diagnosis(student_id: UUID, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return diagnosis(db, owned_student(db, student_id, user))


@router.get("/students/{student_id}/dossier/docx")
def student_dossier_docx(student_id: UUID, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Authorized student (own record) or staff downloads BPIT-formatted DOCX dossier."""
    return docx_attachment_response(db, owned_student(db, student_id, user))


@router.get("/students/{student_id}/{section}")
def student_section(student_id: UUID, section: str, db: Session = Depends(get_db), user=Depends(get_current_user)):
    mapping = {"eligibility": "companies", "companies": "companies", "lockout": "eligibility", "funnel": "funnel",
               "readiness": "tracks", "recommendations": "recommendations", "explanations": "explanations"}
    if section not in mapping:
        raise HTTPException(404, "Unknown diagnosis section")
    return diagnosis(db, owned_student(db, student_id, user))[mapping[section]]


@router.get("/companies")
def companies(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return company_catalog(db)


def _evaluate_company_cohort(profiles: list[dict], criteria: dict | None, visits: list[dict]) -> dict:
    """Compute cohort eligibility counts, primary lockout bottleneck, and visit snapshot drift."""
    status_counts: Counter = Counter()
    reason_counts: Counter = Counter()
    for profile in profiles:
        result = evaluate(profile, criteria)
        status_counts[result["status"]] += 1
        for reason in result["reasons"]:
            reason_counts[reason["factor"]] += 1

    total = len(profiles)
    primary = reason_counts.most_common(1)[0] if reason_counts else None
    snapshot_differs = bool(criteria) and any(v["criteria_snapshot"] != criteria for v in visits)
    return {
        "cohort_total": total,
        "eligible_count": status_counts["ELIGIBLE"],
        "blocked_count": status_counts["BLOCKED"],
        "unknown_count": status_counts["UNKNOWN"],
        "eligible_pct": round(status_counts["ELIGIBLE"] / total * 100, 1) if total else None,
        "primary_bottleneck": primary[0] if primary else None,
        "primary_bottleneck_count": primary[1] if primary else 0,
        "reason_distribution": dict(reason_counts.most_common()),
        "visits": visits,
        "snapshot_differs": snapshot_differs,
    }


@router.get("/companies/intelligence")
def companies_intelligence(
    batch: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(staff),
):
    """Read-only per-company cohort eligibility breakdown, lockout bottlenecks, and visit snapshots."""
    all_students = db.query(Student).all()
    available_batches = sorted({s.batch for s in all_students if s.batch is not None})
    available_branches = sorted({s.branch.strip().upper() for s in all_students if s.branch and s.branch.strip()})

    cohort = [s for s in all_students if batch is None or s.batch == batch]
    profiles = [student_dict(s) for s in cohort]

    visits_by_company: dict[str, list[dict]] = {}
    for visit in db.query(CompanyVisit).order_by(CompanyVisit.visit_date.desc()).all():
        visits_by_company.setdefault(str(visit.company_id), []).append({
            "id": str(visit.id),
            "visit_date": str(visit.visit_date),
            "academic_year": visit.academic_year,
            "criteria_snapshot": visit.criteria_snapshot,
        })

    catalog = company_catalog(db)
    for company in catalog:
        for branch in (company.get("criteria") or {}).get("branches") or []:
            cleaned = str(branch).strip().upper()
            if cleaned and cleaned not in available_branches:
                available_branches.append(cleaned)
    available_branches.sort()

    enriched = [
        {**company, **_evaluate_company_cohort(profiles, company["criteria"], visits_by_company.get(company["id"], []))}
        for company in catalog
    ]
    return {
        "cohort_size": len(profiles),
        "available_batches": available_batches,
        "available_branches": available_branches,
        "companies": enriched,
    }


def save_company(data, db, user, company=None):
    if company is None:
        company = Company()
        db.add(company)
    for key in ("company_name", "role_name", "company_track"):
        setattr(company, key, getattr(data, key))
    company.normalized_key = company_key(data.company_name, data.role_name)
    try:
        db.flush()
        criteria = db.query(CompanyCriteria).filter_by(company_id=company.id).first()
        if criteria is None:
            criteria = CompanyCriteria(company_id=company.id)
            db.add(criteria)
        for key, value in data.model_dump(exclude={"company_name", "role_name", "company_track"}).items():
            setattr(criteria, key, value)
        audit(db, user, "save_company", "company", company.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Company and role already exist, or criteria violate constraints")
    return {"id": str(company.id)}


@router.post("/companies", status_code=201)
def create_company(data: CriteriaInput, db: Session = Depends(get_db), user=Depends(admin)):
    return save_company(data, db, user)


@router.put("/companies/{company_id}")
def update_company(company_id: UUID, data: CriteriaInput, db: Session = Depends(get_db), user=Depends(admin)):
    company = db.get(Company, company_id)
    if company is None:
        raise HTTPException(404, "Company not found")
    return save_company(data, db, user, company)


@router.get("/company-visits")
def visits(db: Session = Depends(get_db), user=Depends(staff)):
    return [{"id": str(v.id), "company_id": str(v.company_id), "visit_date": v.visit_date,
             "academic_year": v.academic_year, "criteria_snapshot": v.criteria_snapshot} for v in db.query(CompanyVisit).all()]


@router.post("/uploads/{kind}")
async def upload(kind: str, file: UploadFile = File(...), mode: str = Query("validate", pattern="^(validate|import)$"),
                 sheet: str | None = None, db: Session = Depends(get_db), user=Depends(staff)):
    if kind == "company-criteria" and user["role"] != "ADMIN":
        raise HTTPException(403, "Company criteria imports require ADMIN")
    contents = await file.read(10 * 1024 * 1024 + 1)
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(413, "File exceeds 10 MB limit")
    try:
        rows, warnings = parse_file(contents, file.filename or "", kind, sheet)
    except (ValueError, ImportError) as exc:
        raise HTTPException(422, str(exc))
    except Exception:
        raise HTTPException(422, "Could not read this file. Check that it is a valid CSV or Excel workbook.")
    try:
        report = ingest(db, kind, rows, warnings)
        report["mode"] = mode
        if mode == "validate":
            db.rollback()
        else:
            run = ImportRun(user_id=user["id"], data_type=kind, report=report)
            db.add(run)
            db.flush()
            report = {**report, "import_id": str(run.id)}
            run.report = report
            audit(db, user, "import", kind, run.id)
            db.commit()
        return report
    except (ValueError, ImportError) as exc:
        db.rollback()
        raise HTTPException(422, str(exc))
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Import conflicted with existing data; no rows were saved. Revalidate and retry.")


@router.get("/imports")
def imports(db: Session = Depends(get_db), user=Depends(staff)):
    return [{"id": str(r.id), "data_type": r.data_type, "created_at": r.created_at, "report": r.report}
            for r in db.query(ImportRun).order_by(ImportRun.created_at.desc()).limit(100).all()]


@router.get("/imports/{run_id}")
def import_report(run_id: UUID, download: bool = False, db: Session = Depends(get_db), user=Depends(staff)):
    run = db.get(ImportRun, run_id)
    if run is None:
        raise HTTPException(404, "Import not found")
    if not download:
        return run.report
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["row", "field", "error"])
    for issue in run.report["errors"]:
        for error in issue["errors"]:
            writer.writerow([issue["row"], error["field"], error["message"]])
    return Response(output.getvalue(), media_type="text/csv", headers={"Content-Disposition": 'attachment; filename="import-errors.csv"'})


@router.get("/tpc/dashboard")
def dashboard(batch: int | None = None, db: Session = Depends(get_db), user=Depends(staff)):
    def _compute():
        query = db.query(Student)
        if batch is not None:
            query = query.filter(Student.batch == batch)
        cohort = query.all()
        catalog = company_catalog(db)
        roster, reasons = [], Counter()
        for student in cohort:
            profile = student_dict(student)
            summary = lockout([evaluate(profile, c["criteria"]) for c in catalog])
            reasons.update(summary["reason_distribution"])
            roster.append({**profile, **summary})
        ids = [s.id for s in cohort]
        rounds = db.query(RecruitmentRoundResult).filter(RecruitmentRoundResult.student_id.in_(ids)).all() if ids else []
        stages = {}
        for result in rounds:
            key = (result.round_order, result.round_name)
            stages.setdefault(key, {"appeared": set(), "cleared": set(), "absent": set(), "not_cleared": set()})
            if result.appeared:
                stages[key]["appeared"].add(result.student_id)
            for status, name in (("CLEARED", "cleared"), ("ABSENT", "absent"), ("NOT_CLEARED", "not_cleared")):
                if result.status == status:
                    stages[key][name].add(result.student_id)
        return {"total_students": len(roster), "eligible_students": sum(s["eligible_companies"] > 0 for s in roster),
                "eligibility_locked": sum(s["blocked_companies"] > 0 for s in roster),
                "unknown_students": sum(s["unknown_companies"] > 0 for s in roster),
                "students": roster, "bottlenecks": dict(reasons),
                "funnel": [{"round_name": name, "round_order": order, **{k: len(v) for k, v in counts.items()}} for (order, name), counts in sorted(stages.items())],
                "funnel_note": "Unique students per recorded round across visits; stages may cover different populations. Absence is not failure.",
                "readiness": UNAVAILABLE}

    return cached_call(f"tpc:dashboard:{batch or 'all'}", 30.0, _compute)


@router.get("/actions")
def actions(db: Session = Depends(get_db), user=Depends(get_current_user)):
    query = db.query(Intervention)
    if user["role"] == "STUDENT":
        if not user.get("student_id"):
            return []
        query = query.filter(Intervention.student_id == UUID(user["student_id"]))
    return [{"id": str(a.id), "student_id": str(a.student_id), "type": a.type, "description": a.description,
             "scheduled_date": a.scheduled_date, "status": a.status} for a in query.order_by(Intervention.created_at.desc()).all()]


@router.post("/actions", status_code=201)
def create_actions(data: ActionInput, background_tasks: BackgroundTasks, db: Session = Depends(get_db), user=Depends(staff)):
    try:
        ids = {UUID(value) for value in data.student_ids}
    except ValueError:
        raise HTTPException(422, "Invalid student ID")
    students = db.query(Student).filter(Student.id.in_(ids)).all()
    if len(students) != len(ids):
        raise HTTPException(422, "One or more students do not exist")
    for s in students:
        db.add(Intervention(student_id=s.id, teacher_id=user["id"], type=data.type,
                            description=data.description, scheduled_date=data.scheduled_date, status="planned"))
        # Email notification
        to_email = getattr(s, "email", None)
        if not to_email:
            prof = db.query(Profile).filter_by(student_id=s.id).first()
            to_email = prof.email if prof else None
        if to_email:
            background_tasks.add_task(
                notify_action_plan_assigned,
                to_email=to_email,
                student_name=s.name or "Student",
                action_factor=data.type or "action_plan",
                message=data.description,
                target_date=str(data.scheduled_date) if data.scheduled_date else None,
            )
    audit(db, user, "create_actions", "intervention")
    db.commit()
    return {"created": len(ids)}


@router.get("/admin/profiles")
def profiles(db: Session = Depends(get_db), user=Depends(admin)):
    return [{"id": str(p.id), "email": p.email, "role": p.role, "student_id": str(p.student_id) if p.student_id else None} for p in db.query(Profile).all()]


@router.get("/admin/audit")
def audit_logs(db: Session = Depends(get_db), user=Depends(admin)):
    return [{"id": str(a.id), "action": a.action, "entity": a.entity_type, "created_at": a.created_at}
            for a in db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()]


@router.put("/admin/profiles/{profile_id}")
def update_profile(profile_id: UUID, data: ProfileUpdate, db: Session = Depends(get_db), user=Depends(admin)):
    profile = db.get(Profile, profile_id)
    if profile is None:
        raise HTTPException(404, "Profile not found; provision new accounts using the operator command")
    if str(profile_id) == user["id"] and data.role != "ADMIN":
        raise HTTPException(422, "Ask another administrator to change your own role")
    student_id = None
    if data.role == "STUDENT":
        try:
            student_id = UUID(data.student_id or "")
        except ValueError:
            raise HTTPException(422, "STUDENT requires a valid student ID")
        if db.get(Student, student_id) is None:
            raise HTTPException(422, "Student not found")
    profile.role, profile.student_id = data.role, student_id
    audit(db, user, "update_role", "profile", profile.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Student already linked to another profile")
    return {"id": str(profile.id), "role": profile.role, "student_id": str(student_id) if student_id else None}


# ── TPC Evidence & Verification Endpoints ──────────────────

@router.get("/tpc/students/{student_id}/evidence")
def student_evidence(student_id: UUID, db: Session = Depends(get_db), user=Depends(staff)):
    """TPC/Mentor/Admin inspects student submitted technical evidence."""
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(404, "Student not found")
    projects = db.query(StudentProject).filter_by(student_id=student_id).order_by(StudentProject.created_at.desc()).all()
    internships = db.query(StudentInternship).filter_by(student_id=student_id).order_by(StudentInternship.created_at.desc()).all()
    dev_profile = db.query(StudentDeveloperProfile).filter_by(student_id=student_id).first()
    return {
        "student_id": str(student_id),
        "projects": [_project_dict(p) for p in projects],
        "internships": [_internship_dict(i) for i in internships],
        "developer_profile": _dev_profile_dict(dev_profile) if dev_profile else None,
    }


@router.get("/tpc/students/{student_id}/export-pdf")
def tpc_export_pdf(student_id: UUID, db: Session = Depends(get_db), user=Depends(staff)):
    """TPC/Mentor/Admin downloads a student's Placement Readiness Dossier PDF."""
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(404, "Student not found")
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


@router.get("/tpc/students/{student_id}/export-docx")
def tpc_export_docx(student_id: UUID, db: Session = Depends(get_db), user=Depends(staff)):
    """TPC/Mentor/Admin downloads a student's Placement Readiness Dossier DOCX."""
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(404, "Student not found")
    return docx_attachment_response(db, student)


@router.put("/tpc/students/{student_id}/projects/{project_id}/verification")
def verify_project(
    student_id: UUID,
    project_id: UUID,
    data: ProjectVerificationInput,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user=Depends(staff),
):
    """TPC/Mentor/Admin updates project verification status and optional complexity."""
    project = db.get(StudentProject, project_id)
    if project is None or project.student_id != student_id:
        raise HTTPException(404, "Project not found for this student")

    project.verification_status = data.status
    project.verified = (data.status in ("TPC_VERIFIED", "AUTO_VERIFIED"))
    project.verification_source = f"TPC:{user.get('role', 'COORDINATOR')}"
    project.verified_by = user.get("email") or str(user["id"])
    project.verified_at = datetime.now(timezone.utc)
    project.verification_note = data.note
    if data.complexity_score is not None:
        project.complexity_score = data.complexity_score

    audit(db, user, f"verify_project:{data.status}", "student_project", project.id)
    db.commit()
    db.refresh(project)
    # Email notification to student
    _student = db.get(Student, project.student_id)
    _to_email = getattr(_student, "email", None) if _student else None
    if not _to_email and _student:
        _prof = db.query(Profile).filter_by(student_id=_student.id).first()
        _to_email = _prof.email if _prof else None
    if _to_email and _student:
        background_tasks.add_task(
            notify_project_verified,
            to_email=_to_email,
            student_name=_student.name or "Student",
            project_title=project.title,
            verification_status=data.status,
            note=data.note,
        )
    return _project_dict(project)


@router.post("/tpc/students/{student_id}/projects/{project_id}/auto-check")
def auto_check_project(
    student_id: UUID,
    project_id: UUID,
    apply: bool = Query(False, description="Whether to immediately apply AUTO_VERIFIED status if checks pass"),
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db),
    user=Depends(staff),
):
    """
    Automated Project Checker:
    Probes live deployment URL and inspects GitHub repository metadata.
    """
    project = db.get(StudentProject, project_id)
    if project is None or project.student_id != student_id:
        raise HTTPException(404, "Project not found for this student")

    report = auto_verify_project(project, apply=apply, db=db)
    if report.get("applied"):
        audit(db, user, "auto_verify_project:AUTO_VERIFIED", "student_project", project.id)
        # Email notification on auto-verify
        _student = db.get(Student, student_id)
        _to_email = getattr(_student, "email", None) if _student else None
        if not _to_email and _student:
            _prof = db.query(Profile).filter_by(student_id=_student.id).first()
            _to_email = _prof.email if _prof else None
        if _to_email and _student:
            background_tasks.add_task(
                notify_project_verified,
                to_email=_to_email,
                student_name=_student.name or "Student",
                project_title=project.title,
                verification_status="AUTO_VERIFIED",
                note=report.get("summary"),
            )

    return {
        "report": report,
        "project": _project_dict(project),
    }


@router.put("/tpc/students/{student_id}/internships/{internship_id}/verification")
def verify_internship(
    student_id: UUID,
    internship_id: UUID,
    data: InternshipVerificationInput,
    db: Session = Depends(get_db),
    user=Depends(staff),
):
    """TPC/Mentor/Admin updates internship verification status and review note."""
    internship = db.get(StudentInternship, internship_id)
    if internship is None or internship.student_id != student_id:
        raise HTTPException(404, "Internship not found for this student")

    internship.verification_status = data.status
    internship.verified_by = user.get("email") or str(user["id"])
    internship.verified_at = datetime.now(timezone.utc)
    internship.verification_note = data.note

    audit(db, user, f"verify_internship:{data.status}", "student_internship", internship.id)
    db.commit()
    db.refresh(internship)
    return _internship_dict(internship)




@router.get("/admin/email-log")
def email_log(user=Depends(admin)):
    """Return the last 50 email notification audit entries (simulation or real SMTP)."""
    return SENT_EMAILS_LOG[-50:]



@router.get("/tpc/students/{student_id}/interview-readiness")
def tpc_interview_readiness(student_id: UUID, db: Session = Depends(get_db), user=Depends(staff)):
    """TPC/Mentor view of a student's Technical Interview Readiness Index."""
    from app.models.placement import (
        StudentSkillAssessment, StudentProject, StudentInternship, StudentDeveloperProfile
    )
    from app.routers.student import _dev_profile_dict

    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(404, "Student not found")

    assessment = db.query(StudentSkillAssessment).filter_by(
        student_id=student_id
    ).order_by(StudentSkillAssessment.assessed_at.desc()).first()

    projects = db.query(StudentProject).filter_by(student_id=student_id).all()
    internships = db.query(StudentInternship).filter_by(student_id=student_id).all()
    dev_obj = db.query(StudentDeveloperProfile).filter_by(student_id=student_id).first()

    assessment_dict = {
        "dsa_score":           assessment.dsa_score if assessment else None,
        "system_design_score": assessment.system_design_score if assessment else None,
        "oop_score":           assessment.oop_score if assessment else None,
        "dbms_score":          assessment.dbms_score if assessment else None,
        "os_score":            assessment.os_score if assessment else None,
        "cn_score":            assessment.cn_score if assessment else None,
    } if assessment else None

    return {
        "student_id":   str(student_id),
        "student_name": student.name,
        **compute_interview_readiness(
            skill_assessment=assessment_dict,
            projects=[{"verification_status": p.verification_status,
                       "complexity_score": p.complexity_score,
                       "tech_stack": p.tech_stack or []} for p in projects],
            internships=[{"verification_status": i.verification_status,
                          "duration_months": i.duration_months,
                          "tech_stack": i.tech_stack or []} for i in internships],
            dev_profile=_dev_profile_dict(dev_obj) if dev_obj else None,
        ),
    }


@router.get("/admin/interview-readiness/batch")
def batch_interview_readiness(
    batch: int | None = Query(None, description="Filter by graduation batch year"),
    branch: str | None = Query(None, description="Filter by branch e.g. CSE"),
    min_score: float = Query(0.0, description="Minimum score filter"),
    db: Session = Depends(get_db),
    user=Depends(staff),
):
    """
    Batch interview readiness for all students — cohort view for TPC.
    Returns students sorted by score descending.
    """
    from app.models.placement import (
        StudentSkillAssessment, StudentProject, StudentInternship, StudentDeveloperProfile
    )
    from app.routers.student import _dev_profile_dict

    query = db.query(Student)
    if batch:
        query = query.filter(Student.batch == batch)
    if branch:
        query = query.filter(Student.branch == branch)
    students = query.all()

    results = []
    for s in students:
        assessment = db.query(StudentSkillAssessment).filter_by(
            student_id=s.id
        ).order_by(StudentSkillAssessment.assessed_at.desc()).first()
        projects = db.query(StudentProject).filter_by(student_id=s.id).all()
        internships = db.query(StudentInternship).filter_by(student_id=s.id).all()
        dev_obj = db.query(StudentDeveloperProfile).filter_by(student_id=s.id).first()

        assessment_dict = {
            "dsa_score":           assessment.dsa_score if assessment else None,
            "system_design_score": assessment.system_design_score if assessment else None,
            "oop_score":           assessment.oop_score if assessment else None,
            "dbms_score":          assessment.dbms_score if assessment else None,
            "os_score":            assessment.os_score if assessment else None,
            "cn_score":            assessment.cn_score if assessment else None,
        } if assessment else None

        readiness = compute_interview_readiness(
            skill_assessment=assessment_dict,
            projects=[{"verification_status": p.verification_status,
                       "complexity_score": p.complexity_score,
                       "tech_stack": p.tech_stack or []} for p in projects],
            internships=[{"verification_status": i.verification_status,
                          "duration_months": i.duration_months,
                          "tech_stack": i.tech_stack or []} for i in internships],
            dev_profile=_dev_profile_dict(dev_obj) if dev_obj else None,
        )

        if readiness["score"] >= min_score:
            results.append({
                "student_id":   str(s.id),
                "name":         s.name,
                "branch":       s.branch,
                "batch":        s.batch,
                "cgpa":         s.cgpa,
                "score":        readiness["score"],
                "band":         readiness["band"],
                "coverage_pct": readiness["coverage_pct"],
                "top_gap":      readiness["gaps"][0]["label"] if readiness["gaps"] else None,
            })

    results.sort(key=lambda x: x["score"], reverse=True)
    return {
        "total": len(results),
        "filters": {"batch": batch, "branch": branch, "min_score": min_score},
        "students": results,
    }

@router.get("/model-info")
def get_model_info():
    """Return model provenance, validation metrics, and dataset diagnostics for TPC/Admin."""
    from app.ml.predict import load_oa_artifacts
    _, _, metadata = load_oa_artifacts()
    if not metadata:
        return {
            "status": "UNAVAILABLE",
            "message": "No trained OA model artifacts found.",
        }
    return metadata


@router.get("/health/notifications")
def notifications_health():
    """Returns whether SMTP email notifications are enabled."""
    from app.config import settings
    return {
        "smtp_enabled": settings.SMTP_ENABLED,
        "smtp_host": settings.SMTP_HOST if settings.SMTP_ENABLED else None,
        "simulation_mode": not settings.SMTP_ENABLED,
    }

