"""Migration script for Nexus v2.0 schema changes."""
import sqlite3
import os

DB_PATH = "nexus.db"


def column_exists(cursor, table, column):
    cursor.execute(f"PRAGMA table_info({table})")
    return any(row[1] == column for row in cursor.fetchall())


def migrate():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # --- Customers table ---
    customer_columns = [
        ("email", "TEXT"),
        ("dob", "TEXT"),
        ("total_playtime_hrs", "REAL DEFAULT 0.0"),
        ("total_spend", "REAL DEFAULT 0.0"),
        ("total_visits", "INTEGER DEFAULT 0"),
        ("total_orders", "INTEGER DEFAULT 0"),
        ("last_visit", "TEXT"),
        ("average_session_length", "REAL DEFAULT 0.0"),
        ("membership_tier", "TEXT DEFAULT 'bronze'"),
        ("custom_tags", "TEXT"),
        ("notes", "TEXT"),
        ("banned", "INTEGER DEFAULT 0"),
        ("ban_reason", "TEXT"),
        ("is_walk_in", "INTEGER DEFAULT 1"),
    ]

    for col_name, col_def in customer_columns:
        if not column_exists(cursor, "customers", col_name):
            try:
                cursor.execute(f"ALTER TABLE customers ADD COLUMN {col_name} {col_def}")
                print(f"  + customers.{col_name}")
            except Exception as e:
                print(f"  ! Error adding {col_name}: {e}")
        else:
            print(f"  = customers.{col_name} already exists")

    # --- Sessions table ---
    session_columns = [
        ("payment_mode", "TEXT DEFAULT 'cash'"),
    ]

    for col_name, col_def in session_columns:
        if not column_exists(cursor, "sessions", col_name):
            try:
                cursor.execute(f"ALTER TABLE sessions ADD COLUMN {col_name} {col_def}")
                print(f"  + sessions.{col_name}")
            except Exception as e:
                print(f"  ! Error adding {col_name}: {e}")
        else:
            print(f"  = sessions.{col_name} already exists")

    # --- Create new tables ---
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS employees (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'cashier',
            hourly_rate REAL NOT NULL DEFAULT 0,
            phone TEXT,
            active INTEGER DEFAULT 1,
            pin_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)
    print("  + employees table")

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS shifts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            employee_id INTEGER NOT NULL,
            clock_in TEXT NOT NULL,
            clock_out TEXT,
            hours_worked REAL,
            pay REAL,
            created_at TEXT NOT NULL
        )
    """)
    print("  + shifts table")

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS fnb_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_id INTEGER NOT NULL,
            session_id INTEGER,
            seat_id INTEGER,
            items TEXT NOT NULL,
            total REAL NOT NULL,
            payment_mode TEXT DEFAULT 'cash',
            status TEXT DEFAULT 'pending',
            created_at TEXT NOT NULL
        )
    """)
    print("  + fnb_orders table")

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS pricing_overrides (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL UNIQUE,
            original_rate_per_minute INTEGER,
            override_rate_per_minute INTEGER,
            mode TEXT DEFAULT 'per_minute',
            reason TEXT,
            admin_id INTEGER,
            created_at TEXT NOT NULL
        )
    """)
    print("  + pricing_overrides table")

    conn.commit()
    conn.close()
    print("Migration complete.")


if __name__ == "__main__":
    if not os.path.exists(DB_PATH):
        print(f"Database not found at {DB_PATH}; skipping migration.")
        exit(0)
    migrate()
