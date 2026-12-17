from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from typing import Any, cast
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("email", "username", "role", "is_staff")
    fieldsets = cast(Any, UserAdmin.fieldsets or ()) + (
        ("Extra", {"fields": ("phone", "role")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Extra", {"fields": ("email", "phone", "role")}),
    )
    ordering = ("email",)