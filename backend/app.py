import os
import secrets
from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from dotenv import load_dotenv

from extensions import db
from models import User
from auth import auth_bp
from routes import routes_bp

load_dotenv()

app = Flask(__name__)

cors_origins_env = os.environ.get('CORS_ORIGINS', 'http://localhost:3000,http://localhost:5173')
allowed_origins = [origin.strip() for origin in cors_origins_env.split(',') if origin.strip()]
CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

# Database Configuration
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get(
    'DATABASE_URL',
    'sqlite:///' + os.path.abspath(os.path.join(os.path.dirname(__file__), 'database.sqlite'))
)
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# JWT Configuration (never fall back to a static secret in production)
jwt_secret = os.environ.get('JWT_SECRET_KEY')
if not jwt_secret:
    if os.environ.get('PYTHONANYWHERE_DOMAIN') or os.environ.get('FLASK_ENV') == 'production':
        raise RuntimeError("JWT_SECRET_KEY environment variable must be set in production.")
    jwt_secret = secrets.token_hex(32)
    print("WARNING: JWT_SECRET_KEY not set; using ephemeral development key.")

app.config['JWT_SECRET_KEY'] = jwt_secret

db.init_app(app)
jwt = JWTManager(app)

# Register Blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(routes_bp)


def initialize_database():
    with app.app_context():
        db.create_all()
        if not User.query.filter_by(username='admin').first():
            initial_password = os.environ.get('ADMIN_DEFAULT_PASSWORD') or secrets.token_urlsafe(12)
            admin_user = User(username='admin', role='admin')
            admin_user.set_password(initial_password)
            db.session.add(admin_user)
            db.session.commit()
            print(f"Initial admin user created -> username: admin | password: {initial_password}")
            print("Please change this password immediately after first login.")


if __name__ == '__main__':
    initialize_database()
    is_debug = os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5000)), debug=is_debug)
