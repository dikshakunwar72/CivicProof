"""Automated tests for the issues API. Run with:  python manage.py test

Django creates a separate, empty test database, runs every test, then deletes it,
so tests never touch your real data.
"""
from rest_framework.test import APITestCase

from accounts.models import User

from .models import Department, Issue, IssueUpdate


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
