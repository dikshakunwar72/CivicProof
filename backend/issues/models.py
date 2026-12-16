from django.conf import settings
from django.db import models, transaction


class Department(models.Model):
    """A municipal department that can be assigned issues (e.g. Roads, Water Supply)."""

    name = models.CharField(max_length=120)
    municipality = models.CharField(max_length=120, default='Bharatpur')
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(fields=['name', 'municipality'], name='unique_department_per_municipality'),
        ]

    def __str__(self):
        return f'{self.name} ({self.municipality})'


class Issue(models.Model):
    """A public infrastructure problem reported by a citizen."""

    class Category(models.TextChoices):
        ROAD = 'road', 'Road / pothole'
        STREETLIGHT = 'streetlight', 'Streetlight'
        DRAINAGE = 'drainage', 'Drainage / sewage'
        WATER = 'water', 'Water supply'
        WASTE = 'waste', 'Waste / garbage'
        PUBLIC_FACILITY = 'public_facility', 'Public facility'
        OTHER = 'other', 'Other'

    class Status(models.TextChoices):
        SUBMITTED = 'submitted', 'Submitted'
        UNDER_REVIEW = 'under_review', 'Under review'
        ASSIGNED = 'assigned', 'Assigned'
        IN_PROGRESS = 'in_progress', 'In progress'
        AWAITING_VERIFICATION = 'awaiting_verification', 'Awaiting citizen verification'
        DISPUTED = 'disputed', 'Disputed by citizen'
        VERIFIED = 'verified', 'Verified resolved'
        REJECTED = 'rejected', 'Rejected'

    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=30, choices=Category.choices)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.SUBMITTED)

    # Location: 6 decimal places is about 10 cm precision, plenty for a pothole
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    area = models.CharField(max_length=120, blank=True, help_text='Ward or neighbourhood, used for filtering')

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='reported_issues',
    )
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='issues',
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='assigned_issues',
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']  # newest first

    def __str__(self):
        return f'{self.case_id}: {self.title}'

    @property
    def case_id(self):
        """Human-friendly public case number, e.g. CP-00042."""
        return f'CP-{self.pk:05d}' if self.pk else 'CP-new'

    def change_status(self, new_status, user, note=''):
        """The ONLY way the status should change.

        Saves the new status AND records a timeline event in one transaction,
        so history is never lost (the blueprint's "important rule").
        """
        with transaction.atomic():
            old_status = self.status
            self.status = new_status
            self.save(update_fields=['status', 'updated_at'])
            return IssueUpdate.objects.create(
                issue=self, old_status=old_status, new_status=new_status, note=note, updated_by=user,
            )


class IssueImage(models.Model):
    """A photo attached to the original report (stored on Cloudinary; we keep only the URL)."""

    issue = models.ForeignKey(Issue, on_delete=models.CASCADE, related_name='images')
    image_url = models.URLField(max_length=500)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    # Only for photos taken from elsewhere (e.g. freely licensed demo photos): who took it, under what licence
    credit = models.CharField(max_length=300, blank=True)
    credit_url = models.URLField(max_length=500, blank=True)

    def __str__(self):
        return f'Image for {self.issue.case_id}'


class IssueUpdate(models.Model):
    """One event on an issue's public timeline. Rows are only ever added, never edited."""

    issue = models.ForeignKey(Issue, on_delete=models.CASCADE, related_name='updates')
    old_status = models.CharField(max_length=30, choices=Issue.Status.choices, blank=True)
    new_status = models.CharField(max_length=30, choices=Issue.Status.choices)
    note = models.TextField(blank=True)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']  # oldest first, like reading a story

    def __str__(self):
        return f'{self.issue.case_id}: {self.old_status or "(new)"} → {self.new_status}'


class ResolutionEvidence(models.Model):
    """The authority's proof that the work is done: an "after" photo plus an explanation.

    Submitting it does NOT close the case. It moves the case to "awaiting citizen
    verification". If citizens dispute it, the authority must fix the problem again
    and submit NEW evidence, so one issue can have several rounds of evidence.
    """

    issue = models.ForeignKey(Issue, on_delete=models.CASCADE, related_name='evidence')
    note = models.TextField(help_text='What was done, shown publicly')
    image_url = models.URLField(max_length=500)
    credit = models.CharField(max_length=300, blank=True)
    credit_url = models.URLField(max_length=500, blank=True)
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']
        verbose_name_plural = 'resolution evidence'

    def __str__(self):
        return f'Evidence for {self.issue.case_id} ({self.created_at:%Y-%m-%d})'


class Verification(models.Model):
    """A citizen's answer to one round of evidence: "yes, it's fixed" or "no, it isn't"."""

    class Verdict(models.TextChoices):
        CONFIRMED = 'confirmed', 'Confirmed fixed'
        DISPUTED = 'disputed', 'Not fixed'

    evidence = models.ForeignKey(ResolutionEvidence, on_delete=models.CASCADE, related_name='verifications')
    citizen = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='verifications')
    verdict = models.CharField(max_length=20, choices=Verdict.choices)
    comment = models.TextField(blank=True)
    # Optional fresh photo from the citizen (strong proof when disputing)
    image_url = models.URLField(max_length=500, blank=True)
    credit = models.CharField(max_length=300, blank=True)
    credit_url = models.URLField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']
        constraints = [
            # One answer per citizen per round of evidence
            models.UniqueConstraint(fields=['evidence', 'citizen'], name='one_verification_per_citizen_per_round'),
        ]

    def __str__(self):
        return f'{self.citizen} {self.verdict} {self.evidence.issue.case_id}'


class Translation(models.Model):
    """
    A machine translation of text people wrote (titles, descriptions, comments), saved so
    each sentence is sent to the translation service only once. Looked up by a hash of the
    original text, because a unique index on very long text columns is not allowed.
    """
    source_hash = models.CharField(max_length=64)  # SHA-256 of the original text
    target = models.CharField(max_length=5)  # 'en' or 'ne'
    source_text = models.TextField()
    translated_text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['source_hash', 'target'], name='unique_translation')]

    def __str__(self):
        return f'{self.target}: {self.source_text[:40]}'
