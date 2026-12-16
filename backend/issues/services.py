"""The two "proof" actions, shared by the API views and the demo seed command.

Keeping them here means there is exactly one place that decides what happens
when evidence is posted or a citizen answers it. Callers must check permissions
first (see workflow.py); these functions only record the result.
"""
from django.db import transaction

from .models import Issue, IssueUpdate, ResolutionEvidence, Verification
from .workflow import CONFIRMATIONS_NEEDED, confirmation_reached


def submit_evidence(issue, user, note, image_url='', credit='', credit_url=''):
    """Store the authority's "after" photo and move the case to awaiting citizen verification."""
    with transaction.atomic():
        evidence = ResolutionEvidence.objects.create(
            issue=issue, note=note, image_url=image_url, credit=credit, credit_url=credit_url, submitted_by=user,
        )
        event = issue.change_status(Issue.Status.AWAITING_VERIFICATION, user, f'Completion evidence submitted: {note}')
    return evidence, event


def record_verification(issue, user, verdict, comment='', image_url='', credit='', credit_url=''):
    """Store a citizen's verdict on the latest evidence and update the case.

    disputed                          -> case goes to "disputed" (back to the authority)
    confirmed, and enough confirmations -> case is "verified"
    confirmed, not enough yet          -> status unchanged; the timeline shows the progress
    """
    evidence = issue.evidence.order_by('created_at').last()
    name = user.username
    with transaction.atomic():
        verification = Verification.objects.create(
            evidence=evidence, citizen=user, verdict=verdict, comment=comment,
            image_url=image_url, credit=credit, credit_url=credit_url,
        )
        if verdict == Verification.Verdict.DISPUTED:
            event = issue.change_status(Issue.Status.DISPUTED, user, f'Disputed by {name}: {comment}')
        elif confirmation_reached(issue, evidence):
            who = 'the reporter' if user.id == issue.reporter_id else 'citizens'
            note = f'Fix confirmed by {who}.' + (f' {comment}' if comment else '')
            event = issue.change_status(Issue.Status.VERIFIED, user, note)
        else:
            count = evidence.verifications.filter(verdict=Verification.Verdict.CONFIRMED).count()
            note = f'{name} confirmed the fix ({count} of {CONFIRMATIONS_NEEDED} confirmations). {comment}'.strip()
            event = IssueUpdate.objects.create(issue=issue, old_status=issue.status, new_status=issue.status,
                                               note=note, updated_by=user)
    return verification, event
