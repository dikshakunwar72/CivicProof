from rest_framework.routers import DefaultRouter

from .views import DepartmentViewSet, IssueViewSet

# A router writes the URL patterns for a ViewSet automatically:
#   /           -> list (GET), create (POST)
#   /<pk>/      -> retrieve (GET)
router = DefaultRouter()
router.register('', IssueViewSet, basename='issue')

urlpatterns = router.urls

# Mounted separately at /api/departments/ in config/urls.py
department_router = DefaultRouter()
department_router.register('', DepartmentViewSet, basename='department')
