from decimal import Decimal
from typing import cast

from django.db import transaction
from django.db.models import F
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from cart.models import CartItem
from catalog.models import Product
from .models import Order, OrderItem
from .serializers import CheckoutSerializer, OrderSerializer

SHIPPING_FEE = Decimal("100")
FREE_SHIPPING_OVER = Decimal("5000")


class CheckoutView(APIView):
    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = cast(dict[str, str], serializer.validated_data)

        # everything inside this block succeeds together or is undone together
        with transaction.atomic():
            cart_items = list(
                CartItem.objects.filter(cart__user=request.user).select_related("product")
            )
            if not cart_items:
                return Response({"detail": "Your cart is empty."}, status=400)

            # lock the product rows (in a fixed order) so two buyers can't both take the last item
            ids = sorted(i.product.pk for i in cart_items)
            products = {
                p.pk: p
                for p in Product.objects.select_for_update().filter(pk__in=ids).order_by("id")
            }

            problems = []
            subtotal = Decimal("0")
            for item in cart_items:
                p = products.get(item.product.pk)
                if p is None or not p.is_active:
                    problems.append("A product in your cart is no longer available.")
                elif item.quantity > p.stock:
                    problems.append(f"{p.name}: only {p.stock} in stock.")
                else:
                    subtotal += p.price * item.quantity
            if problems:
                return Response({"detail": " ".join(problems)}, status=400)

            shipping = Decimal("0") if subtotal >= FREE_SHIPPING_OVER else SHIPPING_FEE
            order = Order.objects.create(
                user=request.user,
                payment_method=data["payment_method"],
                full_name=data["full_name"],
                phone=data["phone"],
                address=data["address"],
                city=data["city"],
                subtotal=subtotal,
                shipping_fee=shipping,
                total=subtotal + shipping,
            )

            for item in cart_items:
                p = products[item.product.pk]
                OrderItem.objects.create(
                    order=order,
                    product=p,
                    product_name=p.name,       # price snapshot
                    unit_price=p.price,
                    quantity=item.quantity,
                )
                p.stock -= item.quantity
                p.save(update_fields=["stock"])

            CartItem.objects.filter(cart__user=request.user).delete()

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer

    def get_queryset(self):
        # only YOUR orders
        return Order.objects.filter(user=self.request.user).prefetch_related("items")


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items")


class OrderCancelView(APIView):
    def post(self, request, pk):
        with transaction.atomic():
            order = get_object_or_404(Order.objects.select_for_update(), pk=pk, user=request.user)
            if order.status != Order.Status.PENDING:
                return Response({"detail": "Only pending orders can be cancelled."}, status=400)

            for item in OrderItem.objects.filter(order=order).select_related("product"):
                if item.product is not None:
                    Product.objects.filter(pk=item.product.pk).update(
                        stock=F("stock") + item.quantity
                    )

            order.status = Order.Status.CANCELLED
            order.save(update_fields=["status"])
        return Response(OrderSerializer(order).data)