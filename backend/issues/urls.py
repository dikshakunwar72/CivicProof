from rest_framework.routers import DefaultRouter

from .views import IssueViewSet

# A router writes the URL patterns for a ViewSet automatically:
#   /           -> list (GET), create (POST)
#   /<pk>/      -> retrieve (GET)
router = DefaultRouter()
router.register('', IssueViewSet, basename='issue')

urlpatterns = router.urls
