from flask import Blueprint, request, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from functools import wraps
import math
import os
import re
import json
import datetime
import io
import requests
import pandas as pd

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
)
from auth import require_api_key

routes_bp = Blueprint('routes', __name__)

VALID_ROLES = ('admin', 'manager', 'operator', 'kasir')
ALLOWED_BRAND_IMAGE_KEYS = {
    'logoCrest',
    'siBusurMascot',
    'heroIjenHarvest',
    'packPremium',
    'packHoreca',
    'horecaKilang',
}
_DATA_URI_IMG_RE = re.compile(
    r'^data:image/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$',
    re.IGNORECASE,
)


def _is_valid_image_src(val):
    if not isinstance(val, str):
        return False
    cleaned = val.strip()
    if not cleaned or len(cleaned) > 1_500_000:
        return False
    if cleaned.startswith('/') and not cleaned.startswith('//'):
        return True
    if cleaned.lower().startswith(('http://', 'https://')):
        return True
    return bool(_DATA_URI_IMG_RE.match(cleaned))


def _get_json_dict():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else None


def _get_current_role():
    identity = get_jwt_identity()
    claims = get_jwt()
    raw_role = claims.get('role') or (identity.get('role') if isinstance(identity, dict) else '')
    return str(raw_role or '').lower()


def _safe_number(val, min_val=0.0, max_val=1e12, default=0.0):
    if val is None or val == '':
        if default is None:
            return None
        val = default
    if isinstance(val, bool):
        return None
    try:
        num = float(val)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(num) or num < min_val or num > max_val:
        return None
    return num


def _parse_date(date_str):
    if date_str is None or date_str == '':
        return None
    if not isinstance(date_str, str):
        raise ValueError('Date must be a string')
    cleaned = date_str.strip()
    if not cleaned:
        return None
    if cleaned.endswith(('Z', 'z')):
        cleaned = cleaned[:-1] + '+00:00'
    try:
        parsed = datetime.datetime.fromisoformat(cleaned)
    except ValueError:
        parsed = datetime.datetime.strptime(cleaned, '%Y-%m-%d')
    if parsed.tzinfo is not None:
        parsed = parsed.astimezone(datetime.timezone.utc).replace(tzinfo=None)
    return parsed


# ==========================================
# ROLE-BASED ACCESS DECORATOR
# ==========================================
def role_required(*allowed_roles):
    normalized_allowed = {r.lower() for r in allowed_roles}

    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user_role = _get_current_role()
            if user_role not in normalized_allowed:
                return jsonify({'error': 'Forbidden: insufficient role'}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


# ==========================================
# STATE SYNC ENDPOINTS (For React App - Protected by JWT)
# ==========================================
@routes_bp.route('/api/state', methods=['GET'])
@jwt_required()
def get_state():
    state_record = SystemState.query.first()
    if state_record:
        return jsonify(json.loads(state_record.state_json))
    return jsonify(None)


@routes_bp.route('/api/state', methods=['POST'])
@role_required('admin', 'manager', 'operator', 'kasir')
def save_state():
    data = _get_json_dict()
    if not data:
        return jsonify({'error': 'Invalid or empty JSON payload'}), 400

    inventory_items = data.get('inventory') or []
    production_items = data.get('productionBook') or []
    journal_items = data.get('journal') or []
    if (
        not isinstance(inventory_items, list)
        or not isinstance(production_items, list)
        or not isinstance(journal_items, list)
    ):
        return jsonify({'error': 'inventory, productionBook, and journal must be arrays'}), 400

    state_record = SystemState.query.first()
    if not state_record:
        state_record = SystemState(state_json=json.dumps(data))
        db.session.add(state_record)
    else:
        state_record.state_json = json.dumps(data)

    Inventory.query.delete()
    ProductionBook.query.delete()
    Journal.query.delete()

    seen_inv_ids = set()
    for idx, item in enumerate(inventory_items):
        if not isinstance(item, dict):
            continue
        raw_id = item.get('id')
        item_id = (str(raw_id).strip() if raw_id is not None else f'inv-{idx}')[:100]
        if not item_id or item_id in seen_inv_ids:
            continue
        seen_inv_ids.add(item_id)
        item_name = str(item.get('productName') or item.get('name') or 'Unknown').strip()[:100]
        qty = _safe_number(item.get('quantity'), min_val=-1e12, default=0.0)
        min_thresh = _safe_number(item.get('minimum_threshold'), min_val=0.0, default=1000.0)
        db.session.add(Inventory(
            id=item_id,
            item_name=item_name or 'Unknown',
            quantity=qty if qty is not None else 0.0,
            minimum_threshold=min_thresh if min_thresh is not None else 1000.0,
        ))

    seen_prod_ids = set()
    for idx, prod in enumerate(production_items):
        if not isinstance(prod, dict):
            continue
        raw_id = prod.get('id')
        prod_id = (str(raw_id).strip() if raw_id is not None else f'prod-{idx}')[:100]
        if not prod_id or prod_id in seen_prod_ids:
            continue
        seen_prod_ids.add(prod_id)
        total_in = _safe_number(
            prod.get('totalInputWeight') if prod.get('totalInputWeight') is not None else prod.get('totalInput'),
            min_val=0.0,
            default=0.0,
        )
        total_out = _safe_number(
            prod.get('totalOutputWeight') if prod.get('totalOutputWeight') is not None else prod.get('totalOutput'),
            min_val=0.0,
            default=0.0,
        )
        yield_pct = _safe_number(prod.get('yieldPercentage'), min_val=0.0, max_val=1000.0, default=0.0)
        db.session.add(ProductionBook(
            id=prod_id,
            date=str(prod.get('date') or '')[:50],
            total_input_weight=total_in if total_in is not None else 0.0,
            total_output_weight=total_out if total_out is not None else 0.0,
            yield_percentage=yield_pct if yield_pct is not None else 0.0,
        ))

    seen_jrn_ids = set()
    for idx, jrn in enumerate(journal_items):
        if not isinstance(jrn, dict):
            continue
        raw_id = jrn.get('id')
        jrn_id = (str(raw_id).strip() if raw_id is not None else f'jrn-{idx}')[:100]
        if not jrn_id or jrn_id in seen_jrn_ids:
            continue
        seen_jrn_ids.add(jrn_id)
        db.session.add(Journal(
            id=jrn_id,
            date=str(jrn.get('date') or '')[:50],
            description=str(jrn.get('description') or '')[:255],
        ))

    db.session.commit()
    return jsonify({'success': True})


# ==========================================
# BRAND VISUAL SETTINGS (Public GET, Admin/Manager POST)
# ==========================================
@routes_bp.route('/api/brand-images', methods=['GET'])
def get_brand_images():
    record = BrandSettings.query.first()
    if not record or not record.images_json:
        return jsonify({})
    try:
        parsed = json.loads(record.images_json)
        if isinstance(parsed, dict):
            sanitized = {
                k: v.strip()
                for k, v in parsed.items()
                if k in ALLOWED_BRAND_IMAGE_KEYS and _is_valid_image_src(v)
            }
            return jsonify(sanitized)
    except Exception:
        pass
    return jsonify({})


@routes_bp.route('/api/brand-images', methods=['POST'])
@role_required('admin', 'manager')
def save_brand_images():
    payload = _get_json_dict()
    if payload is None:
        return jsonify({'error': 'Invalid JSON payload'}), 400

    raw_images = payload.get('images') if isinstance(payload.get('images'), dict) else payload
    if not isinstance(raw_images, dict):
        return jsonify({'error': 'images object is required'}), 400

    sanitized = {}
    for key, value in raw_images.items():
        if key not in ALLOWED_BRAND_IMAGE_KEYS:
            continue
        if not _is_valid_image_src(value):
            return jsonify({'error': f'Invalid or oversized image source for {key}'}), 400
        sanitized[key] = value.strip()

    serialized = json.dumps(sanitized)
    if len(serialized.encode('utf-8')) > 3_500_000:
        return jsonify({'error': 'Total payload gambar melebihi batas maksimum 3.5 MB'}), 413

    record = BrandSettings.query.first()
    if not record:
        record = BrandSettings(images_json=serialized)
        db.session.add(record)
    else:
        record.images_json = serialized

    db.session.commit()
    return jsonify({'success': True, 'images': sanitized})


# ==========================================
# WEIGHBRIDGE AI AUTOMATION (Gemini Powered)
# ==========================================
@routes_bp.route('/api/webhooks/weighbridge', methods=['POST'])
@require_api_key
def weighbridge_webhook():
    data = _get_json_dict()
    if data is None:
        return jsonify({'success': False, 'error': 'Invalid JSON payload'}), 400

    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        db.session.add(AILog(action="Weighbridge Error", details="Gemini API Key missing."))
        db.session.commit()
        return jsonify({'success': False, 'error': 'API Key not configured'}), 500

    try:
        net_weight = _safe_number(data.get('net'), min_val=0.0, default=0.0)
        if net_weight is None:
            return jsonify({'success': False, 'error': 'Nilai net weight tidak valid'}), 400

        if net_weight <= 0:
            log = AILog(
                action="Weighbridge Plate Logged (Pending Weight)",
                details=f"Payload received with net_weight={net_weight}kg: {json.dumps(data)}"
            )
            db.session.add(log)
            db.session.commit()
            return jsonify({'success': True, 'action_taken': log.action, 'details': log.details}), 202

        prompt = f"""You are the RiceFlow Automated Parsing AI.
A truck has just weighed in. Payload: {json.dumps(data)}

Determine if this is a Purchase of Gabah from a Supplier, or a Sale of Beras to a Customer.
Return a pure JSON object (no markdown, no backticks) with:
{{
  "transaction_type": "Purchase" or "Sale",
  "party_name": "Name of supplier or customer",
  "item_name": "Gabah" or "Beras Premium",
  "net_weight_kg": {net_weight},
  "estimated_price_per_kg": 7000
}}
"""

        gemini_url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
        payload = {"contents": [{"parts": [{"text": prompt}]}]}

        response = requests.post(
            gemini_url,
            json=payload,
            headers={'Content-Type': 'application/json', 'x-goog-api-key': api_key},
            timeout=15
        )
        if response.status_code != 200:
            log = AILog(action="Gemini API Error", details=str(response.text))
            db.session.add(log)
            db.session.commit()
            return jsonify({'success': False, 'error': 'Gemini Failed'}), 502

        ai_text = response.json()['candidates'][0]['content']['parts'][0]['text']
        cleaned = ai_text.strip().removeprefix('```json').removeprefix('```').removesuffix('```').strip()
        parsed = json.loads(cleaned)
        if not isinstance(parsed, dict):
            raise ValueError('AI response must be a JSON object')

        tx_type = parsed.get('transaction_type')
        qty = _safe_number(parsed.get('net_weight_kg'), min_val=0.0001, default=net_weight)
        price = _safe_number(parsed.get('estimated_price_per_kg'), min_val=0.0, default=0.0)
        if qty is None or price is None:
            log = AILog(
                action="Weighbridge Invalid AI Numbers",
                details=f"Invalid qty/price in AI response: {cleaned[:500]}"
            )
            db.session.add(log)
            db.session.commit()
            return jsonify({'success': False, 'error': 'Invalid numeric values from AI parser'}), 422

        total = round(qty * price, 2)
        party_name = str(parsed.get('party_name') or 'Unknown').strip()[:100] or 'Unknown'

        if tx_type == 'Purchase':
            item_name = str(parsed.get('item_name') or 'Gabah').strip()[:100] or 'Gabah'
            record = Purchase(
                supplier_name=party_name,
                item_name=item_name,
                qty_kg=qty,
                price_per_kg=price,
                total_amount=total,
                payment_status='DP'
            )
            db.session.add(record)
            log = AILog(
                action="Automated Purchase Saved",
                details=f"Supplier: {record.supplier_name}, Qty: {record.qty_kg}kg, Total: Rp{total:,.0f}"
            )
        elif tx_type == 'Sale':
            brand_name = str(parsed.get('item_name') or 'Beras Premium').strip()[:100] or 'Beras Premium'
            record = Sale(
                customer_name=party_name,
                brand_name=brand_name,
                total_kg=qty,
                price_per_kg=price,
                total_amount=total,
                payment_status='Piutang'
            )
            db.session.add(record)
            log = AILog(
                action="Automated Sale Saved",
                details=f"Customer: {record.customer_name}, Qty: {record.total_kg}kg, Total: Rp{total:,.0f}"
            )
        else:
            log = AILog(
                action="Weighbridge Unclassified",
                details=f"AI returned unsupported transaction_type='{tx_type}' for payload: {json.dumps(data)}"
            )
            db.session.add(log)
            db.session.commit()
            return jsonify({'success': False, 'error': 'Unclassified transaction_type'}), 422

        db.session.add(log)
        db.session.commit()
        return jsonify({'success': True, 'action_taken': log.action, 'details': log.details})

    except Exception as e:
        db.session.rollback()
        log = AILog(action="System Error", details=str(e))
        db.session.add(log)
        db.session.commit()
        return jsonify({'success': False, 'error': 'Gagal memproses data timbangan.'}), 500


# ==========================================
# PHASE 2: CORE FINANCIAL ERP ROUTES
# ==========================================
@routes_bp.route('/api/finance/purchases', methods=['GET', 'POST'])
@role_required('admin', 'manager', 'kasir', 'operator')
def handle_purchases():
    if request.method == 'POST':
        data = _get_json_dict()
        if data is None:
            return jsonify({'error': 'Invalid JSON payload'}), 400
        raw_supplier = data.get('supplier_name')
        supplier_name = raw_supplier.strip() if isinstance(raw_supplier, str) else ''
        if not supplier_name or len(supplier_name) > 100:
            return jsonify({'error': 'supplier_name wajib diisi (maks 100 karakter)'}), 400
        try:
            due_date = _parse_date(data.get('due_date'))
        except ValueError:
            return jsonify({'error': 'Invalid due_date format (expected YYYY-MM-DD)'}), 400

        qty_kg = _safe_number(data.get('qty_kg'), min_val=0.0001, default=None)
        price_per_kg = _safe_number(data.get('price_per_kg'), min_val=0.0, default=0.0)
        dpp = _safe_number(data.get('dpp'), min_val=0.0, default=0.0)
        ppn = _safe_number(data.get('ppn'), min_val=0.0, default=0.0)
        if qty_kg is None or price_per_kg is None or dpp is None or ppn is None:
            return jsonify({'error': 'Nilai qty_kg, price_per_kg, dpp, atau ppn tidak valid'}), 400

        computed_total = round(qty_kg * price_per_kg, 2)
        total_amount = _safe_number(data.get('total_amount'), min_val=0.0, default=computed_total)
        if total_amount is None:
            return jsonify({'error': 'Nilai total_amount tidak valid'}), 400
        if computed_total > 0 and total_amount <= 0:
            total_amount = computed_total

        purchase = Purchase(
            supplier_name=supplier_name,
            item_name=str(data.get('item_name') or 'Gabah')[:100],
            qty_kg=qty_kg,
            price_per_kg=price_per_kg,
            dpp=dpp,
            ppn=ppn,
            total_amount=total_amount,
            payment_status=str(data.get('payment_status') or 'DP')[:50],
            check_number=str(data.get('check_number') or '')[:50],
            due_date=due_date
        )
        db.session.add(purchase)
        db.session.commit()
        return jsonify({'success': True, 'purchase': purchase.to_dict()}), 201

    if _get_current_role() not in {'admin', 'manager', 'kasir'}:
        return jsonify({'error': 'Forbidden: insufficient role'}), 403

    purchases = Purchase.query.order_by(Purchase.date.desc()).all()
    return jsonify([p.to_dict() for p in purchases])


@routes_bp.route('/api/finance/sales', methods=['GET', 'POST'])
@role_required('admin', 'manager', 'kasir')
def handle_sales():
    if request.method == 'POST':
        data = _get_json_dict()
        if data is None:
            return jsonify({'error': 'Invalid JSON payload'}), 400
        raw_customer = data.get('customer_name')
        customer_name = raw_customer.strip() if isinstance(raw_customer, str) else ''
        if not customer_name or len(customer_name) > 100:
            return jsonify({'error': 'customer_name wajib diisi (maks 100 karakter)'}), 400
        try:
            due_date = _parse_date(data.get('due_date'))
        except ValueError:
            return jsonify({'error': 'Invalid due_date format (expected YYYY-MM-DD)'}), 400

        qty_zak_num = _safe_number(data.get('qty_zak'), min_val=1.0, default=None)
        kg_per_zak = _safe_number(data.get('kg_per_zak'), min_val=0.1, default=25.0)
        price_per_kg = _safe_number(data.get('price_per_kg'), min_val=0.0, default=0.0)
        dpp = _safe_number(data.get('dpp'), min_val=0.0, default=0.0)
        ppn = _safe_number(data.get('ppn'), min_val=0.0, default=0.0)
        if qty_zak_num is None or kg_per_zak is None or price_per_kg is None or dpp is None or ppn is None:
            return jsonify({'error': 'Nilai qty_zak, kg_per_zak, atau harga tidak valid'}), 400

        qty_zak = int(qty_zak_num)
        total_kg = _safe_number(data.get('total_kg'), min_val=0.1, default=qty_zak * kg_per_zak)
        if total_kg is None:
            return jsonify({'error': 'Nilai total_kg tidak valid'}), 400
        total_amount = _safe_number(
            data.get('total_amount'),
            min_val=0.0,
            default=round(total_kg * price_per_kg, 2),
        )
        if total_amount is None:
            return jsonify({'error': 'Nilai total_amount tidak valid'}), 400

        sale = Sale(
            customer_name=customer_name,
            brand_name=str(data.get('brand_name') or 'Beras Busur')[:100],
            qty_zak=qty_zak,
            kg_per_zak=kg_per_zak,
            total_kg=total_kg,
            price_per_kg=price_per_kg,
            dpp=dpp,
            ppn=ppn,
            total_amount=total_amount,
            payment_status=str(data.get('payment_status') or 'Piutang')[:50],
            check_number=str(data.get('check_number') or '')[:50],
            due_date=due_date
        )
        db.session.add(sale)
        db.session.commit()
        return jsonify({'success': True, 'sale': sale.to_dict()}), 201

    sales = Sale.query.order_by(Sale.date.desc()).all()
    return jsonify([s.to_dict() for s in sales])


@routes_bp.route('/api/finance/expenses', methods=['GET', 'POST'])
@role_required('admin', 'manager', 'kasir', 'operator')
def handle_expenses():
    if request.method == 'POST':
        data = _get_json_dict()
        if data is None:
            return jsonify({'error': 'Invalid JSON payload'}), 400
        raw_desc = data.get('description')
        description = raw_desc.strip() if isinstance(raw_desc, str) else ''
        if not description or len(description) > 255:
            return jsonify({'error': 'description wajib diisi (maks 255 karakter)'}), 400
        amount = _safe_number(data.get('amount'), min_val=0.01, default=None)
        if amount is None:
            return jsonify({'error': 'Nominal pengeluaran harus lebih besar dari 0'}), 400
        expense = Expense(
            category=str(data.get('category') or 'Lain-lain')[:100],
            description=description,
            payment_type=str(data.get('payment_type') or 'Tunai')[:50],
            amount=amount
        )
        db.session.add(expense)
        db.session.commit()
        return jsonify({'success': True, 'expense': expense.to_dict()}), 201

    if _get_current_role() not in {'admin', 'manager', 'kasir'}:
        return jsonify({'error': 'Forbidden: insufficient role'}), 403

    expenses = Expense.query.order_by(Expense.date.desc()).all()
    return jsonify([e.to_dict() for e in expenses])


@routes_bp.route('/api/finance/export/laba-rugi', methods=['GET'])
@role_required('admin', 'manager', 'kasir')
def export_laba_rugi():
    sales = Sale.query.all()
    purchases = Purchase.query.all()
    expenses = Expense.query.all()

    total_pendapatan = sum((s.total_amount or 0) for s in sales)

    pembelian_beras_gabah = 0.0
    pembelian_kemasan = 0.0
    for p in purchases:
        amt = float(p.total_amount or 0)
        name = (p.item_name or '').lower()
        if 'kemasan' in name or 'karung' in name or ('zak' in name and 'beras' not in name and 'gabah' not in name):
            pembelian_kemasan += amt
        elif 'gabah' in name or 'beras' in name:
            pembelian_beras_gabah += amt
        else:
            pembelian_beras_gabah += amt

    ongkos_kuli = 0.0
    ongkos_truk = 0.0
    biaya_utilitas = 0.0
    biaya_operasional = 0.0
    for e in expenses:
        amt = float(e.amount or 0)
        cat = (e.category or '').lower()
        if 'kuli' in cat:
            ongkos_kuli += amt
        elif 'truk' in cat:
            ongkos_truk += amt
        elif 'pln' in cat or 'pdam' in cat:
            biaya_utilitas += amt
        else:
            biaya_operasional += amt

    total_hpp = pembelian_beras_gabah + pembelian_kemasan + ongkos_kuli + ongkos_truk + biaya_utilitas
    laba_bruto = total_pendapatan - total_hpp
    laba_bersih = laba_bruto - biaya_operasional

    data = {
        'Kategori': [
            'PENDAPATAN',
            'Peredaran Bruto Usaha',
            '',
            'HARGA POKOK PENJUALAN (HPP)',
            'Pembelian Beras / Gabah',
            'Pembelian Kemasan',
            'Ongkos Kuli',
            'Ongkos Truk',
            'Biaya Utilitas (PLN/PDAM)',
            'Total HPP',
            '',
            'LABA BRUTO USAHA',
            '',
            'BIAYA & ADMINISTRASI',
            'Biaya Operasional Lainnya',
            '',
            'LABA BERSIH SEBELUM PAJAK'
        ],
        'Jumlah (Rp)': [
            '',
            total_pendapatan,
            '',
            '',
            pembelian_beras_gabah,
            pembelian_kemasan,
            ongkos_kuli,
            ongkos_truk,
            biaya_utilitas,
            total_hpp,
            '',
            laba_bruto,
            '',
            '',
            biaya_operasional,
            '',
            laba_bersih
        ]
    }

    df = pd.DataFrame(data)
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, index=False, sheet_name='Laba Rugi CoreTax')
    output.seek(0)

    return send_file(
        output,
        download_name='Laporan_Laba_Rugi_CoreTax.xlsx',
        as_attachment=True,
        mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )


# ==========================================
# PHASE 3: PAYMENT MANAGEMENT & REORDER
# ==========================================
@routes_bp.route('/api/finance/purchases/<int:id>/pay', methods=['POST'])
@role_required('admin', 'manager', 'kasir')
def mark_purchase_paid(id):
    purchase = Purchase.query.get_or_404(id)
    purchase.payment_status = 'Lunas'
    purchase.paid_at = datetime.datetime.utcnow()
    log = AILog(
        action="Payment Marked as Lunas",
        details=f"Supplier: {purchase.supplier_name} | Amount: {purchase.total_amount} | Check: {purchase.check_number}"
    )
    db.session.add(log)
    db.session.commit()
    return jsonify({'success': True, 'purchase': purchase.to_dict()})


@routes_bp.route('/api/finance/purchases/<int:id>/due-date', methods=['POST'])
@role_required('admin', 'manager', 'kasir')
def set_due_date(id):
    purchase = Purchase.query.get_or_404(id)
    data = _get_json_dict()
    if data is None:
        return jsonify({'error': 'Invalid JSON payload'}), 400
    due_date_str = data.get('due_date')
    if not due_date_str:
        return jsonify({'error': 'due_date is required'}), 400
    try:
        purchase.due_date = _parse_date(due_date_str)
    except ValueError:
        return jsonify({'error': 'Invalid due_date format'}), 400
    db.session.commit()
    return jsonify({'success': True, 'purchase': purchase.to_dict()})


@routes_bp.route('/api/finance/payments/pending', methods=['GET'])
@role_required('admin', 'manager', 'kasir')
def get_pending_payments():
    pending = Purchase.query.filter(Purchase.payment_status != 'Lunas').order_by(Purchase.due_date.asc()).all()
    now = datetime.datetime.utcnow()
    result = []
    for p in pending:
        d = p.to_dict()
        if p.due_date:
            delta = (p.due_date.date() - now.date()).days
            d['days_until_due'] = delta
            d['is_overdue'] = delta < 0
            d['is_urgent'] = 0 <= delta <= 1
        else:
            d['days_until_due'] = None
            d['is_overdue'] = False
            d['is_urgent'] = False
        result.append(d)
    return jsonify(result)


@routes_bp.route('/api/finance/reorder-suggestions', methods=['GET'])
@role_required('admin', 'manager', 'kasir')
def get_reorder_suggestions():
    low_stock = Inventory.query.filter(Inventory.quantity < Inventory.minimum_threshold).all()
    suggestions = []
    for item in low_stock:
        recent_purchase = Purchase.query.filter(
            Purchase.item_name.ilike(f'%{item.item_name}%')
        ).order_by(Purchase.date.desc()).first()
        suggestions.append({
            'item_id': item.id,
            'item_name': item.item_name,
            'current_qty': item.quantity,
            'minimum_threshold': item.minimum_threshold,
            'shortage': item.minimum_threshold - item.quantity,
            'last_supplier': recent_purchase.supplier_name if recent_purchase else 'Tidak diketahui',
            'last_price_per_kg': recent_purchase.price_per_kg if recent_purchase else 0,
        })
    return jsonify(suggestions)


# ==========================================
# PHASE 4: AI ASSISTANT (Gemini Integration)
# ==========================================
@routes_bp.route('/api/ai/ask', methods=['POST'])
@jwt_required()
def ask_ai():
    data = _get_json_dict()
    if data is None:
        return jsonify({'error': 'Invalid JSON payload'}), 400
    raw_query = data.get('query')
    user_query = raw_query.strip() if isinstance(raw_query, str) else ''
    if not user_query:
        return jsonify({'error': 'No query provided'}), 400
    if len(user_query) > 2000:
        return jsonify({'error': 'Pertanyaan terlalu panjang (maksimal 2000 karakter).'}), 400

    api_key = os.environ.get('GEMINI_API_KEY')
    if not api_key:
        return jsonify({'error': 'Gemini API Key not configured on server'}), 500

    user_role = _get_current_role()
    can_view_finance = user_role in {'admin', 'manager', 'kasir'}

    inventory = Inventory.query.all()
    context = "System Data for RiceFlow ERP:\n"
    context += f"Inventory Items: {len(inventory)}\n"
    for item in inventory:
        context += f"- {item.item_name}: {item.quantity} kg (Min: {item.minimum_threshold})\n"

    if can_view_finance:
        sales = Sale.query.all()
        purchases = Purchase.query.all()
        pending = Purchase.query.filter(Purchase.payment_status != 'Lunas').all()

        total_sales = sum(s.total_amount for s in sales if s.total_amount)
        total_purchases = sum(p.total_amount for p in purchases if p.total_amount)
        total_unpaid = sum(p.total_amount for p in pending if p.total_amount)

        context += (
            f"\nFinancials:\n"
            f"- Total Sales: Rp {total_sales:,.0f}\n"
            f"- Total Purchases: Rp {total_purchases:,.0f}\n"
            f"- Total Unpaid Debt (Tagihan): Rp {total_unpaid:,.0f}\n"
        )
    else:
        recent_prod = ProductionBook.query.order_by(ProductionBook.date.desc()).limit(5).all()
        context += f"\nRecent Production Batches: {len(recent_prod)}\n"
        for batch in recent_prod:
            context += (
                f"- {batch.date or '-'}: Input {batch.total_input_weight or 0} kg -> "
                f"Output {batch.total_output_weight or 0} kg (Yield {(batch.yield_percentage or 0):.1f}%)\n"
            )
        context += "\nNote: Financial figures are restricted to Admin, Manager, and Kasir roles.\n"

    prompt = (
        "You are the RiceFlow ERP AI Assistant. Be concise, helpful, and use markdown formatting. "
        f"Use the following live data to answer the user's question:\n\n{context}\n\nUser Question: {user_query}"
    )

    gemini_url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
    payload = {"contents": [{"parts": [{"text": prompt}]}]}

    try:
        response = requests.post(
            gemini_url,
            json=payload,
            headers={'Content-Type': 'application/json', 'x-goog-api-key': api_key},
            timeout=15
        )
        if response.status_code != 200:
            return jsonify({'error': 'Layanan AI sedang tidak tersedia.'}), 502
        resp_data = response.json()
        ai_text = resp_data['candidates'][0]['content']['parts'][0]['text']
        db.session.add(AILog(action="Ask RiceFlow AI", details=f"Q: {user_query[:200]} | A: {ai_text[:50]}..."))
        db.session.commit()
        return jsonify({'success': True, 'answer': ai_text})
    except Exception:
        db.session.rollback()
        return jsonify({'error': 'Gagal menghubungi layanan AI. Coba lagi nanti.'}), 500


# ==========================================
# USER MANAGEMENT (Admin Only)
# ==========================================
@routes_bp.route('/api/auth/users', methods=['GET', 'POST'])
@role_required('admin')
def handle_users():
    if request.method == 'POST':
        data = _get_json_dict()
        if data is None:
            return jsonify({'error': 'Invalid JSON payload'}), 400
        raw_username = data.get('username')
        raw_password = data.get('password')
        raw_role = data.get('role', 'operator')
        if not isinstance(raw_username, str) or not isinstance(raw_password, str) or not isinstance(raw_role, str):
            return jsonify({'error': 'Format username, password, atau role tidak valid.'}), 400

        username = raw_username.strip()
        password = raw_password
        role = (raw_role or 'operator').strip().lower()

        if len(username) < 3 or len(username) > 50:
            return jsonify({'error': 'Username harus 3–50 karakter.'}), 400
        if len(password) < 8:
            return jsonify({'error': 'Password minimal 8 karakter.'}), 400
        if role not in VALID_ROLES:
            return jsonify({'error': f'Invalid role. Must be one of: {VALID_ROLES}'}), 400
        if User.query.filter(db.func.lower(User.username) == username.lower()).first():
            return jsonify({'error': 'Username already exists'}), 409

        user = User(username=username, role=role)
        user.set_password(password)
        db.session.add(user)
        db.session.commit()
        return jsonify({'success': True, 'id': user.id, 'username': user.username, 'role': user.role}), 201

    users = User.query.all()
    return jsonify([{'id': u.id, 'username': u.username, 'role': (u.role or '').lower()} for u in users])


@routes_bp.route('/api/auth/users/<int:id>/role', methods=['PUT'])
@role_required('admin')
def update_user_role(id):
    user = User.query.get_or_404(id)
    data = _get_json_dict()
    if data is None:
        return jsonify({'error': 'Invalid JSON payload'}), 400
    raw_role = data.get('role')
    if not isinstance(raw_role, str):
        return jsonify({'error': f'Invalid role. Must be one of: {VALID_ROLES}'}), 400
    new_role = raw_role.strip().lower()
    if new_role not in VALID_ROLES:
        return jsonify({'error': f'Invalid role. Must be one of: {VALID_ROLES}'}), 400

    if (user.role or '').lower() == 'admin' and new_role != 'admin':
        admin_count = User.query.filter(db.func.lower(User.role) == 'admin').count()
        if admin_count <= 1:
            return jsonify({'error': 'Tidak dapat menurunkan peran admin terakhir di sistem.'}), 400

    user.role = new_role
    db.session.commit()
    return jsonify({'success': True, 'id': user.id, 'username': user.username, 'role': user.role})
