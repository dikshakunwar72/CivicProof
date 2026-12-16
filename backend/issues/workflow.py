"""The rules of the issue lifecycle, in one place.

    submitted → under_review → assigned → in_progress → awaiting_verification → verified
        └──────────┴──→ rejected                 ↑                     └──→ disputed ─┘ (back to in_progress)

Authorities move the work forward. Only citizens can verify or dispute a fix,
so authorities can never mark their own work as "verified".

Verification rule (one round = one piece of completion evidence):
  * the person who reported the issue confirms it   -> verified
  * or CONFIRMATIONS_NEEDED other citizens confirm   -> verified
  * any citizen disputes it (with a reason)          -> disputed, back to the authority
"""
from accounts.models import User

from .models import Issue, Verification

S = Issue.Status

# What authority staff may change a status TO, from each status
AUTHORITY_TRANSITIONS = {
    S.SUBMITTED: [S.UNDER_REVIEW, S.REJECTED],
    S.UNDER_REVIEW: [S.ASSIGNED, S.REJECTED],
    S.ASSIGNED: [S.IN_PROGRESS],
    S.IN_PROGRESS: [],            # → awaiting_verification only by submitting completion evidence
    S.AWAITING_VERIFICATION: [],  # waiting for citizens
    S.DISPUTED: [S.IN_PROGRESS],  # the authority must follow up on a dispute
    S.VERIFIED: [],
    S.REJECTED: [],
}

# Statuses where the case is still open, so (re)assigning makes sense
ASSIGNABLE = {S.SUBMITTED, S.UNDER_REVIEW, S.ASSIGNED, S.IN_PROGRESS, S.DISPUTED}

# A reason must be given for these moves, so the public timeline explains them
NOTE_REQUIRED = {S.REJECTED}


def is_staff_user(user) -> bool:
    return bool(user and user.is_authenticated and user.role in (User.Role.AUTHORITY, User.Role.ADMIN))


def allowed_status_changes(issue: Issue, user) -> list[str]:
    """The statuses this user may move this issue to right now (used by the API and shown in the UI)."""
    if not is_staff_user(user):
        return []
    targets = list(AUTHORITY_TRANSITIONS.get(issue.status, []))
    # "Assigned" is reached through the assign action, which also records WHO is responsible
    if S.ASSIGNED in targets:
        targets.remove(S.ASSIGNED)
    return targets


# How many citizens (other than the reporter) must confirm a fix
CONFIRMATIONS_NEEDED = 2


def can_submit_evidence(issue: Issue, user) -> bool:
    """Completion evidence can only be posted while the work is in progress."""
    return is_staff_user(user) and issue.status == S.IN_PROGRESS


def latest_evidence(issue: Issue):
    """The current round of evidence (uses prefetched rows when available)."""
    rounds = list(issue.evidence.all())
    return rounds[-1] if rounds else None


def verification_block_reason(issue: Issue, user) -> str | None:
    """Why this user can't verify/dispute right now, or None if they can."""
    if issue.status != S.AWAITING_VERIFICATION:
        return 'This case is not waiting for verification.'
    if not (user and user.is_authenticated):
        return 'Log in as a citizen to confirm or dispute this fix.'
    if user.role != User.Role.CITIZEN:
        return 'Officials cannot verify fixes. Only citizens can.'
    evidence = latest_evidence(issue)
    if evidence is None:
        return 'No completion evidence has been posted yet.'
    if any(v.citizen_id == user.id for v in evidence.verifications.all()):
        return 'You have already responded to this evidence.'
    return None


def confirmation_reached(issue: Issue, evidence) -> bool:
    """Has this round of evidence been confirmed strongly enough to close the case?"""
    confirms = [v for v in evidence.verifications.all() if v.verdict == Verification.Verdict.CONFIRMED]
    if any(v.citizen_id == issue.reporter_id for v in confirms):
        return True
    return len(confirms) >= CONFIRMATIONS_NEEDED
