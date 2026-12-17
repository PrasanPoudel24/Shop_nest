from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from catalog.models import Category, Product

from .models import Cart, CartItem


class CartViewTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            email="cart@example.com",
            username="cart-user",
            password="test-password",
            phone="1000000001",
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_get_creates_and_returns_empty_cart(self):
        response = self.client.get("/api/cart/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"items": [], "total": "0", "count": 0})
        self.assertTrue(Cart.objects.filter(user=self.user).exists())

    def test_delete_clears_only_the_current_users_cart(self):
        category = Category.objects.create(name="Produce")
        product = Product.objects.create(
            category=category,
            name="Apples",
            description="Fresh apples",
            price="2.50",
            stock=10,
        )
        cart = Cart.objects.create(user=self.user)
        item = CartItem.objects.create(cart=cart, product=product, quantity=2)

        other_user = get_user_model().objects.create_user(
            email="other@example.com",
            username="other-user",
            password="test-password",
            phone="1000000002",
        )
        other_cart = Cart.objects.create(user=other_user)
        other_item = CartItem.objects.create(
            cart=other_cart, product=product, quantity=1
        )

        response = self.client.delete("/api/cart/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, {"items": [], "total": "0", "count": 0})
        self.assertFalse(CartItem.objects.filter(pk=item.pk).exists())
        self.assertTrue(CartItem.objects.filter(pk=other_item.pk).exists())
