from flask import Flask, request, jsonify, render_template, session
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime
import requests

app = Flask(__name__)
app.config['SECRET_KEY'] = 'localfix-madurai-2026'
app.config['SQLALCHEMY_DATABASE_URI'] = 'mysql+pymysql://root:@localhost:3306/local_services?charset=utf8mb4'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# 🔥 PASTE YOUR FREE Fast2SMS API KEY HERE
FAST2SMS_API_KEY = "PASTE_YOUR_FREE_API_KEY_HERE"

# Models
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    email = db.Column(db.String(100), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    user_type = db.Column(db.Enum('provider', 'customer'), nullable=False)
    phone = db.Column(db.String(15))
    location = db.Column(db.String(100))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    services = db.relationship('Service', backref='provider', lazy=True)

class Service(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    provider_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    price = db.Column(db.Float)
    location = db.Column(db.String(100))

class Booking(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    service_id = db.Column(db.Integer, db.ForeignKey('service.id'), nullable=False)
    booking_date = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.Enum('pending', 'confirmed', 'completed'), default='pending')

# 🔥 REAL SMS FUNCTION
def send_sms(provider_phone, customer_name, service_title):
    if FAST2SMS_API_KEY == "PASTE_YOUR_FREE_API_KEY_HERE":
        print(f"⚠️ Fast2SMS signup: https://www.fast2sms.com/signup")
        print(f"📱 Demo: {provider_phone} - {customer_name} booked '{service_title}'")
        return
    
    url = "https://www.fast2sms.com/dev/bulkV2"
    payload = {
        "authorization": FAST2SMS_API_KEY,
        "sender_id": "FSTSMS",
        "message": f"🚨 LocalFix BOOKING!\n{customer_name} booked '{service_title}'\nCall now!",
        "numbers": provider_phone,
        "route": "p",
        "language": "unicode"
    }
    
    try:
        response = requests.post(url, data=payload)
        result = response.json()
        print(f"✅ SMS Status: {result}")
    except Exception as e:
        print(f"❌ SMS Error: {e}")

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/register', methods=['POST'])
def register():
    try:
        data = request.get_json()
        required = ['username', 'email', 'password', 'user_type', 'phone', 'location']
        
        for field in required:
            if not data.get(field):
                return jsonify({'success': False, 'message': f'{field} required'}), 400
        
        if User.query.filter_by(email=data['email']).first():
            return jsonify({'success': False, 'message': 'Email already exists'}), 409
        
        user = User(
            username=data['username'],
            email=data['email'],
            password=generate_password_hash(data['password']),
            user_type=data['user_type'],
            phone=data['phone'],
            location=data['location']
        )
        db.session.add(user)
        db.session.commit()
        print(f"✅ Registered: {data['email']}")
        return jsonify({'success': True})
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': 'Registration failed'}), 500

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(email=data['email']).first()
    if user and check_password_hash(user.password, data['password']):
        session['user_id'] = user.id
        session['user_type'] = user.user_type
        return jsonify({'success': True, 'user_type': user.user_type})
    return jsonify({'success': False, 'message': 'Invalid credentials'})

@app.route('/services')
def get_services():
    location = request.args.get('location', 'Madurai')
    services = db.session.query(Service, User).join(User).filter(
        Service.location.ilike(f'%{location}%')
    ).all()
    return jsonify([{
        'id': s.id, 'title': s.title, 'description': s.description or 'Quality service',
        'price': float(s.price or 0), 'location': s.location,
        'provider': {'name': u.username, 'phone': u.phone}
    } for s, u in services])

@app.route('/add_service', methods=['POST'])
def add_service():
    if 'user_id' not in session: return jsonify({'success': False}), 401
    data = request.get_json()
    service = Service(
        provider_id=session['user_id'],
        title=data['title'],
        description=data['description'],
        price=float(data['price']),
        location=data['location']
    )
    db.session.add(service)
    db.session.commit()
    return jsonify({'success': True})

@app.route('/book_service', methods=['POST'])
def book_service():
    if 'user_id' not in session: return jsonify({'success': False}), 401
    
    data = request.get_json()
    service_id = data['service_id']
    
    service = Service.query.get(service_id)
    provider = User.query.get(service.provider_id)
    customer = User.query.get(session['user_id'])
    
    booking = Booking(customer_id=session['user_id'], service_id=service_id)
    db.session.add(booking)
    db.session.commit()
    
    send_sms(provider.phone, customer.username, service.title)
    
    return jsonify({
        'success': True,
        'message': 'Booked! SMS sent to provider',
        'provider_phone': provider.phone
    })

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        print("🚀 LocalFix FULLY READY!")
    app.run(debug=True)
