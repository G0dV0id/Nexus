"""Tests for v2 billing enhancements (tiers, minimum)."""

from app.services.billing import calculate_cost, TIER_DISCOUNTS


class TestTierBilling:
    """Membership tier discount logic."""

    def test_bronze_no_discount(self):
        # 60 seconds at 100 cents/min -> 1 minute -> 100 cents. With 1h min: 3600s.
        # No discount for bronze
        assert calculate_cost(3600, 100, "bronze") == 3600 * 100 // 60

    def test_silver_five_percent_discount(self):
        # For silver: 5% discount
        # 3600s / 60 = 60 minutes at 100 cents = 6000 cents, 5% off = 5700 cents
        assert calculate_cost(3600, 100, "silver") == 5700

    def test_gold_ten_percent_discount(self):
        # For gold: 10% discount
        # 60 minutes * 100 cents = 6000 cents, 10% off = 5400 cents
        assert calculate_cost(3600, 100, "gold") == 5400

    def test_vip_twenty_percent_discount(self):
        # For VIP: 20% discount
        # 60 minutes * 100 cents = 6000 cents, 20% off = 4800 cents
        assert calculate_cost(3600, 100, "vip") == 4800

    def test_minimum_duration_applied(self):
        # Without minimum: 30s -> 1 minute cost. With 1h min: 60 minutes cost.
        # bronze, 30 seconds, 100 cents/min, min=3600 -> 60 min cost
        assert calculate_cost(30, 100, "bronze", minimum_duration=3600) == 60 * 100

    def test_without_minimum_duration(self):
        # Short duration without minimum - 30s -> 1 minute
        assert calculate_cost(30, 100, "bronze") == 100

    def test_unknown_tier_defaults_bronze(self):
        # Unknown tier should get no discount (same as bronze)
        assert calculate_cost(3600, 100, "unknown_tier") == 60 * 100

    def test_override_rate_replaces_base_rate(self):
        # 60s with override_rate=200 should use 200 instead of 100.
        assert calculate_cost(60, 100, "bronze", override_rate=200) == 200

    def test_category_multiplier_applied(self):
        # 60 min * 100 cents * 1.5 multiplier = 9000 cents.
        assert calculate_cost(3600, 100, "bronze", category_multiplier=1.5) == 9000
