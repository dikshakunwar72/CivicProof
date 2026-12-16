"""Numbers for the public analytics page.

Everything is computed from the same records the case pages show (issues,
timeline events, evidence and citizen answers), so anyone can check them.
The data set is small (a city's worth of reports), so plain Python is clear
and fast enough; with millions of rows we would push more of this into SQL.
"""
from collections import Counter
from datetime import timedelta
from statistics import median

from django.utils import timezone

from accounts.models import User

from .models import Issue, IssueUpdate, ResolutionEvidence
from .workflow import confirmation_reached

S = Issue.Status
OPEN = {S.SUBMITTED, S.UNDER_REVIEW, S.ASSIGNED, S.IN_PROGRESS, S.AWAITING_VERIFICATION, S.DISPUTED}
WEEKS = 6
TOP_PLACES = 15  # bars all share one colour, so many places stay readable


def place_of(area: str) -> str:
    """'Ward 10, Chaubiskothi, Bharatpur' -> 'Bharatpur' (the last part is the most general)."""
    parts = [p.strip() for p in area.split(',') if p.strip()]
    return parts[-1] if parts else 'Unknown'


def _round(value, digits=1):
    return None if value is None else round(value, digits)


def build_analytics():
    issues = list(Issue.objects.only('id', 'status', 'category', 'area', 'created_at', 'reporter_id'))
    now = timezone.now()

    # --- counts --------------------------------------------------------------------
    status_counts = Counter(i.status for i in issues)
    category_counts = Counter(i.category for i in issues)
    # Largest first; ties in alphabetical order so the chart doesn't reshuffle between visits
    place_counts = sorted(Counter(place_of(i.area) for i in issues).items(), key=lambda kv: (-kv[1], kv[0]))
    places = place_counts[:TOP_PLACES]
    if len(place_counts) > TOP_PLACES:  # fold the long tail into "Other" instead of a 9th bar
        places.append(('Other', sum(n for _, n in place_counts[TOP_PLACES:])))

    # --- speed -----------------------------------------------------------------------
    created = {i.id: i.created_at for i in issues}
    staff_roles = [User.Role.AUTHORITY, User.Role.ADMIN]
    first_response = {}  # issue id -> first time an official did anything
    for issue_id, at in (IssueUpdate.objects.filter(updated_by__role__in=staff_roles)
                         .order_by('created_at').values_list('issue_id', 'created_at')):
        first_response.setdefault(issue_id, at)
    verified_at = {}
    for issue_id, at in (IssueUpdate.objects.filter(new_status=S.VERIFIED)
                         .order_by('created_at').values_list('issue_id', 'created_at')):
        verified_at.setdefault(issue_id, at)

    response_hours = [(at - created[i]).total_seconds() / 3600 for i, at in first_response.items() if i in created]
    days_to_verified = [(at - created[i]).total_seconds() / 86400 for i, at in verified_at.items() if i in created]

    # --- official claims vs citizen verdicts -------------------------------------------
    # Each round of evidence is one "it's fixed" claim. Citizens accept it, dispute it, or haven't decided yet.
    claims = Counter()
    for evidence in ResolutionEvidence.objects.select_related('issue').prefetch_related('verifications'):
        if any(v.verdict == 'disputed' for v in evidence.verifications.all()):
            claims['disputed'] += 1
        elif confirmation_reached(evidence.issue, evidence):
            claims['accepted'] += 1
        else:
            claims['pending'] += 1
    decided = claims['accepted'] + claims['disputed']

    # --- weekly trend: reported vs verified, last WEEKS weeks ---------------------------
    start = timezone.localtime(now).date() - timedelta(days=7 * WEEKS - 1)
    weeks = [{'week_start': (start + timedelta(days=7 * w)).isoformat(), 'reported': 0, 'verified': 0}
             for w in range(WEEKS)]

    def bucket(at):
        index = (timezone.localtime(at).date() - start).days // 7
        return weeks[index] if 0 <= index < WEEKS else None

    for i in issues:
        if (week := bucket(i.created_at)):
            week['reported'] += 1
    for at in verified_at.values():
        if (week := bucket(at)):
            week['verified'] += 1

    return {
        'generated_at': now.isoformat(),
        'totals': {
            'reported': len(issues),
            'open': sum(status_counts[s] for s in OPEN),
            'verified': status_counts[S.VERIFIED],
            'awaiting_verification': status_counts[S.AWAITING_VERIFICATION],
            'disputed': status_counts[S.DISPUTED],
            'rejected': status_counts[S.REJECTED],
        },
        'speed': {
            'median_hours_to_first_response': _round(median(response_hours)) if response_hours else None,
            'median_days_to_verified': _round(median(days_to_verified)) if days_to_verified else None,
        },
        'claims': {
            'total': sum(claims.values()),
            'accepted': claims['accepted'],
            'disputed': claims['disputed'],
            'pending': claims['pending'],
            # Of the "it's fixed" claims citizens have decided on, how many did they accept?
            'acceptance_rate': _round(100 * claims['accepted'] / decided, 0) if decided else None,
        },
        # Lists keep a meaningful order: lifecycle order for statuses, largest first for the rest
        'by_status': [{'key': s.value, 'label': s.label, 'count': status_counts[s]} for s in S],
        'by_category': sorted(
            ({'key': c.value, 'label': c.label, 'count': category_counts[c]} for c in Issue.Category
             if category_counts[c]),
            key=lambda row: -row['count']),
        'by_place': [{'label': name, 'count': n} for name, n in places],
        'weekly': weeks,
    }
