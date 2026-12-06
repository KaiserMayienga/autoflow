from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (InventoryViewSet, InvoiceViewSet, PartUsageViewSet, ServiceRequestViewSet,
                    TechnicianViewSet, login, services_list)

router = DefaultRouter()
router.register("requests", ServiceRequestViewSet, basename="request")
router.register("technicians", TechnicianViewSet, basename="technician")
router.register("inventory", InventoryViewSet, basename="inventory")
router.register("parts-used", PartUsageViewSet, basename="partusage")
router.register("invoices", InvoiceViewSet, basename="invoice")

urlpatterns = [path("auth/login/", login), path("services/", services_list)] + router.urls
