import hmac
import math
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
ATTEMPT_WINDOW_SECONDS = 900
PRUNE_INTERVAL_SECONDS = 60
MAX_TRACKER_ENTRIES = 10_000
_failed_login_tracker = {}
_last_prune_ts = 0.0


def _get_client_ip():
    if os.environ.get('TRUST_PROXY', '').lower() == 'true':
        forwarded = request.headers.get('X-Forwarded-For', '')
        if forwarded:
            parts = [p.strip() for p in forwarded.split(',') if p.strip()]
            if parts:
                return parts[-1]
    return request.remote_addr or 'unknown'


def _prune_failed_logins(now=None, force=False):
    global _last_prune_ts
    now = time.time() if now is None else now
    if not force and (now - _last_prune_ts) < PRUNE_INTERVAL_SECONDS and len(_failed_login_tracker) < 500:
        return
    _last_prune_ts = now

    stale_keys = []
    for k, rec in _failed_login_tracker.items():
        locked_until = rec.get('locked_until', 0)
        last_attempt = rec.get('last_attempt', 0)
        if locked_until > 0 and now >= locked_until:
            stale_keys.append(k)
        elif locked_until == 0 and (now - last_attempt) >= ATTEMPT_WINDOW_SECONDS:
            stale_keys.append(k)

    for k in stale_keys:
        _failed_login_tracker.pop(k, None)

    if len(_failed_login_tracker) > MAX_TRACKER_ENTRIES:
        excess = len(_failed_login_tracker) - MAX_TRACKER_ENTRIES
        oldest = sorted(
            _failed_login_tracker.items(),
            key=lambda kv: kv[1].get('last_attempt', 0),
        )[:excess]
        for k, _ in oldest:
            _failed_login_tracker.pop(k, None)


def _get_lockout_remaining(key, now=None):
    now = time.time() if now is None else now
    record = _failed_login_tracker.get(key)
    if not record:
        return 0
    locked_until = record.get('locked_until', 0)
    if locked_until > 0:
        delta = locked_until - now
        if delta <= 0:
            _failed_login_tracker.pop(key, None)
            return 0
        return max(1, int(math.ceil(delta)))
    if (now - record.get('last_attempt', 0)) >= ATTEMPT_WINDOW_SECONDS:
        _failed_login_tracker.pop(key, None)
    return 0


def _record_login_failure(key, now=None):
    now = time.time() if now is None else now
    record = _failed_login_tracker.get(key)
    if (
        not record
        or (record.get('locked_until', 0) > 0 and now >= record['locked_until'])
        or (record.get('locked_until', 0) == 0 and (now - record.get('last_attempt', 0)) >= ATTEMPT_WINDOW_SECONDS)
    ):
        record = {'count': 0, 'locked_until': 0, 'last_attempt': now}

    record['count'] += 1
    record['last_attempt'] = now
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
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Payload JSON tidak valid."}), 400

    raw_username = data.get('username')
    raw_password = data.get('password')
    if not isinstance(raw_username, str) or not isinstance(raw_password, str):
        return jsonify({"error": "Username dan password wajib diisi."}), 400

    username = raw_username.strip()
    password = raw_password

    if not username or not password:
        return jsonify({"error": "Username dan password wajib diisi."}), 400

    now = time.time()
    _prune_failed_logins(now)

    ip_user_key = f"ip::{_get_client_ip()}::{username.lower()}"
    user_key = f"user::{username.lower()}"
    retry_after = max(
        _get_lockout_remaining(ip_user_key, now),
        _get_lockout_remaining(user_key, now),
    )
    if retry_after > 0:
        resp = jsonify({
            "error": "Terlalu banyak percobaan login. Akun dikunci sementara.",
            "retry_after": retry_after,
        })
        resp.headers['Retry-After'] = str(retry_after)
        return resp, 429

    user = User.query.filter_by(username=username).first()
    if user and user.check_password(password):
        _failed_login_tracker.pop(ip_user_key, None)
        _failed_login_tracker.pop(user_key, None)
        normalized_role = (user.role or 'operator').lower()
        # Use string sub claim (PyJWT >= 2.10 compatible) + role in additional_claims
        access_token = create_access_token(
            identity=user.username,
            additional_claims={'role': normalized_role},
        )
        return jsonify(access_token=access_token, role=normalized_role, username=user.username), 200

    ip_remaining, ip_lock = _record_login_failure(ip_user_key, now)
    user_remaining, user_lock = _record_login_failure(user_key, now)
    _prune_failed_logins(now, force=len(_failed_login_tracker) > MAX_TRACKER_ENTRIES)

    lock_seconds = max(ip_lock, user_lock)
    attempts_remaining = min(ip_remaining, user_remaining)
    if lock_seconds > 0:
        resp = jsonify({
            "error": "Terlalu banyak percobaan login. Coba lagi dalam 5 menit.",
            "retry_after": lock_seconds,
        })
        resp.headers['Retry-After'] = str(lock_seconds)
        return resp, 429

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
