from app import app
from extensions import db
from models import (
    User,
    SystemState,
    BrandSettings,
    Inventory,
    ProductionBook,
    Journal,
    AILog,
    Purchase,
    Sale,
    Expense,
    InventoryLog,
)

with app.app_context():
    db.create_all()
    print("All RiceFlow Enterprise & BrandSettings tables created successfully!")
