# project/urls.py
from django.contrib import admin
from django.urls import path
from feedback.views import FeedbackCreateListView, FeedbackDetailView, FeedbackBulkDeleteView

urlpatterns = [
    path("admin/", admin.site.urls),

    # API
    path("api/feedback/", FeedbackCreateListView.as_view(), name="feedback-list-create"),
    path("api/feedback/<int:pk>/", FeedbackDetailView.as_view(), name="feedback-detail"),
    path("api/feedback/bulk-delete/", FeedbackBulkDeleteView.as_view(), name="feedback-bulk-delete"),
]
