from django.contrib import admin

from .models import Customer, InventoryItem, Invoice, PartUsage, ServiceRequest, Technician, Vehicle

admin.site.register(Customer)
admin.site.register(Vehicle)


@admin.register(ServiceRequest)
class ServiceRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "vehicle", "service_type", "appointment_date", "status")
    list_filter = ("status",)

admin.site.register(Technician)
admin.site.register(PartUsage)


@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):
    list_display = ("sku", "name", "quantity", "reorder_level", "unit_price")


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "service_request", "status", "labour_charge")
