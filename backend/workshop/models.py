from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

SERVICES = [
    {"name": "Brakes", "description": "Pads, rotors and brake-fluid inspection and replacement.", "safety_check": True},
    {"name": "EV charging", "description": "Charging port faults and high-voltage safety checks.", "safety_check": True},
    {"name": "Urgent check", "description": "Warning lights (including ABS), smoke or leaks.", "safety_check": True},
    {"name": "Oil service", "description": "Engine oil and filter replacement.", "safety_check": False},
    {"name": "Battery", "description": "Battery testing and replacement.", "safety_check": False},
    {"name": "Air conditioning", "description": "Recharge and leak test.", "safety_check": False},
    {"name": "Alignment", "description": "Wheel alignment and tyre checks.", "safety_check": False},
    {"name": "Diagnostics", "description": "OBD-II fault-code scan.", "safety_check": False},
    {"name": "Headlights", "description": "LED headlight upgrade.", "safety_check": False},
    {"name": "Dashcam", "description": "Dashcam supply and installation.", "safety_check": False},
    {"name": "General maintenance", "description": "Routine servicing and inspection.", "safety_check": False},
    {"name": "Other", "description": "Anything else - describe the problem and we will advise.", "safety_check": False},
]
SERVICE_BY_NAME = {s["name"]: s for s in SERVICES}  # safety_check=True jobs must be reviewed by a technician first


class Customer(models.Model):
    full_name = models.CharField(max_length=150)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.full_name


class Vehicle(models.Model):
    customer = models.ForeignKey(Customer, related_name="vehicles", on_delete=models.CASCADE)
    registration = models.CharField(max_length=30)
    make = models.CharField(max_length=80)
    model = models.CharField(max_length=80)
    year = models.PositiveIntegerField()

    def __str__(self):
        return f"{self.registration} ({self.make} {self.model})"


class ServiceRequest(models.Model):
    class Status(models.TextChoices):
        NEW = "NEW", "New"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    vehicle = models.ForeignKey(Vehicle, related_name="requests", on_delete=models.CASCADE)
    technician = models.ForeignKey("Technician", null=True, blank=True, related_name="jobs", on_delete=models.SET_NULL)
    service_type = models.CharField(max_length=100)
    description = models.TextField()
    appointment_date = models.DateField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)

    class Source(models.TextChoices):
        STAFF = "STAFF", "Staff"
        WEBSITE = "WEBSITE", "Website"

    source = models.CharField(max_length=10, choices=Source.choices, default=Source.STAFF)
    needs_technician_check = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"#{self.pk} {self.service_type} - {self.status}"


class Technician(models.Model):
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30)
    specialty = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["full_name"]

    def __str__(self):
        return self.full_name


class InventoryItem(models.Model):
    sku = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=150)
    category = models.CharField(max_length=80, blank=True)
    quantity = models.PositiveIntegerField(default=0)
    reorder_level = models.PositiveIntegerField(default=5)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0"))])

    class Meta:
        ordering = ["name"]

    @property
    def low_stock(self):
        return self.quantity <= self.reorder_level

    def __str__(self):
        return f"{self.sku} - {self.name}"


class PartUsage(models.Model):
    service_request = models.ForeignKey(ServiceRequest, related_name="parts_used", on_delete=models.CASCADE)
    item = models.ForeignKey(InventoryItem, related_name="usages", on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)  # price snapshot at time of use
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def line_total(self):
        return self.quantity * self.unit_price


class Invoice(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        ISSUED = "ISSUED", "Issued"
        PAID = "PAID", "Paid"
        VOID = "VOID", "Void"

    number = models.CharField(max_length=20, unique=True, null=True, blank=True, editable=False)
    service_request = models.OneToOneField(ServiceRequest, related_name="invoice", on_delete=models.PROTECT)
    labour_charge = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0"),
                                        validators=[MinValueValidator(Decimal("0"))])
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("16.00"))  # VAT %
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    issued_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.number:
            self.number = f"INV-{self.pk:05d}"
            super().save(update_fields=["number"])

    @property
    def parts_total(self):
        return sum((p.line_total for p in self.service_request.parts_used.all()), Decimal("0"))

    @property
    def subtotal(self):
        return self.parts_total + self.labour_charge

    @property
    def tax_amount(self):
        return (self.subtotal * self.tax_rate / 100).quantize(Decimal("0.01"))

    @property
    def total(self):
        return self.subtotal + self.tax_amount

    def __str__(self):
        return self.number or f"Invoice for request {self.service_request_id}"
