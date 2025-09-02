from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import sqlite3
import hashlib
import random
import json
from datetime import datetime
import os
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app) # This enables CORS for all routes

DATABASE_PATH = 'farm_app.db'
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def get_db_connection():
    """Establishes a connection to the SQLite database."""
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row # Allows access to columns by name
    return conn

def create_tables():
    """
    Creates the necessary database tables and the uploads folder if they don't exist.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL
        )
    ''')
    
    # Create products table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            image_url TEXT,
            price REAL NOT NULL,
            farmer_id TEXT NOT NULL,
            is_out_of_stock INTEGER DEFAULT 0,
            FOREIGN KEY (farmer_id) REFERENCES users(id)
        )
    ''')
    
    # Create reviews table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            rating INTEGER NOT NULL,
            comment TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            FOREIGN KEY (product_id) REFERENCES products(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    ''')
    
    conn.commit()
    conn.close()
    
    # Create the upload folder if it doesn't exist
    if not os.path.exists(UPLOAD_FOLDER):
        os.makedirs(UPLOAD_FOLDER)
        print(f"Created upload directory: {UPLOAD_FOLDER}")
    
    print("Database tables created or verified.")

# Function to hash passwords securely
def hash_password(password):
    return hashlib.sha256(password.encode('utf-8')).hexdigest()

# Call the function to create tables when the application starts
create_tables()

# API Endpoints
@app.route('/api/register', methods=['POST'])
def register():
    """Handles user registration."""
    data = request.json
    username = data.get('username')
    password = data.get('password')
    role = data.get('role')

    if not all([username, password, role]):
        return jsonify({"message": "Username, password, and role are required."}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Check if user already exists
        cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
        existing_user = cursor.fetchone()
        if existing_user:
            return jsonify({"message": "Username already exists."}), 409
            
        hashed_password = hash_password(password)
        user_id = hashlib.sha256((username + str(random.random())).encode('utf-8')).hexdigest()
        
        cursor.execute("INSERT INTO users (id, username, password, role) VALUES (?, ?, ?, ?)",
                       (user_id, username, hashed_password, role))
        conn.commit()
        print(f"Registered new {role} user: {username}")
        return jsonify({"message": "User registered successfully."}), 201
    except sqlite3.Error as e:
        print(f"Database error during registration: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/api/auth', methods=['POST'])
def authenticate():
    """Handles user authentication."""
    data = request.json
    username = data.get('username')
    password = data.get('password')

    if not all([username, password]):
        return jsonify({"message": "Username and password are required."}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
        user = cursor.fetchone()
        
        if user and hash_password(password) == user['password']:
            print(f"Authenticated user: {username} ({user['role']})")
            return jsonify({
                "message": "Authentication successful.",
                "userId": user['id'],
                "role": user['role']
            }), 200
        else:
            print(f"Authentication failed for user: {username}")
            return jsonify({"message": "Invalid username or password."}), 401
    except sqlite3.Error as e:
        print(f"Database error during authentication: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/api/products', methods=['GET'])
def get_products():
    """Fetches all products, including average ratings and farmer names."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # Subquery to calculate average rating and review count for each product
        cursor.execute('''
            SELECT
                p.*,
                u.username AS farmer_name,
                COALESCE(AVG(r.rating), 0) AS average_rating,
                COUNT(r.rating) AS review_count
            FROM products p
            LEFT JOIN reviews r ON p.id = r.product_id
            JOIN users u ON p.farmer_id = u.id
            GROUP BY p.id
        ''')
        products = cursor.fetchall()
        
        products_list = [dict(product) for product in products]
        return jsonify(products_list), 200
    except sqlite3.Error as e:
        print(f"Database error getting products: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/api/products/add', methods=['POST'])
def add_product():
    """Adds a new product (for a farmer), supporting image uploads."""
    name = request.form.get('name')
    category = request.form.get('category')
    description = request.form.get('description')
    price = request.form.get('price')
    farmer_id = request.form.get('farmerId')
    
    # Handle image upload
    image_url = None
    if 'image' in request.files:
        image_file = request.files['image']
        if image_file and allowed_file(image_file.filename):
            filename = secure_filename(image_file.filename)
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            image_file.save(file_path)
            image_url = f"/uploads/{filename}"
    
    # Fallback to a URL if no file was uploaded, or if the user provides a URL
    if image_url is None:
        image_url = request.form.get('image_url')

    if not all([name, category, description, price, farmer_id]):
        return jsonify({"message": "All product fields are required."}), 400
        
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        product_id = hashlib.sha256((name + farmer_id + str(random.random())).encode('utf-8')).hexdigest()
        cursor.execute("INSERT INTO products (id, name, category, description, image_url, price, farmer_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                       (product_id, name, category, description, image_url, price, farmer_id))
        conn.commit()
        return jsonify({"message": "Product added successfully.", "productId": product_id}), 201
    except sqlite3.Error as e:
        print(f"Database error adding product: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    """Serves uploaded files from the uploads folder."""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/api/products/<product_id>/toggle-stock', methods=['PUT'])
def toggle_stock(product_id):
    """Toggles a product's stock status."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute("SELECT is_out_of_stock FROM products WHERE id = ?", (product_id,))
        product = cursor.fetchone()
        if not product:
            return jsonify({"message": "Product not found."}), 404
        
        new_status = 1 if product['is_out_of_stock'] == 0 else 0
        cursor.execute("UPDATE products SET is_out_of_stock = ? WHERE id = ?", (new_status, product_id))
        conn.commit()
        
        status_text = "Out of Stock" if new_status == 1 else "In Stock"
        return jsonify({"message": f"Product status updated to {status_text}."}), 200
    except sqlite3.Error as e:
        print(f"Database error toggling stock: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/api/reviews/add', methods=['POST'])
def add_review():
    """Adds a new review for a product."""
    data = request.json
    product_id = data.get('productId')
    user_id = data.get('userId')
    rating = data.get('rating')
    comment = data.get('comment')
    
    if not all([product_id, user_id, rating, comment]):
        return jsonify({"message": "All review fields are required."}), 400

    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        timestamp = datetime.now().isoformat()
        cursor.execute("INSERT INTO reviews (product_id, user_id, rating, comment, timestamp) VALUES (?, ?, ?, ?, ?)",
                       (product_id, user_id, rating, comment, timestamp))
        conn.commit()
        return jsonify({"message": "Review added successfully."}), 201
    except sqlite3.Error as e:
        print(f"Database error adding review: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/api/reviews/<product_id>', methods=['GET'])
def get_reviews(product_id):
    """Fetches all reviews for a specific product, including username."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            SELECT r.*, u.username
            FROM reviews r
            JOIN users u ON r.user_id = u.id
            WHERE r.product_id = ?
        ''', (product_id,))
        reviews = cursor.fetchall()
        
        reviews_list = [dict(review) for review in reviews]
        return jsonify(reviews_list), 200
    except sqlite3.Error as e:
        print(f"Database error getting reviews: {e}")
        return jsonify({"message": "A database error occurred."}), 500
    finally:
        conn.close()

@app.route('/api/news', methods=['GET'])
def get_news():
    """Provides a list of mock agri-news articles."""
    news_items = [
        {"title": "Global Grain Prices Expected to Rise", "content": "The latest forecast suggests a significant increase in global grain prices due to recent weather patterns.", "source": "Agri-Analytic Group"},
        {"title": "New Farming Technology Boosts Crop Yields", "content": "A new automated irrigation system has shown promising results in trials, increasing crop yields by up to 20%.", "source": "FarmTech Today"},
        {"title": "Local Farmers' Market Sees Record Turnout", "content": "Community support for local produce has reached an all-time high, with last weekend's market being the busiest on record.", "source": "Community Times"}
    ]
    return jsonify(news_items), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000)
