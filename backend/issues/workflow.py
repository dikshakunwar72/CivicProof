"""The rules of the issue lifecycle, in one place.

    submitted → under_review → assigned → in_progress → awaiting_verification → verified
        └──────────┴──→ rejected                 ↑                     └──→ disputed ─┘ (back to in_progress)

Authorities move the work forward. Only citizens can verify or dispute a fix
(that comes in the verification step), so authorities can never mark their
own work as "verified".
"""
from accounts.models import User

from .models import Issue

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
