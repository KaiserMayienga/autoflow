import hmac

from django.conf import settings
from django.core import signing
from django.db import transaction
from django.db.models import F, ProtectedError, Q
from rest_framework import viewsets
from rest_framework import permissions
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle

from .auth import MAX_AGE, SALT  # noqa: F401
from .models import SERVICES, InventoryItem, Invoice, PartUsage, ServiceRequest, Technician
from .serializers import (InventoryItemSerializer, InvoiceSerializer, PartUsageSerializer,
                          ServiceRequestSerializer, TechnicianSerializer, _invoice_locked)


class ServiceRequestViewSet(viewsets.ModelViewSet):
    serializer_class = ServiceRequestSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action == "create":  # public booking from the website; everything else needs a token
            return [permissions.AllowAny()]
        return super().get_permissions()

    def get_throttles(self):
        if self.action == "create" and not self.request.auth:
            self.throttle_scope = "booking"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def perform_create(self, serializer):
        if self.request.auth:
            serializer.save(source="STAFF")
        else:  # public bookings are tagged as website and cannot choose a technician
            serializer.save(source="WEBSITE", technician=None)

    def get_queryset(self):
        qs = ServiceRequest.objects.select_related("vehicle__customer", "technician", "invoice")
        params = self.request.query_params
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        q = params.get("search")
        if q:
            qs = qs.filter(
                Q(vehicle__customer__full_name__icontains=q)
                | Q(vehicle__customer__phone__icontains=q)
                | Q(vehicle__registration__icontains=q)
            )
        return qs


@api_view(["GET"])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
def services_list(request):
    return Response([{"name": s["name"], "description": s["description"], "safety_check": s["safety_check"]}
                     for s in SERVICES])


class TechnicianViewSet(viewsets.ModelViewSet):
    serializer_class = TechnicianSerializer

    def get_queryset(self):
        qs = Technician.objects.all()
        if self.request.query_params.get("active") == "true":
            qs = qs.filter(is_active=True)
        return qs


class InventoryViewSet(viewsets.ModelViewSet):
    serializer_class = InventoryItemSerializer

    def get_queryset(self):
        qs = InventoryItem.objects.all()
        params = self.request.query_params
        if params.get("low_stock") == "true":
            qs = qs.filter(quantity__lte=F("reorder_level"))
        if params.get("search"):
            qs = qs.filter(Q(name__icontains=params["search"]) | Q(sku__icontains=params["search"]))
        return qs

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError("This item has usage history and cannot be deleted.")


class PartUsageViewSet(viewsets.ModelViewSet):
    serializer_class = PartUsageSerializer
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        qs = PartUsage.objects.select_related("item")
        if self.request.query_params.get("service_request"):
            qs = qs.filter(service_request_id=self.request.query_params["service_request"])
        return qs

    @transaction.atomic
    def perform_destroy(self, instance):
        if _invoice_locked(instance.service_request):
            raise ValidationError("This request is invoiced; parts can no longer be changed.")
        item = InventoryItem.objects.select_for_update().get(pk=instance.item_id)
        item.quantity += instance.quantity  # return stock
        item.save(update_fields=["quantity"])
        instance.delete()


class InvoiceViewSet(viewsets.ModelViewSet):
    serializer_class = InvoiceSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        qs = Invoice.objects.select_related("service_request__vehicle__customer").prefetch_related(
            "service_request__parts_used__item")
        if self.request.query_params.get("status"):
            qs = qs.filter(status=self.request.query_params["status"])
        return qs

    def perform_destroy(self, instance):
        if instance.status != Invoice.Status.DRAFT:
            raise ValidationError("Only draft invoices can be deleted; void it instead.")
        instance.delete()


class LoginThrottle(AnonRateThrottle):
    rate = "10/min"


@api_view(["POST"])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@throttle_classes([LoginThrottle])
def login(request):
    supplied = str(request.data.get("password", "")).encode()
    expected = settings.SHARED_PASSWORD.encode()
    if not expected or not hmac.compare_digest(supplied, expected):  # no password configured = locked
        return Response({"detail": "Incorrect password."}, status=401)
    return Response({"token": signing.dumps({"ok": 1}, salt=SALT)})
