"""Seed script for Nexus — creates admin user and default seats.

Usage:
    cd backend
    python -m scripts.seed

    # Or from root:
    python -m backend.scripts.seed
"""
import getpass
import sys
from pathlib import Path

# Add parent directory to path for imports
backend_root = Path(__file__).parent.parent
sys.path.insert(0, str(backend_root))

from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.user import User, UserRole
from app.models.seat import Seat
from app.models.settings import Settings
from app.core.security import hash_pin


def seed() -> None:
    print("Nexus Seed Script")
    print("=" * 40)

    # Ensure tables exist (for fresh DBs, migrations should also be run)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        # Seed settings (single row)
        existing_settings = db.query(Settings).first()
        if not existing_settings:
            settings = Settings(rate_per_minute=500)
            db.add(settings)
            db.commit()
            print("Settings seeded with default rate ($5.00/min)")
        else:
            print("Settings already exist, skipping.")

        # Seed admin user
        existing_user = db.query(User).filter(User.role == UserRole.admin).first()
        if not existing_user:
            # Prompt for admin PIN securely
            pin = getpass.getpass("Set admin PIN (min 4 digits): ")
            pin_confirm = getpass.getpass("Confirm admin PIN: ")
            if pin != pin_confirm:
                print("PINs do not match. Aborting.")
                return
            if len(pin) < 4:
                print("PIN must be at least 4 digits. Aborting.")
                return

            admin = User(
                username="admin",
                pin_hash=hash_pin(pin),
                role=UserRole.admin,
            )
            db.add(admin)
            db.commit()
            print("Admin user 'admin' created successfully.")
        else:
            print("Admin user already exists, skipping.")

        # Seed seats
        seat_count = db.query(Seat).count()
        if seat_count == 0:
            num_seats = input("How many seats to create? [24] ")
            if not num_seats.strip():
                num_seats = "24"
            try:
                num_seats = int(num_seats)
            except ValueError:
                print("Invalid number, defaulting to 24 seats.")
                num_seats = 24

            for i in range(1, num_seats + 1):
                seat = Seat(name=f"Seat {i}")
                db.add(seat)
            db.commit()
            print(f"Seeded {num_seats} seats.")
        else:
            print(f"Seats already exist ({seat_count}), skipping.")

        print("\nDone.")

    finally:
        db.close()


if __name__ == "__main__":
    seed()
