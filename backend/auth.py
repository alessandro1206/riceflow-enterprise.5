import hmac
import os
from functools import wraps
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from models import User

auth_bp = Blueprint('auth', __name__)


def require_api_key(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        expected_key = os.environ.get('WEIGHBRIDGE_API_KEY') or os.environ.get('OPENCLAW_API_KEY')
        if not expected_key:
            return jsonify({"error": "Weighbridge API key is not configured on the server"}), 500

        api_key = request.headers.get('X-API-KEY', '')
        if not api_key or not hmac.compare_digest(api_key, expected_key):
            return jsonify({"error": "Unauthorized API Key"}), 401
        return f(*args, **kwargs)
    return decorated_function


@auth_bp.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or {}
    username = (data.get('username') or '').strip()
    password = data.get('password') or ''

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400

    user = User.query.filter_by(username=username).first()
    if user and user.check_password(password):
        normalized_role = (user.role or 'operator').lower()
        access_token = create_access_token(identity={'username': user.username, 'role': normalized_role})
        return jsonify(access_token=access_token, role=normalized_role, username=user.username), 200

    return jsonify({"error": "Invalid username or password"}), 401


@auth_bp.route('/api/auth/me', methods=['GET'])
@jwt_required()
def me():
    current_user = get_jwt_identity()
    return jsonify(current_user), 200
