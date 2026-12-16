"""Automated tests for the issues API. Run with:  python manage.py test

Django creates a separate, empty test database, runs every test, then deletes it,
so tests never touch your real data.
"""
from unittest import mock

from rest_framework.test import APITestCase

from accounts.models import User

from .models import Department, Issue, IssueUpdate, Translation


class AuthorityWorkflowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        # Runs once; every test gets a fresh copy (changes are rolled back after each test)
        cls.citizen = User.objects.create_user('cit', 'cit@example.com', 'Strong-Pass-123')
        cls.officer = User.objects.create_user('off', 'off@example.com', 'Strong-Pass-123', role=User.Role.AUTHORITY)
        cls.roads = Department.objects.create(name='Roads Division')

    def setUp(self):
        self.issue = Issue.objects.create(
            title='Pothole', description='Deep pothole', category='road',
            latitude='27.683300', longitude='84.430000', reporter=self.citizen,
        )
        self.url = f'/api/issues/{self.issue.case_id}'

    def as_officer(self):
        self.client.force_authenticate(self.officer)

    # --- permissions -------------------------------------------------------

    def test_citizen_cannot_change_status(self):
        self.client.force_authenticate(self.citizen)
        r = self.client.post(f'{self.url}/status/', {'status': 'under_review'})
        self.assertEqual(r.status_code, 403)

    def test_anonymous_cannot_assign(self):
        r = self.client.post(f'{self.url}/assign/', {'department': self.roads.id})
        self.assertEqual(r.status_code, 401)

    def test_staff_list_is_authority_only(self):
        self.client.force_authenticate(self.citizen)
        self.assertEqual(self.client.get('/api/auth/staff/').status_code, 403)
        self.as_officer()
        self.assertEqual([u['username'] for u in self.client.get('/api/auth/staff/').json()], ['off'])

    # --- the happy path ------------------------------------------------------

    def test_full_authority_flow_records_timeline(self):
        self.as_officer()
        r = self.client.post(f'{self.url}/status/', {'status': 'under_review', 'note': 'Site visit planned'})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['status'], 'under_review')

        r = self.client.post(f'{self.url}/assign/', {'department': self.roads.id, 'assigned_to': self.officer.id})
        self.assertEqual(r.json()['status'], 'assigned')
        self.assertEqual(r.json()['department'], 'Roads Division')

        r = self.client.post(f'{self.url}/status/', {'status': 'in_progress', 'note': 'Crew on site'})
        self.assertEqual(r.json()['status'], 'in_progress')

        steps = list(IssueUpdate.objects.filter(issue=self.issue).values_list('old_status', 'new_status'))
        self.assertEqual(steps, [('submitted', 'under_review'), ('under_review', 'assigned'), ('assigned', 'in_progress')])

    # --- rules --------------------------------------------------------------

    def test_cannot_skip_steps(self):
        self.as_officer()
        r = self.client.post(f'{self.url}/status/', {'status': 'in_progress'})
        self.assertEqual(r.status_code, 400)

    def test_authority_can_never_mark_verified(self):
        self.as_officer()
        self.issue.status = Issue.Status.AWAITING_VERIFICATION
        self.issue.save()
        r = self.client.post(f'{self.url}/status/', {'status': 'verified'})
        self.assertEqual(r.status_code, 400)

    def test_reject_requires_public_reason(self):
        self.as_officer()
        r = self.client.post(f'{self.url}/status/', {'status': 'rejected'})
        self.assertEqual(r.status_code, 400)
        self.assertIn('note', r.json())
        r = self.client.post(f'{self.url}/status/', {'status': 'rejected', 'note': 'Duplicate of CP-00001'})
        self.assertEqual(r.status_code, 200)

    def test_reassign_in_progress_keeps_status_but_logs_event(self):
        self.as_officer()
        self.issue.status = Issue.Status.IN_PROGRESS
        self.issue.save()
        water = Department.objects.create(name='Water Supply')
        r = self.client.post(f'{self.url}/assign/', {'department': water.id, 'note': 'Pipe burst'})
        self.assertEqual(r.json()['status'], 'in_progress')
        event = IssueUpdate.objects.filter(issue=self.issue).last()
        self.assertEqual(event.note, 'Assigned to Water Supply. Pipe burst')

    def test_cannot_assign_closed_case(self):
        self.as_officer()
        self.issue.status = Issue.Status.REJECTED
        self.issue.save()
        r = self.client.post(f'{self.url}/assign/', {'department': self.roads.id})
        self.assertEqual(r.status_code, 400)

    def test_available_actions_depend_on_role(self):
        self.assertEqual(self.client.get(f'{self.url}/').json()['available_status_changes'], [])
        self.as_officer()
        data = self.client.get(f'{self.url}/').json()
        self.assertEqual(data['available_status_changes'], ['under_review', 'rejected'])
        self.assertTrue(data['can_assign'])

    def test_stats_counts_by_status(self):
        r = self.client.get('/api/issues/stats/')
        self.assertEqual(r.json()['total'], 1)
        self.assertEqual(r.json()['by_status']['submitted'], 1)


def fake_photo(name='after.png'):
    """A real (tiny) PNG made in memory, so ImageField validation passes."""
    import io

    from django.core.files.uploadedfile import SimpleUploadedFile
    from PIL import Image

    buffer = io.BytesIO()
    Image.new('RGB', (4, 4), 'gray').save(buffer, 'PNG')
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')


# Replace the real Cloudinary upload with a stand-in for every test in this class
@mock.patch('issues.views.upload_image', return_value='https://res.cloudinary.com/demo/after.jpg')
class EvidenceAndVerificationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.reporter = User.objects.create_user('rep', 'rep@example.com', 'Strong-Pass-123')
        cls.neighbour1 = User.objects.create_user('n1', 'n1@example.com', 'Strong-Pass-123')
        cls.neighbour2 = User.objects.create_user('n2', 'n2@example.com', 'Strong-Pass-123')
        cls.officer = User.objects.create_user('off', 'off@example.com', 'Strong-Pass-123', role=User.Role.AUTHORITY)

    def setUp(self):
        self.issue = Issue.objects.create(
            title='Pothole', description='Deep pothole', category='road', status=Issue.Status.IN_PROGRESS,
            latitude='27.683300', longitude='84.430000', reporter=self.reporter,
        )
        self.url = f'/api/issues/{self.issue.case_id}'

    def submit_evidence(self, note='Pothole filled and compacted.'):
        self.client.force_authenticate(self.officer)
        return self.client.post(f'{self.url}/evidence/', {'image': fake_photo(), 'note': note}, format='multipart')

    def respond(self, user, verdict, comment=''):
        self.client.force_authenticate(user)
        return self.client.post(f'{self.url}/verify/', {'verdict': verdict, 'comment': comment})

    # --- evidence ------------------------------------------------------------

    def test_evidence_moves_case_to_awaiting_verification(self, upload):
        r = self.submit_evidence()
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual(data['status'], 'awaiting_verification')
        self.assertEqual(data['evidence'][0]['image_url'], 'https://res.cloudinary.com/demo/after.jpg')
        self.assertIn('Completion evidence submitted', data['timeline'][-1]['note'])
        upload.assert_called_once()

    def test_citizen_cannot_submit_evidence(self, upload):
        self.client.force_authenticate(self.reporter)
        r = self.client.post(f'{self.url}/evidence/', {'image': fake_photo(), 'note': 'It is fixed, trust me'},
                             format='multipart')
        self.assertEqual(r.status_code, 403)

    def test_evidence_only_while_in_progress(self, upload):
        Issue.objects.filter(pk=self.issue.pk).update(status=Issue.Status.ASSIGNED)
        self.assertEqual(self.submit_evidence().status_code, 400)
        upload.assert_not_called()  # nothing uploaded for a rejected request

    def test_evidence_needs_a_photo(self, upload):
        self.client.force_authenticate(self.officer)
        r = self.client.post(f'{self.url}/evidence/', {'note': 'Pothole filled and compacted.'}, format='multipart')
        self.assertEqual(r.status_code, 400)
        self.assertIn('image', r.json())

    # --- verification ----------------------------------------------------------

    def test_authority_can_never_verify(self, upload):
        self.submit_evidence()
        r = self.respond(self.officer, 'confirmed')
        self.assertEqual(r.status_code, 403)
        self.assertEqual(Issue.objects.get(pk=self.issue.pk).status, 'awaiting_verification')

    def test_reporter_confirmation_verifies(self, upload):
        self.submit_evidence()
        r = self.respond(self.reporter, 'confirmed', 'Road is smooth now')
        self.assertEqual(r.json()['status'], 'verified')

    def test_two_other_citizens_needed(self, upload):
        self.submit_evidence()
        r = self.respond(self.neighbour1, 'confirmed')
        self.assertEqual(r.json()['status'], 'awaiting_verification')
        self.assertIn('1 of 2', r.json()['timeline'][-1]['note'])
        r = self.respond(self.neighbour2, 'confirmed')
        self.assertEqual(r.json()['status'], 'verified')

    def test_one_answer_per_citizen_per_round(self, upload):
        self.submit_evidence()
        self.respond(self.neighbour1, 'confirmed')
        r = self.respond(self.neighbour1, 'confirmed')
        self.assertEqual(r.status_code, 403)

    def test_dispute_needs_a_reason(self, upload):
        self.submit_evidence()
        r = self.respond(self.neighbour1, 'disputed', '')
        self.assertEqual(r.status_code, 400)
        self.assertIn('comment', r.json())

    def test_dispute_reopens_and_new_round_starts(self, upload):
        self.submit_evidence()
        self.respond(self.neighbour1, 'confirmed')
        r = self.respond(self.reporter, 'disputed', 'Pothole is back after one day of rain')
        self.assertEqual(r.json()['status'], 'disputed')

        # The authority must go back to work and post NEW evidence
        self.client.force_authenticate(self.officer)
        self.client.post(f'{self.url}/status/', {'status': 'in_progress', 'note': 'Re-doing with asphalt'})
        r = self.submit_evidence('Re-surfaced with proper asphalt this time.')
        self.assertEqual(len(r.json()['evidence']), 2)

        # Everyone can answer again for the new round; the reporter's confirmation closes it
        r = self.respond(self.reporter, 'confirmed')
        self.assertEqual(r.json()['status'], 'verified')

    def test_case_page_tells_each_user_what_they_can_do(self, upload):
        self.submit_evidence()
        self.client.force_authenticate(self.neighbour1)
        self.assertIsNone(self.client.get(f'{self.url}/').json()['verify_blocked_reason'])
        self.client.force_authenticate(self.officer)
        self.assertIn('Only citizens', self.client.get(f'{self.url}/').json()['verify_blocked_reason'])
        self.client.force_authenticate(None)
        self.assertIn('Log in', self.client.get(f'{self.url}/').json()['verify_blocked_reason'])


class AnalyticsTests(APITestCase):
    def test_analytics_numbers(self):
        reporter = User.objects.create_user('rep', 'rep@example.com', 'Strong-Pass-123')
        officer = User.objects.create_user('off', 'off@example.com', 'Strong-Pass-123', role=User.Role.AUTHORITY)
        common = dict(description='x', latitude='27.7', longitude='85.3', reporter=reporter)
        a = Issue.objects.create(title='A', category='road', area='Ward 1, Kathmandu', **common)
        Issue.objects.create(title='B', category='road', area='Ward 2, Kathmandu', **common)
        Issue.objects.create(title='C', category='water', area='Ward 3, Pokhara', **common)
        a.change_status(Issue.Status.UNDER_REVIEW, officer)

        r = self.client.get('/api/issues/analytics/')  # public: no login needed
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual(data['totals']['reported'], 3)
        self.assertEqual(data['totals']['open'], 3)
        self.assertEqual(data['by_place'][0], {'label': 'Kathmandu', 'count': 2})
        self.assertEqual([c['key'] for c in data['by_category']], ['road', 'water'])  # zero categories dropped
        self.assertIsNotNone(data['speed']['median_hours_to_first_response'])
        self.assertIsNone(data['claims']['acceptance_rate'])  # no evidence yet: no rate, not 0%
        self.assertEqual(sum(w['reported'] for w in data['weekly']), 3)


@mock.patch('issues.translation.call_service')
class TranslationTests(APITestCase):
    """The real service is replaced by a fake, so these tests run offline and fast."""

    def post(self, texts, target='ne'):
        return self.client.post('/api/translate/', {'target': target, 'texts': texts}, format='json')

    def test_translates_and_saves_so_each_text_is_sent_once(self, service):
        service.return_value = 'गहिरो खाल्डो'
        first = self.post(['Deep pothole'])
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data['translations'], {'Deep pothole': 'गहिरो खाल्डो'})
        self.post(['Deep pothole'])  # second time: from the database
        service.assert_called_once_with('Deep pothole', 'en', 'ne')
        self.assertEqual(Translation.objects.count(), 1)

    def test_text_already_in_target_language_is_not_sent(self, service):
        response = self.post(['सडकमा खाल्डो', 'CP-00012'], target='ne')
        self.assertEqual(response.data['translations'], {'सडकमा खाल्डो': 'सडकमा खाल्डो', 'CP-00012': 'CP-00012'})
        service.assert_not_called()

    def test_nepali_to_english(self, service):
        service.return_value = 'Pothole on the road'
        response = self.post(['सडकमा खाल्डो'], target='en')
        self.assertEqual(response.data['translations'], {'सडकमा खाल्डो': 'Pothole on the road'})
        service.assert_called_once_with('सडकमा खाल्डो', 'ne', 'en')

    def test_service_failure_returns_original_and_saves_nothing(self, service):
        service.side_effect = RuntimeError('daily limit reached')
        response = self.post(['Broken streetlight'])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['translations'], {'Broken streetlight': 'Broken streetlight'})
        self.assertEqual(Translation.objects.count(), 0)  # so it is tried again later

    def test_long_text_is_sent_in_pieces(self, service):
        service.side_effect = lambda text, source, target: 'x'
        long_text = ('This drain overflows every time it rains. ' * 20).strip()
        self.post([long_text])
        self.assertGreater(service.call_count, 1)
        self.assertTrue(all(len(call.args[0]) <= 450 for call in service.call_args_list))

    def test_rejects_bad_input(self, service):
        self.assertEqual(self.post(['hi'], target='fr').status_code, 400)
        self.assertEqual(self.post('not a list').status_code, 400)
        self.assertEqual(self.post(['x'] * 61).status_code, 400)
        self.assertEqual(self.post(['x' * 3001]).status_code, 400)
        service.assert_not_called()
