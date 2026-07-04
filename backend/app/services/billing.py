"""Billing service for Nexus.

Pure functions for calculating session costs. All money is handled in
cents (integers) to avoid floating-point rounding errors.
"""

from enum import Enum


class MembershipTier(str, Enum):
    """Membership tiers with discount levels."""
    bronze = "bronze"
    silver = "silver"
    gold = "gold"
    platinum = "platinum"
    vip = "vip"


# Discount percentages by tier (0-1 scale)
TIER_DISCOUNTS = {
    MembershipTier.bronze: 0.0,
    MembershipTier.silver: 0.05,
    MembershipTier.gold: 0.10,
    MembershipTier.platinum: 0.15,
    MembershipTier.vip: 0.20,
}


def calculate_cost(duration_seconds: int, rate_per_minute: int, tier: str = "bronze", minimum_duration: int = 0, override_rate: int | None = None, category_multiplier: float = 1.0) -> int:
    """Return cost in cents with optional minimum duration, tier discount, and pricing overrides.

    Args:
        duration_seconds: Total play time in seconds.
        rate_per_minute: Base rate in cents per minute.
        tier: Customer membership tier (default: bronze).
        minimum_duration: Optional minimum duration in seconds (default: 0 for backward compat).
        override_rate: Optional override rate in cents per minute (replaces base rate).
        category_multiplier: Optional multiplier from seat category (default 1.0).
    """
    if duration_seconds <= 0:
        return 0

    # Apply minimum duration if requested (production passes 3600 for 1-hour minimum)
    if minimum_duration > 0 and duration_seconds < minimum_duration:
        duration_seconds = minimum_duration

    minutes = (duration_seconds + 59) // 60  # ceiling division

    # Use override rate if available, otherwise base rate
    effective_rate = override_rate if override_rate is not None else rate_per_minute

    # Apply category multiplier
    effective_rate = int(effective_rate * category_multiplier)

    base_cost = minutes * effective_rate

    # Apply tier discount
    try:
        tier_enum = MembershipTier(tier.lower())
        discount = TIER_DISCOUNTS.get(tier_enum, 0.0)
    except ValueError:
        discount = 0.0

    if discount > 0:
        from math import floor
        discounted = base_cost * (1 - discount)
        # Round to nearest cent (integer cents)
        return max(0, int(round(discounted)))

    return base_cost
