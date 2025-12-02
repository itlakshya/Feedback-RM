# feedback/views.py
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt

from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Feedback
from .serializers import FeedbackSerializer


# -------- Pagination (optional via ?page= & ?page_size=) --------
class SimplePagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 500


# -------- List + Create --------
@method_decorator(csrf_exempt, name="dispatch")
class FeedbackCreateListView(generics.ListCreateAPIView):
    """
    GET  /api/feedback/            -> list feedback (newest first)
      Optional filters:
        ?q=             substring match on name, ticket_id, email, mobile
        ?nps_min=0      inclusive
        ?nps_max=10
        ?csat_min=1
        ?csat_max=5
        ?date_from=YYYY-MM-DD   (submitted_at >= start of that day)
        ?date_to=YYYY-MM-DD     (submitted_at < start of the next day)
        ?ordering=field         any model field (prefix '-' for desc). Default: -submitted_at
        ?page=, ?page_size=     pagination (defaults page_size=50)

    POST /api/feedback/            -> create a new feedback
      Body (JSON): { name, ticket_id, email, mobile, nps, csat }
      (legacy aliases supported by the serializer)
    """
    serializer_class = FeedbackSerializer
    pagination_class = SimplePagination

    def get_queryset(self):
        qs = Feedback.objects.all()

        # ---- filters ----
        q = (self.request.GET.get("q") or "").strip().lower()
        if q:
            qs = qs.filter(
                models.Q(name__icontains=q)
                | models.Q(ticket_id__icontains=q)
                | models.Q(email__icontains=q)
                | models.Q(mobile__icontains=q)
            )

        # numeric ranges
        def _to_int(s, default=None):
            try:
                return int(s)
            except (TypeError, ValueError):
                return default

        nps_min = _to_int(self.request.GET.get("nps_min"))
        nps_max = _to_int(self.request.GET.get("nps_max"))
        csat_min = _to_int(self.request.GET.get("csat_min"))
        csat_max = _to_int(self.request.GET.get("csat_max"))

        if nps_min is not None:
            qs = qs.filter(nps__gte=nps_min)
        if nps_max is not None:
            qs = qs.filter(nps__lte=nps_max)
        if csat_min is not None:
            qs = qs.filter(csat__gte=csat_min)
        if csat_max is not None:
            qs = qs.filter(csat__lte=csat_max)

        # date range (YYYY-MM-DD)
        date_from = (self.request.GET.get("date_from") or "").strip()
        date_to = (self.request.GET.get("date_to") or "").strip()
        if date_from:
            qs = qs.filter(submitted_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(submitted_at__date__lte=date_to)

        # ordering
        ordering = (self.request.GET.get("ordering") or "-submitted_at").strip()
        # basic safeguard: only allow real model fields / prefixed with '-'
        allowed = {
            "id", "-id",
            "name", "-name",
            "ticket_id", "-ticket_id",
            "email", "-email",
            "mobile", "-mobile",
            "nps", "-nps",
            "csat", "-csat",
            "submitted_at", "-submitted_at",
        }
        if ordering not in allowed:
            ordering = "-submitted_at"

        return qs.order_by(ordering)


# -------- Retrieve + Delete one --------
@method_decorator(csrf_exempt, name="dispatch")
class FeedbackDetailView(generics.RetrieveDestroyAPIView):
    """
    GET    /api/feedback/<id>/   -> retrieve one
    DELETE /api/feedback/<id>/   -> delete one
    """
    queryset = Feedback.objects.all()
    serializer_class = FeedbackSerializer


# -------- Bulk delete --------
@method_decorator(csrf_exempt, name="dispatch")
class FeedbackBulkDeleteView(APIView):
    """
    DELETE /api/feedback/bulk-delete/
    Body: {"ids":[1,2,3]}
    """
    def delete(self, request, *args, **kwargs):
        ids = request.data.get("ids", [])
        if not isinstance(ids, list) or not all(isinstance(x, int) for x in ids):
            return Response(
                {"detail": "Provide JSON {'ids': [<int>, ...]}."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        qs = Feedback.objects.filter(id__in=ids)
        count = qs.count()
        qs.delete()
        return Response({"deleted": count}, status=status.HTTP_200_OK)
