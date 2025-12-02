from django.contrib.admin import AdminSite

class SubAdminSite(AdminSite):
    site_header = "Sub Admin"
    site_title = "Sub Admin"
    index_title = "Feedback Responses"

    def has_permission(self, request):
        # Only allow logged-in staff who are superusers or in "Sub Admin" group
        user = request.user
        return (
            user.is_active
            and user.is_staff
            and (user.is_superuser or user.groups.filter(name="Sub Admin").exists())
        )

subadmin_site = SubAdminSite(name="subadmin")
