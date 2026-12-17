from typing import cast

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Product
from .models import Cart, CartItem
from .serializers import AddItemSerializer, CartSerializer, UpdateItemSerializer


def cart_response(request, user, code=status.HTTP_200_OK):
    Cart.objects.get_or_create(user=user)
    cart = Cart.objects.prefetch_related(
        "items__product__images", "items__product__category"
    ).get(user=user)
    return Response(CartSerializer(cart, context={"request": request}).data, status=code)


class CartView(APIView):
    def get(self, request):
        return cart_response(request, request.user)

    def delete(self, request):
        CartItem.objects.filter(cart__user=request.user).delete()
        return cart_response(request, request.user)


class CartAddView(APIView):
    def post(self, request):
        serializer = AddItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = cast(dict[str, int], serializer.validated_data)
        product_id = data["product_id"]
        quantity = data["quantity"]

        product = Product.objects.filter(pk=product_id, is_active=True).first()
        if not product:
            return Response({"product_id": ["Product not found."]}, status=400)

        cart, _ = Cart.objects.get_or_create(user=request.user)
        item: CartItem | None = CartItem.objects.filter(cart=cart, product=product).first()
        new_quantity = (item.quantity if item else 0) + quantity

        if new_quantity > product.stock:
            return Response({"quantity": [f"Only {product.stock} in stock."]}, status=400)

        if item:
            item.quantity = new_quantity
            item.save()
        else:
            CartItem.objects.create(cart=cart, product=product, quantity=quantity)

        return cart_response(request, request.user, status.HTTP_201_CREATED)


class CartItemView(APIView):
    def get_item(self, request, pk) -> CartItem:
        # cart__user=request.user: you can only touch items in YOUR cart
        return get_object_or_404(CartItem, pk=pk, cart__user=request.user)

    def patch(self, request, pk):
        item = self.get_item(request, pk)
        serializer = UpdateItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = cast(dict[str, int], serializer.validated_data)
        quantity = data["quantity"]

        if quantity > item.product.stock:
            return Response({"quantity": [f"Only {item.product.stock} in stock."]}, status=400)
        item.quantity = quantity
        item.save()
        return cart_response(request, request.user)

    def delete(self, request, pk):
        self.get_item(request, pk).delete()
        return cart_response(request, request.user)