import hmac
import os
import time
from functools import wraps
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
    get_jwt,
)
from models import User

auth_bp = Blueprint('auth', __name__)

MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_SECONDS = 300
_failed_login_tracker = {}


def _get_client_ip():
    forwarded = request.headers.get('X-Forwarded-For', '')
    if forwarded:
        return forwarded.split(',')[0].strip()
    return request.remote_addr or 'unknown'


def _get_lockout_remaining(key):
    record = _failed_login_tracker.get(key)
    if not record:
        return 0
    locked_until = record.get('locked_until', 0)
    remaining = int(locked_until - time.time())
    if remaining <= 0 and locked_until > 0:
        _failed_login_tracker.pop(key, None)
        return 0
    return max(0, remaining)


def _record_login_failure(key):
    now = time.time()
    record = _failed_login_tracker.get(key, {'count': 0, 'locked_until': 0})
    if record.get('locked_until', 0) > 0 and now >= record['locked_until']:
        record = {'count': 0, 'locked_until': 0}

    record['count'] += 1
    if record['count'] >= MAX_LOGIN_ATTEMPTS:
        record['locked_until'] = now + LOCKOUT_SECONDS
        _failed_login_tracker[key] = record
        return 0, LOCKOUT_SECONDS

    _failed_login_tracker[key] = record
    return MAX_LOGIN_ATTEMPTS - record['count'], 0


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
        return jsonify({"error": "Username dan password wajib diisi."}), 400

    tracker_key = f"{_get_client_ip()}::{username.lower()}"
    retry_after = _get_lockout_remaining(tracker_key)
    if retry_after > 0:
        return jsonify({
            "error": "Terlalu banyak percobaan login. Akun dikunci sementara.",
            "retry_after": retry_after,
        }), 429

    user = User.query.filter_by(username=username).first()
    if user and user.check_password(password):
        _failed_login_tracker.pop(tracker_key, None)
        normalized_role = (user.role or 'operator').lower()
        # Use string sub claim (PyJWT >= 2.10 compatible) + role in additional_claims
        access_token = create_access_token(
            identity=user.username,
            additional_claims={'role': normalized_role},
        )
        return jsonify(access_token=access_token, role=normalized_role, username=user.username), 200

    attempts_remaining, lock_seconds = _record_login_failure(tracker_key)
    if lock_seconds > 0:
        return jsonify({
            "error": "Terlalu banyak percobaan login. Coba lagi dalam 5 menit.",
            "retry_after": lock_seconds,
        }), 429

    return jsonify({
        "error": "Username atau password tidak sesuai.",
        "attempts_remaining": attempts_remaining,
    }), 401


@auth_bp.route('/api/auth/me', methods=['GET'])
@jwt_required()
def me():
    identity = get_jwt_identity()
    claims = get_jwt()
    if isinstance(identity, dict):
        username = identity.get('username', '')
        role = (identity.get('role') or claims.get('role') or 'operator').lower()
    else:
        username = str(identity or '')
        role = str(claims.get('role') or 'operator').lower()
    return jsonify({'username': username, 'role': role}), 200
