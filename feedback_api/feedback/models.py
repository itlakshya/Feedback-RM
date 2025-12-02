from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator, RegexValidator

phone_validator = RegexValidator(
    regex=r'^\+?\d{10,15}$',
    message='Enter a valid mobile number (10–15 digits, optional leading +).',
)

class Feedback(models.Model):
    """
    Stores the exact fields the frontend now sends:
    - nps: 0–10
    - csat: 1–5
    - email (required)
    - mobile (required)
    """
    name = models.CharField(max_length=120)
    ticket_id = models.CharField(max_length=120, unique=True)  # one response per ticket

    # NEW fields (required)
    email = models.EmailField(max_length=120)
    mobile = models.CharField(max_length=20, validators=[phone_validator])

    # Scores
    nps = models.IntegerField(validators=[MinValueValidator(0), MaxValueValidator(10)])
    csat = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])

    submitted_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} - {self.ticket_id} - {self.email} - {self.mobile} - nps:{self.nps} csat:{self.csat}"
