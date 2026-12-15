"""Fill the database with realistic Bharatpur demo data.

Usage:  python manage.py seed_demo           (adds demo data if it isn't there yet)
        python manage.py seed_demo --reset   (deletes the demo issues first, then re-creates them)
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import User
from issues.models import Department, Issue, IssueUpdate

DEMO_PASSWORD = 'CivicProof@2026'

DEPARTMENTS = [
    ('Roads Division', 'roads@bharatpurmun.example'),
    ('Electricity & Streetlights', 'lights@bharatpurmun.example'),
    ('Drainage & Sanitation', 'drainage@bharatpurmun.example'),
    ('Water Supply', 'water@bharatpurmun.example'),
]

# (title, description, category, lat, lng, area, department, [(status, note, actor), ...])
ISSUES = [
    ('Dangerous pothole near Chaubiskothi chowk',
     'A deep pothole in the middle lane. Motorbikes swerve suddenly to avoid it, especially at night.',
     'road', '27.683420', '84.430870', 'Ward 10, Chaubiskothi', 'Roads Division',
     [('under_review', 'Report received, site visit planned.', 'officer'),
      ('assigned', 'Assigned to Roads Division.', 'officer'),
      ('in_progress', 'Repair crew on site, area barricaded.', 'officer'),
      ('awaiting_verification', 'Pothole filled and compacted.', 'officer'),
      ('disputed', 'Filled only on one side; a large hole remains near the divider.', 'citizen2')]),
    ('Streetlights off along Narayangadh-Mugling road',
     'Five consecutive streetlights near the bridge have been off for two weeks.',
     'streetlight', '27.700150', '84.426300', 'Ward 1, Narayangadh', 'Electricity & Streetlights',
     [('under_review', '', 'officer'),
      ('assigned', 'Assigned to Electricity & Streetlights.', 'officer'),
      ('in_progress', 'Faulty cable identified, replacement ordered.', 'officer')]),
    ('Blocked drain flooding the lane after rain',
     'The drain is full of plastic waste, and water reaches the doorsteps every time it rains.',
     'drainage', '27.676900', '84.437500', 'Ward 5, Bharatpur Height', 'Drainage & Sanitation',
     [('under_review', '', 'officer'),
      ('assigned', 'Assigned to Drainage & Sanitation.', 'officer'),
      ('in_progress', 'Cleaning started.', 'officer'),
      ('awaiting_verification', 'Drain cleared and covered with a new grate.', 'officer'),
      ('verified', 'Checked after yesterday\'s rain: no flooding. Thank you!', 'citizen1')]),
    ('No drinking water supply for 4 days',
     'Taps in our tole have been dry since Sunday. Many households depend on this line.',
     'water', '27.690300', '84.441200', 'Ward 7', 'Water Supply',
     [('under_review', 'Checking the main valve for this area.', 'officer')]),
    ('Garbage pile next to the school gate',
     'Garbage has not been collected for over a week and is right beside the school entrance.',
     'waste', '27.672100', '84.425800', 'Ward 12', None, []),
    ('Broken bench and swing in the public park',
     'The swing chain is broken and the bench has exposed nails, which is dangerous for children.',
     'public_facility', '27.686700', '84.434900', 'Ward 3', None, []),
]


class Command(BaseCommand):
    help = 'Create demo departments, users and Bharatpur issues with timelines.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete demo issues and recreate them')

    @transaction.atomic
    def handle(self, *args, **options):
        users = {
            'citizen1': self._user('citizen1', 'Sita', 'Sharma', User.Role.CITIZEN),
            'citizen2': self._user('citizen2', 'Ram', 'Thapa', User.Role.CITIZEN),
            'officer': self._user('officer', 'Hari', 'Adhikari', User.Role.AUTHORITY),
        }
        departments = {
            name: Department.objects.get_or_create(
                name=name, municipality='Bharatpur', defaults={'contact_email': email},
            )[0]
            for name, email in DEPARTMENTS
        }

        demo_issues = Issue.objects.filter(reporter__in=[users['citizen1'], users['citizen2']])
        if options['reset']:
            count = demo_issues.count()
            demo_issues.delete()
            self.stdout.write(f'Deleted {count} demo issues.')
        elif demo_issues.exists():
            self.stdout.write(self.style.WARNING('Demo issues already exist. Use --reset to recreate them.'))
            return

        for i, (title, desc, cat, lat, lng, area, dept, events) in enumerate(ISSUES):
            reporter = users['citizen1'] if i % 2 == 0 else users['citizen2']
            issue = Issue.objects.create(
                title=title, description=desc, category=cat, latitude=lat, longitude=lng,
                area=area, reporter=reporter,
                department=departments[dept] if dept else None,
                assigned_to=users['officer'] if dept else None,
            )
            IssueUpdate.objects.create(issue=issue, old_status='', new_status=Issue.Status.SUBMITTED,
                                       note='Issue reported', updated_by=reporter)
            for status, note, actor in events:
                issue.change_status(status, users[actor], note)

        self.stdout.write(self.style.SUCCESS(
            f'Created {len(ISSUES)} demo issues. Demo logins (password "{DEMO_PASSWORD}"): '
            'citizen1, citizen2 (citizens), officer (authority).'
        ))

    def _user(self, username, first, last, role):
        user, created = User.objects.get_or_create(
            username=username,
            defaults={'email': f'{username}@civicproof.example', 'first_name': first,
                      'last_name': last, 'role': role},
        )
        if created:
            user.set_password(DEMO_PASSWORD)  # set_password() hashes it
            user.save()
        return user
