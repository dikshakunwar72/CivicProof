"""Fill the database with realistic demo data from cities all over Nepal.

Usage:
    python manage.py seed_demo              add demo data (skips if it already exists)
    python manage.py seed_demo --reset      delete the demo issues and create them again
    python manage.py seed_demo --no-photos  skip demo photos

Photos are real, freely licensed photos from Wikimedia Commons (see
issues/demo_photos.py), stored with photographer + licence credit. The reports
themselves are fictional demo content; accounts use the .example domain.
"""
import io
import random
import time
import urllib.request
from datetime import timedelta

import cloudinary.api
import cloudinary.exceptions
import cloudinary.uploader
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from issues.demo_photos import PHOTOS
from issues.models import Department, Issue, IssueImage, IssueUpdate, ResolutionEvidence, Verification
from issues.services import record_verification, submit_evidence
from issues.uploads import configure_cloudinary

# Wikimedia asks automated clients to identify themselves and not hammer their servers
USER_AGENT = 'CivicProofDemoSeeder/1.0 (hackathon demo)'

DEMO_PASSWORD = 'CivicProof@2026'

CITIZENS = [
    ('citizen1', 'Sita', 'Sharma'), ('citizen2', 'Ram', 'Thapa'), ('citizen3', 'Anjali', 'Gurung'),
    ('citizen4', 'Bikash', 'Shrestha'), ('citizen5', 'Pooja', 'Rai'), ('citizen6', 'Suman', 'Karki'),
]
OFFICERS = [
    ('officer', 'Hari', 'Adhikari'), ('officer2', 'Gita', 'Poudel'),
    ('officer3', 'Nabin', 'Tamang'), ('officer4', 'Kamala', 'Bhandari'),
]

# Municipality → approximate city-centre coordinates
CITIES = {
    'Kathmandu': (27.7172, 85.3240), 'Lalitpur': (27.6644, 85.3188), 'Bhaktapur': (27.6710, 85.4298),
    'Pokhara': (28.2096, 83.9856), 'Bharatpur': (27.6833, 84.4333), 'Biratnagar': (26.4525, 87.2718),
    'Dharan': (26.8065, 87.2846), 'Itahari': (26.6650, 87.2797), 'Birgunj': (27.0104, 84.8770),
    'Janakpur': (26.7288, 85.9263), 'Hetauda': (27.4284, 85.0322), 'Butwal': (27.7006, 83.4484),
    'Nepalgunj': (28.0500, 81.6167), 'Birendranagar': (28.6019, 81.6339), 'Dhangadhi': (28.6852, 80.6216),
}

DEPARTMENT_FOR = {
    'road': 'Roads Division', 'streetlight': 'Electricity & Streetlights',
    'drainage': 'Drainage & Sanitation', 'water': 'Water Supply',
    'waste': 'Waste Management', 'public_facility': 'Parks & Public Facilities', 'other': 'Ward Office',
}

# Each story step: (action, note, actor, hours after the previous step, optional photo key)
#   action = a status, 'assign', 'evidence' (authority's after photo), 'confirm' or 'dispute' (citizen)
#   actor  = 'officer' | 'reporter' | 'neighbour' | 'neighbour2'
REVIEW = ('under_review', 'Report received. Field inspection scheduled.', 'officer', 20)
ASSIGN = ('assign', '', 'officer', 26)
START = ('in_progress', 'Work crew mobilised; site barricaded for safety.', 'officer', 48)


def evidence(note, photo):
    return ('evidence', note, 'officer', 72, photo)

ISSUES = [
    # title, description, category, city, area, days ago, photos, story
    ('Dangerous pothole near Chaubiskothi chowk',
     'A deep pothole in the middle lane. Motorbikes swerve suddenly to avoid it, especially at night.',
     'road', 'Bharatpur', 'Ward 10, Chaubiskothi', 18, ['pothole_bike', 'pothole_gravel'],
     [REVIEW, ASSIGN, START,
      evidence('Pothole filled with gravel and compacted. Lane reopened.', 'pothole_patched'),
      ('confirm', 'Looks filled from my side of the road.', 'neighbour', 10),
      ('dispute', 'Filled only on one side; a large hole is still there near the divider.', 'reporter', 20,
       'pothole_still_open')]),
    ('Potholes all along the Koteshwor–Tinkune stretch',
     'Several potholes have opened up after the monsoon. Traffic slows to a crawl at peak hours.',
     'road', 'Kathmandu', 'Ward 32, Koteshwor', 24, ['pothole_plastic'],
     [REVIEW, ASSIGN, START,
      evidence('All potholes on the stretch filled with hot-mix asphalt and rolled.', 'asphalt_repair'),
      ('confirm', 'Drove through today: the road is smooth now. Thank you!', 'reporter', 40)]),
    ('Streetlights off on Lakeside road',
     'Around eight streetlights between Barahi Chowk and Basundhara Park have been off for two weeks. Tourists and locals walk here at night.',
     'streetlight', 'Pokhara', 'Ward 6, Lakeside', 12, ['fallen_streetlight'], [REVIEW, ASSIGN, START]),
    ('Blocked drain flooding the lane after rain',
     'The drain is full of plastic waste, and water reaches the doorsteps every time it rains.',
     'drainage', 'Biratnagar', 'Ward 4, Traffic Chowk', 21, ['flood_biratnagar'],
     [REVIEW, ASSIGN, START,
      evidence('Drain desilted, plastic waste removed and a new grate fixed at the inlet.', 'drain_cleared'),
      ('confirm', 'Checked after yesterday\'s rain: no flooding at all.', 'neighbour', 30),
      ('confirm', 'Water drains away within minutes now.', 'neighbour2', 12)]),
    ('No drinking water supply for 4 days',
     'Taps in our tole have been dry since Sunday. Many households depend on this line.',
     'water', 'Lalitpur', 'Ward 9, Kupondole', 5, ['water_buckets'], [REVIEW, ASSIGN]),
    ('Garbage pile next to the school gate',
     'Garbage has not been collected for over a week and is right beside the school entrance.',
     'waste', 'Butwal', 'Ward 11, Golpark', 3, ['garbage_wall', 'garbage_kathmandu'], [REVIEW]),
    ('Broken swing and bench in the public park',
     'The swing chain is broken and the bench has exposed nails, which is dangerous for children.',
     'public_facility', 'Bhaktapur', 'Ward 2, Siddha Pokhari', 9, [], [REVIEW, ASSIGN, START]),
    ('Road caved in near Bhanu Chowk',
     'Part of the road surface has sunk about half a metre. A rickshaw almost tipped over yesterday.',
     'road', 'Dharan', 'Ward 8, Bhanu Chowk', 2, [], []),
    ('Open drain without cover on the main footpath',
     'An uncovered drain runs along the footpath. An elderly man fell in last week.',
     'drainage', 'Birgunj', 'Ward 3, Ghantaghar', 6, ['open_drain'], [REVIEW, ASSIGN, START]),
    ('Market area streetlights flicker and go off',
     'The lights near the vegetable market flicker all evening and then go out. Shops close early because of it.',
     'streetlight', 'Janakpur', 'Ward 4, Janaki Mandir area', 4, [], [REVIEW]),
    ('Waste dumped on the riverbank',
     'Trucks are dumping waste on the riverbank. The smell reaches the nearby houses.',
     'waste', 'Hetauda', 'Ward 5, Rapti bridge', 15, ['riverbank_bagmati', 'riverbank_bishnumati'],
     [REVIEW, ASSIGN, START,
      evidence('Dumped waste removed from the riverbank with an excavator; dumping spot fenced off.',
               'riverbed_cleared'),
      ('confirm', 'The smell is gone and the bank is clear.', 'neighbour', 18)]),
    ('Leaking water pipe wasting water for weeks',
     'A main pipe has been leaking on the roadside for weeks. The road is always wet and slippery.',
     'water', 'Nepalgunj', 'Ward 1, Dhamboji', 1, [], []),
    ('Potholes on the highway section through town',
     'The East-West Highway section inside town has many potholes. Buses swerve into the other lane.',
     'road', 'Itahari', 'Ward 6, Itahari Chowk', 11, ['pothole_bus'], [REVIEW, ASSIGN, START]),
    ('Public toilet locked and broken',
     'The only public toilet at the bus park is locked, and the door is broken.',
     'public_facility', 'Dhangadhi', 'Ward 2, Bus Park', 8, ['mobile_toilet'],
     [REVIEW, ('rejected', 'This toilet is managed by the private bus park operator, not the municipality. Forwarded to them.', 'officer', 30)]),
    ('Dark stretch with no streetlights near the hospital',
     'The road to the provincial hospital has no working lights, so patients and families walk in the dark.',
     'streetlight', 'Birendranagar', 'Ward 6, Hospital road', 0, ['dark_street'], []),
    ('Drain overflowing into the temple square',
     'Sewage overflows into the square every morning. Devotees have to step through dirty water.',
     'drainage', 'Kathmandu', 'Ward 20, Teku', 7, ['open_sewer'], [REVIEW, ASSIGN]),
]


class Command(BaseCommand):
    help = 'Create demo accounts, departments and issues from all over Nepal, with demo photos.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete demo issues and recreate them')
        parser.add_argument('--no-photos', action='store_true', help='Skip demo photos')

    def handle(self, *args, **options):
        citizens = [self._user(u, f, l, User.Role.CITIZEN) for u, f, l in CITIZENS]
        officers = [self._user(u, f, l, User.Role.AUTHORITY) for u, f, l in OFFICERS]

        demo_issues = Issue.objects.filter(reporter__in=citizens)
        if options['reset']:
            count = demo_issues.count()
            demo_issues.delete()  # their images and timeline events are deleted too (on_delete=CASCADE)
            self.stdout.write(f'Deleted {count} existing demo issues.')
        elif demo_issues.exists():
            self.stdout.write(self.style.WARNING('Demo issues already exist. Use --reset to recreate them.'))
            return

        photos = not options['no_photos']
        if photos and not configure_cloudinary():
            self.stdout.write(self.style.WARNING('Cloudinary is not configured: creating issues without photos.'))
            photos = False

        now = timezone.now()
        rnd = random.Random(42)  # fixed seed → the same demo data every time
        for i, (title, desc, cat, city, area, days_ago, photo_keys, story) in enumerate(ISSUES):
            reporter = citizens[i % len(citizens)]
            officer = officers[i % len(officers)]
            neighbours = [citizens[(i + 1) % len(citizens)], citizens[(i + 2) % len(citizens)]]
            lat, lng = CITIES[city]
            created = now - timedelta(days=days_ago, hours=rnd.randint(1, 10))

            with transaction.atomic():
                issue = Issue.objects.create(
                    title=title, description=desc, category=cat, reporter=reporter,
                    latitude=round(lat + rnd.uniform(-0.012, 0.012), 6),
                    longitude=round(lng + rnd.uniform(-0.012, 0.012), 6),
                    area=f'{area}, {city}',
                )
                events = [(IssueUpdate.objects.create(issue=issue, old_status='', new_status=Issue.Status.SUBMITTED,
                                                      note='Issue reported', updated_by=reporter), created)]
                when = created
                backdate = []  # (model, pk, time) for evidence/verification rows
                for action, note, actor, hours, *photo_key in story:
                    when = min(when + timedelta(hours=hours + rnd.randint(0, 6)), now - timedelta(minutes=5))
                    who = {'officer': officer, 'reporter': reporter,
                           'neighbour': neighbours[0], 'neighbour2': neighbours[1]}[actor]
                    photo = self._photo(photo_key[0]) if photo_key and photos else {}
                    if action == 'evidence':
                        row, event = submit_evidence(issue, who, note, **photo)
                        backdate.append((ResolutionEvidence, row.pk, when))
                    elif action in ('confirm', 'dispute'):
                        verdict = Verification.Verdict.CONFIRMED if action == 'confirm' else Verification.Verdict.DISPUTED
                        row, event = record_verification(issue, who, verdict, note, **photo)
                        backdate.append((Verification, row.pk, when))
                    elif action == 'assign':
                        dept, _ = Department.objects.get_or_create(name=DEPARTMENT_FOR[cat], municipality=city)
                        issue.department, issue.assigned_to = dept, officer
                        issue.save(update_fields=['department', 'assigned_to'])
                        event = issue.change_status(Issue.Status.ASSIGNED, who,
                                                    f'Assigned to {dept.name} ({officer.username}).')
                    else:
                        event = issue.change_status(action, who, note)
                    events.append((event, when))

                # Backdate everything so the timeline looks like it happened over days/weeks
                for event, at in events:
                    IssueUpdate.objects.filter(pk=event.pk).update(created_at=at)
                for model, pk, at in backdate:
                    model.objects.filter(pk=pk).update(created_at=at)
                Issue.objects.filter(pk=issue.pk).update(created_at=created, updated_at=when)

            if photos:
                for key in photo_keys:
                    url = self._cloudinary_copy(key)
                    if url:
                        IssueImage.objects.create(issue=issue, image_url=url, uploaded_by=reporter,
                                                  credit=PHOTOS[key]['credit'], credit_url=PHOTOS[key]['credit_url'])
                IssueImage.objects.filter(issue=issue).update(uploaded_at=created)

            self.stdout.write(f'  {issue.case_id}  {city:<14} {issue.get_status_display():<30} {title[:45]}')

        self.stdout.write(self.style.SUCCESS(
            f'\nCreated {len(ISSUES)} demo issues in {len({c[3] for c in ISSUES})} cities.\n'
            f'Demo logins (password "{DEMO_PASSWORD}"):\n'
            f'  citizens:  {", ".join(u for u, _, _ in CITIZENS)}\n'
            f'  authority: {", ".join(u for u, _, _ in OFFICERS)}'
        ))

    def _photo(self, key):
        """Cloudinary URL + credit for a demo photo, as keyword arguments for the services."""
        url = self._cloudinary_copy(key)
        if not url:
            return {}
        return {'image_url': url, 'credit': PHOTOS[key]['credit'], 'credit_url': PHOTOS[key]['credit_url']}

    def _cloudinary_copy(self, key):
        """Copy a demo photo into our Cloudinary account once, and reuse it on later runs."""
        public_id = f'civicproof/demo/{key}'
        try:  # already uploaded on a previous run? then don't download it again
            return cloudinary.api.resource(public_id)['secure_url']
        except cloudinary.exceptions.NotFound:
            pass
        try:
            req = urllib.request.Request(PHOTOS[key]['url'], headers={'User-Agent': USER_AGENT})
            data = urllib.request.urlopen(req, timeout=60).read()
            time.sleep(2)  # be polite to Wikimedia's servers
            result = cloudinary.uploader.upload(
                io.BytesIO(data), public_id=public_id, overwrite=True, resource_type='image',
                transformation=[{'width': 1600, 'height': 1600, 'crop': 'limit'}], format='jpg',
            )
            return result['secure_url']
        except Exception as exc:  # one failed photo shouldn't stop the whole seed
            self.stdout.write(self.style.WARNING(f'  could not copy photo {key}: {exc}'))
            return None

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
