from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from .models import Feedback
import re

PHONE_RE = re.compile(r'^\+?\d{10,15}$')

def normalize_phone(v: str) -> str:
    """Keep digits and an optional single leading '+'."""
    v = (v or "").strip()
    if not v:
        return v
    plus = "+" if v.lstrip().startswith("+") else ""
    digits = "".join(ch for ch in v if ch.isdigit())
    return f"{plus}{digits}"

class FeedbackSerializer(serializers.ModelSerializer):
    ticket_id = serializers.CharField(
        max_length=120,
        validators=[UniqueValidator(
            queryset=Feedback.objects.all(),
            message="This ticket ID already has a submitted response."
        )]
    )
    email = serializers.EmailField(max_length=120)
    mobile = serializers.CharField(max_length=20)

    class Meta:
        model = Feedback
        fields = ["id", "name", "ticket_id", "email", "mobile", "nps", "csat", "submitted_at"]
        read_only_fields = ["id", "submitted_at"]

    # Accept legacy aliases
    def to_internal_value(self, data):
        data = dict(data)

        # Old payload used "satisfaction" (1–5)
        if "csat" not in data and "satisfaction" in data:
            data["csat"] = data.get("satisfaction")

        # Some older clients may send phone/phone_number
        if "mobile" not in data:
            for alias in ("phone", "phone_number"):
                if alias in data:
                    data["mobile"] = data.get(alias)
                    break

        return super().to_internal_value(data)

    def validate(self, data):
        name = (data.get("name") or "").strip()
        if not name:
            raise serializers.ValidationError({"name": "Name is required."})

        ticket_id = (data.get("ticket_id") or "").strip()
        if not ticket_id:
            raise serializers.ValidationError({"ticket_id": "Ticket ID is required."})

        email = (data.get("email") or "").strip()
        if not email:
            raise serializers.ValidationError({"email": "Email is required."})

        # Coerce strings to ints
        try:
            nps = int(data.get("nps"))
        except (TypeError, ValueError):
            raise serializers.ValidationError({"nps": "Choose a score between 0 and 10."})
        try:
            csat = int(data.get("csat"))
        except (TypeError, ValueError):
            raise serializers.ValidationError({"csat": "Choose a score between 1 and 5."})

        if not (0 <= nps <= 10):
            raise serializers.ValidationError({"nps": "Choose a score between 0 and 10."})
        if not (1 <= csat <= 5):
            raise serializers.ValidationError({"csat": "Choose a score between 1 and 5."})

        # Normalize + validate mobile
        mobile = normalize_phone(data.get("mobile") or "")
        if not mobile:
            raise serializers.ValidationError({"mobile": "Mobile number is required."})
        if not PHONE_RE.fullmatch(mobile):
            raise serializers.ValidationError({"mobile": "Enter a valid mobile number (10–15 digits)."})
        data["mobile"] = mobile

        data["nps"] = nps
        data["csat"] = csat
        return data
