from django.urls import path

from .views import CheckoutView, OrderCancelView, OrderDetailView, OrderListView

urlpatterns = [
    path("orders/", OrderListView.as_view()),
    path("orders/checkout/", CheckoutView.as_view()),
    path("orders/<int:pk>/", OrderDetailView.as_view()),
    path("orders/<int:pk>/cancel/", OrderCancelView.as_view()),
]