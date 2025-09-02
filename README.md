# PLP-Food-market-App

The Farmstead: A Local Food Marketplace
Motto: "Fresh connections, local flavors."

Project Overview
The Farmstead is a local food marketplace designed to connect farmers directly with customers. Farmers can manage their product inventory and share news, while customers can browse and purchase fresh, local produce and leave reviews. The application is built as a single-page web app with a Python backend and an HTML/JavaScript frontend.

Features
User Authentication: Secure login and registration for two distinct user roles: Customers and Farmers.

Farmer Dashboard: Farmers can add new products, manage their listings, and view all their items in a clean, tiled format.

Customer Marketplace: Customers can browse a catalog of available products, view product details, add items to a shopping cart, and check out.

Product Reviews: Customers can rate and review products, providing valuable feedback for the farming community.

Dynamic Content: A simple news feed is included on both dashboards to keep users informed.

Responsive Design: The application's user interface is designed to be fully functional and aesthetically pleasing on both desktop and mobile devices.

How to Run the Project
This project consists of two main parts: a backend server (Python) and a frontend webpage (HTML).

1. Set Up the Backend Server
The backend is built with Python and the Flask framework. You will need to install the required libraries.

Install Python: Make sure you have Python 3.8 or a newer version installed on your system.

Install Dependencies: Open your terminal or command prompt and run the following command to install the necessary Python packages:

pip install Flask Flask-Cors

Run the Server: Navigate to the directory containing your app.py file and start the server:

python app.py

The server will begin running locally at http://127.0.0.1:5000. It will automatically create a farm_app.db file to store all data.

2. Launch the Frontend
The frontend is a single HTML file that connects to the backend server you just started.

Open the File: Simply open the index.html file in your web browser. You can do this by double-clicking the file or by dragging it into your browser window.

The app should load and connect to the backend server. You are now ready to start using the marketplace!
