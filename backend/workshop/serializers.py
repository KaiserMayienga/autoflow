from datetime import date

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import SERVICE_BY_NAME, Customer, InventoryItem, Invoice, PartUsage, ServiceRequest, Technician, Vehicle


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ["id", "full_name", "email", "phone"]
        read_only_fields = ["id"]


class VehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vehicle
        fields = ["id", "registration", "make", "model", "year"]
        read_only_fields = ["id"]

    def validate_registration(self, value):
        return value.strip().upper()

    def validate_year(self, value):
        if not 1950 <= value <= date.today().year + 1:
            raise serializers.ValidationError("Enter a realistic vehicle year.")
        return value


class ServiceRequestSerializer(serializers.ModelSerializer):
    customer = CustomerSerializer(write_only=True)
    vehicle = VehicleSerializer()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    technician = serializers.PrimaryKeyRelatedField(
        queryset=Technician.objects.filter(is_active=True), allow_null=True, required=False)
    technician_name = serializers.SerializerMethodField()
    invoice_id = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = ["id", "customer", "vehicle", "service_type", "description",
                  "appointment_date", "status", "status_display", "technician", "technician_name", "invoice_id", "source", "needs_technician_check", "created_at", "updated_at"]
        read_only_fields = ["id", "source", "needs_technician_check", "created_at", "updated_at"]

    def get_invoice_id(self, obj):
        inv = getattr(obj, "invoice", None)
        return inv.id if inv else None

    def get_technician_name(self, obj):
        return obj.technician.full_name if obj.technician else None

    def validate_service_type(self, value):
        if value not in SERVICE_BY_NAME:
            raise serializers.ValidationError("Select a valid service.")
        return value

    def validate_description(self, value):
        if len(value) > 2000:
            raise serializers.ValidationError("Description is too long (2000 characters max).")
        return value

    def validate_appointment_date(self, value):
        if value < date.today():
            raise serializers.ValidationError("Appointment date cannot be in the past.")
        return value

    @transaction.atomic
    def create(self, validated_data):
        c = validated_data.pop("customer")
        v = validated_data.pop("vehicle")
        validated_data.pop("status", None)  # new requests always start as NEW
        customer = Customer.objects.filter(email__iexact=c["email"]).first()
        if not customer:  # never overwrite an existing customer's details from a booking: the endpoint can be public
            customer = Customer.objects.create(**c)
        vehicle, _ = Vehicle.objects.get_or_create(
            customer=customer, registration=v["registration"],
            defaults={k: v[k] for k in ("make", "model", "year")},
        )
        return ServiceRequest.objects.create(
            vehicle=vehicle,
            needs_technician_check=SERVICE_BY_NAME[validated_data["service_type"]]["safety_check"],
            **validated_data,
        )

    def update(self, instance, validated_data):
        validated_data.pop("customer", None)  # nested records are not editable here
        validated_data.pop("vehicle", None)
        return super().update(instance, validated_data)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["customer"] = CustomerSerializer(instance.vehicle.customer).data
        return data


def _invoice_locked(service_request):
    return Invoice.objects.filter(service_request=service_request).exclude(status=Invoice.Status.DRAFT).exists()


class TechnicianSerializer(serializers.ModelSerializer):
    active_jobs = serializers.SerializerMethodField()

    class Meta:
        model = Technician
        fields = ["id", "full_name", "phone", "specialty", "is_active", "active_jobs"]
        read_only_fields = ["id"]

    def get_active_jobs(self, obj):
        return obj.jobs.filter(status__in=["NEW", "IN_PROGRESS"]).count()


class InventoryItemSerializer(serializers.ModelSerializer):
    low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = InventoryItem
        fields = ["id", "sku", "name", "category", "quantity", "reorder_level", "unit_price", "low_stock"]
        read_only_fields = ["id"]


class PartUsageSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source="item.name", read_only=True)
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = PartUsage
        fields = ["id", "service_request", "item", "item_name", "quantity", "unit_price", "line_total"]
        read_only_fields = ["id", "unit_price"]

    def validate(self, attrs):
        if _invoice_locked(attrs["service_request"]):
            raise serializers.ValidationError("This request is invoiced; parts can no longer be changed.")
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        item = InventoryItem.objects.select_for_update().get(pk=validated_data["item"].pk)
        if item.quantity < validated_data["quantity"]:
            raise serializers.ValidationError({"quantity": f"Only {item.quantity} in stock."})
        item.quantity -= validated_data["quantity"]
        item.save(update_fields=["quantity"])
        return PartUsage.objects.create(unit_price=item.unit_price, **validated_data)


class InvoiceSerializer(serializers.ModelSerializer):
    money = {"max_digits": 12, "decimal_places": 2, "read_only": True}
    parts = PartUsageSerializer(source="service_request.parts_used", many=True, read_only=True)
    parts_total = serializers.DecimalField(**money)
    subtotal = serializers.DecimalField(**money)
    tax_amount = serializers.DecimalField(**money)
    total = serializers.DecimalField(**money)
    customer_name = serializers.CharField(source="service_request.vehicle.customer.full_name", read_only=True)
    vehicle_registration = serializers.CharField(source="service_request.vehicle.registration", read_only=True)

    ALLOWED = {
        Invoice.Status.DRAFT: {Invoice.Status.ISSUED, Invoice.Status.VOID},
        Invoice.Status.ISSUED: {Invoice.Status.PAID, Invoice.Status.VOID},
        Invoice.Status.PAID: set(),
        Invoice.Status.VOID: set(),
    }

    class Meta:
        model = Invoice
        fields = ["id", "number", "service_request", "customer_name", "vehicle_registration",
                  "labour_charge", "tax_rate", "status", "parts", "parts_total", "subtotal",
                  "tax_amount", "total", "issued_at", "created_at"]
        read_only_fields = ["id", "number", "issued_at", "created_at"]

    def validate_service_request(self, value):
        if value.status == ServiceRequest.Status.CANCELLED:
            raise serializers.ValidationError("Cannot invoice a cancelled request.")
        return value

    def validate_tax_rate(self, value):
        if not 0 <= value <= 100:
            raise serializers.ValidationError("Tax rate must be between 0 and 100.")
        return value

    def validate(self, attrs):
        inst = self.instance
        if inst:
            new = attrs.get("status")
            if new and new != inst.status and new not in self.ALLOWED[inst.status]:
                raise serializers.ValidationError({"status": f"Cannot move an invoice from {inst.status} to {new}."})
            if inst.status != Invoice.Status.DRAFT and ("labour_charge" in attrs or "tax_rate" in attrs):
                raise serializers.ValidationError("Only draft invoices can be edited.")
        return attrs

    def create(self, validated_data):
        validated_data.pop("status", None)  # always starts as DRAFT
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("service_request", None)
        if validated_data.get("status") == Invoice.Status.ISSUED and instance.status != Invoice.Status.ISSUED:
            validated_data["issued_at"] = timezone.now()
        return super().update(instance, validated_data)
