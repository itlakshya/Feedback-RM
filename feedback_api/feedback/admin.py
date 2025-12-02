from django.contrib import admin
from django.http import HttpResponse
import csv
from .models import Feedback


@admin.action(description="Export selected feedback to CSV")
def export_feedback_csv(modeladmin, request, queryset):
    """
    Custom admin action — export selected feedback rows as CSV.
    Includes: id, name, ticket_id, email, mobile, nps, csat, submitted_at
    """
    fields = ["id", "name", "ticket_id", "email", "mobile", "nps", "csat", "submitted_at"]
    resp = HttpResponse(content_type="text/csv")
    resp["Content-Disposition"] = 'attachment; filename="feedback_export.csv"'

    writer = csv.writer(resp)
    writer.writerow(fields)

    for fb in queryset:
        writer.writerow([
            fb.id,
            fb.name,
            fb.ticket_id,
            fb.email,
            fb.mobile,
            fb.nps,
            fb.csat,
            fb.submitted_at.isoformat()
        ])

    return resp


@admin.register(Feedback)
class FeedbackAdmin(admin.ModelAdmin):
    """
    Django admin panel for Feedback entries.
    Displays all core fields including email/mobile.
    """
    list_display = ("id", "name", "ticket_id", "email", "mobile", "nps", "csat", "submitted_at")
    list_filter = ("csat", "submitted_at")
    search_fields = ("name", "ticket_id", "email", "mobile")
    readonly_fields = ("submitted_at",)
    ordering = ("-submitted_at",)
    actions = [export_feedback_csv]

    # Optional: improve list view readability
    list_per_page = 50
    date_hierarchy = "submitted_at"
