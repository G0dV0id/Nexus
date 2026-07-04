"""Unit tests for billing logic."""
import pytest

from app.services.billing import calculate_cost


class TestBillingLogic:
    """Cover every branch of calculate_cost."""

    def test_zero_seconds_returns_zero(self):
        assert calculate_cost(0, 100) == 0

    def test_negative_or_zero_duration(self):
        # -1s should clamp to 0
        assert calculate_cost(-5, 100) == 0

    def test_fifty_nine_seconds_rounds_up(self):
        # 59s -> 1 minute -> 1 * 100 = 100 cents
        assert calculate_cost(59, 100) == 100

    def test_sixty_seconds_exactly_one_minute(self):
        # 60s -> 1 minute -> 100 cents
        assert calculate_cost(60, 100) == 100

    def test_sixty_one_seconds_rounds_to_two_minutes(self):
        # 61s -> 2 minutes -> 200 cents
        assert calculate_cost(61, 100) == 200

    def test_large_duration(self):
        # 3601s (1h 0m 1s) -> 61 minutes Basement on 60-minute billing = 61 minutes
        assert calculate_cost(3601, 100) == 6100

    def test_zero_rate_returns_zero(self):
        assert calculate_cost(120, 0) == 0

    def test_parametrized_boundary_sweep(self):
        """Sweep boundaries: 0-1, 59-60, 60-61, 119-120, etc."""
        boundary_cases = [
            (0, 100, 0),       # 0s -> 0
            (1, 100, 100),     # 1s -> 1 min
            (59, 100, 100),    # 59s -> 1 min
            (60, 100, 100),    # 60s -> 1 min
            (61, 100, 200),    # 61s -> 2 min
            (119, 100, 200),   # 119s -> 2 min
            (120, 100, 200),   # 120s -> 2 min
            (121, 100, 300),   # 121s -> 3 min
        ]
        for seconds, rate, expected in boundary_cases:
            assert calculate_cost(seconds, rate) == expected, f"Failed for {seconds}s"
