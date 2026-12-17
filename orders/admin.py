from django.contrib import admin
from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product", "product_name", "unit_price", "quantity")
    can_delete = False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "status", "payment_method", "is_paid", "total", "created_at")
    list_editable = ("status",)           # change status right from the list
    list_filter = ("status", "payment_method", "is_paid")
    search_fields = ("id", "user__email", "full_name", "phone")
    readonly_fields = ("subtotal", "shipping_fee", "total", "created_at")
    inlines = [OrderItemInline]
    actions = ["mark_shipped", "mark_delivered"]

    @admin.action(description="Mark selected orders as shipped")
    def mark_shipped(self, request, queryset):
        queryset.filter(status="pending").update(status="shipped")

    @admin.action(description="Mark selected orders as delivered")
    def mark_delivered(self, request, queryset):
        queryset.filter(status="shipped").update(status="delivered", is_paid=True)