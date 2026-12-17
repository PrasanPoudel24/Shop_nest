from django.urls import path

from .views import CartAddView, CartItemView, CartView

urlpatterns = [
    path("cart/", CartView.as_view()),
    path("cart/items/", CartAddView.as_view()),
    path("cart/items/<int:pk>/", CartItemView.as_view()),
]