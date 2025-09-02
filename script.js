// Utility function to show a modal message
function showModal(message) {
    const modal = document.getElementById('message-modal');
    const modalMessage = document.getElementById('modal-message');
    modalMessage.textContent = message;
    modal.classList.remove('hidden');
}

document.getElementById('modal-close-btn').addEventListener('click', () => {
    document.getElementById('message-modal').classList.add('hidden');
});

// --- State Management and API Interaction ---
let currentUser = null;
let cart = [];
let socket = null;
let unreadMessageCount = 0;

const contentDiv = document.getElementById('content');
const navProductsBtn = document.getElementById('nav-products');
const navFarmerDashboardBtn = document.getElementById('nav-farmer-dashboard');
const navCartBtn = document.getElementById('nav-cart');
const navProfileBtn = document.getElementById('nav-profile');
const navMessagesBtn = document.getElementById('nav-messages');
const navLogoutBtn = document.getElementById('nav-logout');
const navLoginBtn = document.getElementById('nav-login');
const cartCountSpan = document.getElementById('cart-count');
const messageBadgeSpan = document.getElementById('message-badge');

// API call helper function
async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
    };
    if (data) {
        options.body = JSON.stringify(data);
    }
    const response = await fetch(`http://127.0.0.1:5000/api/${endpoint}`, options);
    if (!response.ok) {
        throw new Error(`API call failed with status: ${response.status}`);
    }
    return await response.json();
}

function updateNav() {
    if (currentUser) {
        navLoginBtn.classList.add('hidden');
        navLogoutBtn.classList.remove('hidden');
        navProductsBtn.classList.remove('hidden');
        navCartBtn.classList.remove('hidden');
        navProfileBtn.classList.remove('hidden');
        navMessagesBtn.classList.remove('hidden');
        if (currentUser.role === 'farmer') {
            navFarmerDashboardBtn.classList.remove('hidden');
        } else {
            navFarmerDashboardBtn.classList.add('hidden');
        }
    } else {
        navLoginBtn.classList.remove('hidden');
        navLogoutBtn.classList.add('hidden');
        navProductsBtn.classList.add('hidden');
        navFarmerDashboardBtn.classList.add('hidden');
        navCartBtn.classList.add('hidden');
        navProfileBtn.classList.add('hidden');
        navMessagesBtn.classList.add('hidden');
    }
    cartCountSpan.textContent = cart.length;
    messageBadgeSpan.textContent = unreadMessageCount;
    if (unreadMessageCount > 0) {
        messageBadgeSpan.classList.remove('hidden');
    } else {
        messageBadgeSpan.classList.add('hidden');
    }
}

// --- View Rendering Functions ---
async function renderLoginSignup() {
    contentDiv.innerHTML = `
        <div class="bg-white rounded-xl shadow-md p-8 max-w-md mx-auto">
            <h2 class="text-2xl font-bold mb-6 text-center">Sign Up or Log In</h2>
            <form id="auth-form">
                <div class="mb-4">
                    <label for="username" class="block text-gray-700 font-semibold mb-2">Username</label>
                    <input type="text" id="username" name="username" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" required>
                </div>
                <div class="mb-4">
                    <label for="password" class="block text-gray-700 font-semibold mb-2">Password</label>
                    <input type="password" id="password" name="password" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" required>
                </div>
                <div class="mb-6">
                    <label for="role" class="block text-gray-700 font-semibold mb-2">I am a...</label>
                    <select id="role" name="role" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500">
                        <option value="customer">Customer</option>
                        <option value="farmer">Farmer</option>
                    </select>
                </div>
                <button type="submit" class="w-full bg-green-600 text-white font-bold py-2 px-4 rounded-lg shadow-md hover:bg-green-700 transition-colors">Sign Up / Log In</button>
            </form>
        </div>
    `;
    document.getElementById('auth-form').addEventListener('submit', handleAuth);
}

async function renderProducts(searchQuery = '') {
    const products = await apiCall(`products?search=${searchQuery}`);
    contentDiv.innerHTML = `
        <h2 class="text-3xl font-bold text-green-700 mb-6">Fresh Produce</h2>
        <div class="mb-6">
            <input type="text" id="product-search" placeholder="Search for products..." class="w-full px-4 py-2 rounded-lg border focus:outline-none focus:ring-2 focus:ring-green-500">
        </div>
        <div id="product-list" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            <!-- Products will be injected here -->
        </div>
    `;
    const productSearchInput = document.getElementById('product-search');
    productSearchInput.value = searchQuery;
    productSearchInput.addEventListener('input', (e) => renderProducts(e.target.value));

    const productList = document.getElementById('product-list');
    products.forEach(product => {
        const productCard = document.createElement('div');
        productCard.className = `bg-white rounded-xl shadow-md overflow-hidden p-4 flex flex-col items-center text-center ${!product.isStock ? 'opacity-50' : ''}`;
        
        const ratingHtml = product.avg_rating > 0
            ? `<div class="flex items-center text-yellow-500 mb-2">
                 <span class="text-lg font-bold mr-1">${product.avg_rating.toFixed(1)}</span>
                 <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 fill-current" viewBox="0 0 20 20"><path d="M10 15l-5.878 3.09 1.122-6.545L.489 7.41l6.545-.95L10 1l2.966 5.46 6.545.95-4.755 4.135 1.122 6.545L10 15z"/></svg>
                 <span class="text-gray-500 ml-1 text-sm">(${product.review_count})</span>
               </div>`
            : `<p class="text-gray-500 text-sm mb-2">No reviews yet</p>`;

        productCard.innerHTML = `
            <img src="${product.image}" alt="${product.name}" class="w-full h-48 object-cover rounded-md mb-4">
            <h3 class="text-xl font-semibold text-gray-800 mb-2">${product.name}</h3>
            ${ratingHtml}
            <p class="text-gray-600 mb-4 flex-grow">${product.description}</p>
            <div class="mt-auto">
                <p class="text-2xl font-bold text-green-600 mb-4">$${product.price.toFixed(2)}</p>
                <button data-id="${product.id}" class="view-details-btn bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors mr-2">View Details</button>
                ${product.isStock ?
                    `<button data-id="${product.id}" class="add-to-cart-btn bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors">Add to Cart</button>` :
                    `<span class="bg-red-500 text-white text-sm font-semibold px-4 py-2 rounded-lg">Out of Stock</span>`
                }
            </div>
        `;
        productList.appendChild(productCard);
    });

    document.querySelectorAll('.add-to-cart-btn').forEach(button => {
        button.addEventListener('click', handleAddToCart);
    });
    document.querySelectorAll('.view-details-btn').forEach(button => {
        button.addEventListener('click', handleViewDetails);
    });
}

async function renderSingleProduct(id) {
    const product = await apiCall(`products/${id}`);
    if (product.error) {
        showModal(product.error);
        return;
    }
    
    const reviewFormHtml = currentUser && currentUser.role === 'customer'
        ? `
            <div class="mt-8 pt-8 border-t border-gray-200">
                <h3 class="text-2xl font-bold mb-4">Leave a Review</h3>
                <form id="review-form" data-product-id="${product.id}" class="space-y-4">
                    <div>
                        <label for="rating" class="block text-gray-700 font-semibold mb-2">Rating</label>
                        <select id="rating" name="rating" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" required>
                            <option value="5">5 Stars</option>
                            <option value="4">4 Stars</option>
                            <option value="3">3 Stars</option>
                            <option value="2">2 Stars</option>
                            <option value="1">1 Star</option>
                        </select>
                    </div>
                    <div>
                        <label for="comment" class="block text-gray-700 font-semibold mb-2">Comment</label>
                        <textarea id="comment" name="comment" rows="4" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"></textarea>
                    </div>
                    <button type="submit" class="bg-green-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-green-700 transition-colors">Submit Review</button>
                </form>
            </div>
        `
        : `<p class="mt-8 text-center text-gray-500">Please log in as a customer to leave a review.</p>`;

    const reviewsHtml = product.reviews.length > 0
        ? product.reviews.map(review => `
            <div class="bg-gray-100 rounded-lg p-4 mb-4">
                <div class="flex justify-between items-center mb-2">
                    <p class="font-semibold text-gray-800">${review.username}</p>
                    <div class="flex items-center text-yellow-500">
                        <span class="font-bold mr-1">${review.rating}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 fill-current" viewBox="0 0 20 20"><path d="M10 15l-5.878 3.09 1.122-6.545L.489 7.41l6.545-.95L10 1l2.966 5.46 6.545.95-4.755 4.135 1.122 6.545L10 15z"/></svg>
                    </div>
                </div>
                <p class="text-gray-600">${review.comment}</p>
                <p class="text-gray-400 text-sm mt-2">Reviewed on ${new Date(review.created_at).toLocaleDateString()}</p>
            </div>
          `).join('')
        : `<p class="text-center text-gray-500">No reviews yet. Be the first to review this product!</p>`;
    
    const contactFarmerBtn = currentUser && currentUser.role === 'customer' && product.farmer
        ? `<button id="contact-farmer-btn" data-farmer-id="${product.farmer.id}" data-farmer-name="${product.farmer.username}" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors mt-4">Contact Farmer</button>`
        : '';
        
    contentDiv.innerHTML = `
        <div class="bg-white rounded-xl shadow-md p-8 max-w-2xl mx-auto">
            <button id="back-btn" class="text-gray-600 hover:text-green-600 mb-4 flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clip-rule="evenodd" />
                </svg> Back to Products
            </button>
            <div class="flex flex-col md:flex-row items-center md:items-start space-y-6 md:space-y-0 md:space-x-8">
                <img src="${product.image}" alt="${product.name}" class="w-full md:w-1/2 h-auto rounded-lg shadow-lg object-cover">
                <div class="md:w-1/2">
                    <h2 class="text-4xl font-bold text-green-700 mb-2">${product.name}</h2>
                    <div class="flex items-center text-yellow-500 mb-4">
                        <span class="text-xl font-bold mr-2">${product.avg_rating.toFixed(1)}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 fill-current" viewBox="0 0 20 20"><path d="M10 15l-5.878 3.09 1.122-6.545L.489 7.41l6.545-.95L10 1l2.966 5.46 6.545.95-4.755 4.135 1.122 6.545L10 15z"/></svg>
                        <span class="text-gray-500 ml-2 text-md">(${product.review_count} reviews)</span>
                    </div>
                    <p class="text-gray-600 mb-6 text-lg">${product.description}</p>
                    <p class="text-4xl font-bold text-green-600 mb-4">$${product.price.toFixed(2)}</p>
                    <div class="flex items-center space-x-2">
                        <span class="font-bold text-lg">${product.isStock ? 'In Stock' : 'Out of Stock'}</span>
                        ${product.isStock ?
                            `<button data-id="${product.id}" class="add-to-cart-btn bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors">Add to Cart</button>` : ''
                        }
                    </div>
                    ${contactFarmerBtn}
                </div>
            </div>
            <div class="mt-12">
                <h3 class="text-3xl font-bold text-green-700 mb-6">Customer Reviews</h3>
                <div id="review-list">
                    ${reviewsHtml}
                </div>
                ${reviewFormHtml}
            </div>
        </div>
    `;
    document.getElementById('back-btn').addEventListener('click', () => renderProducts());
    document.querySelector('.add-to-cart-btn')?.addEventListener('click', handleAddToCart);
    document.getElementById('review-form')?.addEventListener('submit', handleSubmitReview);
    document.getElementById('contact-farmer-btn')?.addEventListener('click', handleContactFarmer);
}

function renderCart() {
    contentDiv.innerHTML = `
        <h2 class="text-3xl font-bold text-green-700 mb-6">My Cart</h2>
        <div id="cart-items" class="bg-white rounded-xl shadow-md p-6 mb-6">
            <!-- Cart items will be injected here -->
        </div>
        <div class="flex justify-end items-center p-4 bg-white rounded-xl shadow-md">
            <span class="text-2xl font-bold text-gray-800 mr-4">Total: $${calculateTotal().toFixed(2)}</span>
            <button id="buy-btn" class="bg-green-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-green-700 transition-colors">Buy Now</button>
        </div>
    `;

    const cartItemsDiv = document.getElementById('cart-items');
    if (cart.length === 0) {
        cartItemsDiv.innerHTML = `<p class="text-center text-gray-500 py-8">Your cart is empty.</p>`;
    } else {
        cart.forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'flex items-center justify-between border-b last:border-b-0 py-4';
            itemDiv.innerHTML = `
                <div class="flex items-center">
                    <img src="${item.image}" alt="${item.name}" class="w-16 h-16 rounded-lg mr-4 object-cover">
                    <div>
                        <p class="font-semibold text-gray-800">${item.name}</p>
                        <p class="text-gray-500">$${item.price.toFixed(2)}</p>
                    </div>
                </div>
                <button data-id="${item.id}" class="remove-from-cart-btn text-red-500 hover:text-red-700 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
            `;
            cartItemsDiv.appendChild(itemDiv);
        });
    }
    document.getElementById('buy-btn').addEventListener('click', handleBuy);
    document.querySelectorAll('.remove-from-cart-btn').forEach(button => {
        button.addEventListener('click', handleRemoveFromCart);
    });
}

async function renderFarmerDashboard() {
    const products = await apiCall('products');
    contentDiv.innerHTML = `
        <h2 class="text-3xl font-bold text-green-700 mb-6">Farmer Dashboard</h2>
        <div class="bg-white rounded-xl shadow-md p-6 mb-8">
            <h3 class="text-2xl font-bold mb-4">Add a New Product</h3>
            <form id="add-product-form" class="space-y-4">
                <div>
                    <label for="product-name" class="block text-gray-700 font-semibold">Product Name</label>
                    <input type="text" id="product-name" name="name" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" required>
                </div>
                <div>
                    <label for="product-desc" class="block text-gray-700 font-semibold">Description</label>
                    <textarea id="product-desc" name="description" rows="3" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" required></textarea>
                </div>
                <div>
                    <label for="product-price" class="block text-gray-700 font-semibold">Price ($)</label>
                    <input type="number" step="0.01" id="product-price" name="price" class="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500" required>
                </div>
                <button type="submit" class="bg-green-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-green-700 transition-colors">Add Product</button>
            </form>
        </div>
        
        <div class="bg-white rounded-xl shadow-md p-6">
            <h3 class="text-2xl font-bold mb-4">My Products</h3>
            <div id="farmer-product-list" class="space-y-4">
                <!-- Farmer's products will be injected here -->
            </div>
        </div>
    `;
    document.getElementById('add-product-form').addEventListener('submit', handleAddProduct);
    const productList = document.getElementById('farmer-product-list');
    products.forEach(product => {
        const productDiv = document.createElement('div');
        productDiv.className = 'flex items-center justify-between border-b last:border-b-0 py-4';
        productDiv.innerHTML = `
            <div class="flex items-center">
                <img src="${product.image}" alt="${product.name}" class="w-16 h-16 rounded-lg mr-4 object-cover">
                <div>
                    <p class="font-semibold text-gray-800">${product.name}</p>
                    <p class="text-gray-500">$${product.price.toFixed(2)}</p>
                </div>
            </div>
            <div class="flex items-center space-x-4">
                <button data-id="${product.id}" class="edit-product-btn px-4 py-2 rounded-lg text-sm bg-blue-500 text-white hover:bg-blue-600 transition-colors">Edit</button>
                <button data-id="${product.id}" class="toggle-stock-btn px-4 py-2 rounded-lg text-sm transition-colors ${product.isStock ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-green-500 text-white hover:bg-green-600'}">
                    ${product.isStock ? 'Mark Out of Stock' : 'Mark In Stock'}
                </button>
            </div>
        `;
        productList.appendChild(productDiv);
    });
    document.querySelectorAll('.edit-product-btn').forEach(button => {
        button.addEventListener('click', handleEditProduct);
    });
    document.querySelectorAll('.toggle-stock-btn').forEach(button => {
        button.addEventListener('click', handleToggleStock);
    });
}

function renderProfilePage() {
    if (!currentUser) {
        showModal("Please log in to view your profile.");
        renderLoginSignup();
        return;
    }
    contentDiv.innerHTML = `
        <div class="bg-white rounded-xl shadow-md p-8 max-w-xl mx-auto text-center">
            <h2 class="text-3xl font-bold text-green-700 mb-4">My Profile</h2>
            <img src="https://placehold.co/100x100/e5e7eb/6b7280?text=${currentUser.username.substring(0, 1).toUpperCase()}" alt="Profile Picture" class="w-24 h-24 rounded-full mx-auto mb-4">
            <p class="text-2xl font-semibold text-gray-800 mb-2">Username: ${currentUser.username}</p>
            <p class="text-lg text-gray-600">Role: <span class="capitalize">${currentUser.role}</span></p>
        </div>
    `;
}

async function renderChatList() {
    if (!currentUser) {
        showModal("Please log in to view messages.");
        renderLoginSignup();
        return;
    }

    const chats = await apiCall(`chats/${currentUser.id}`);
    unreadMessageCount = chats.reduce((sum, chat) => sum + chat.unread_count, 0);
    updateNav();

    const chatListHtml = chats.length > 0
        ? chats.map(chat => `
            <button data-chat-id="${chat.id}" data-recipient-name="${chat.recipient_name}" class="chat-item w-full text-left bg-gray-100 rounded-lg p-4 mb-2 hover:bg-gray-200 transition-colors flex justify-between items-center">
                <div>
                    <div class="font-semibold text-gray-800">${chat.recipient_name}</div>
                    <div class="text-sm text-gray-600 truncate">${chat.last_message}</div>
                </div>
                ${chat.unread_count > 0 ? `<span class="bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">${chat.unread_count}</span>` : ''}
            </button>
          `).join('')
        : `<p class="text-center text-gray-500">You have no active conversations.</p>`;

    contentDiv.innerHTML = `
        <h2 class="text-3xl font-bold text-green-700 mb-6">Messages</h2>
        <div class="bg-white rounded-xl shadow-md p-6">
            <div id="chat-list" class="space-y-2">
                ${chatListHtml}
            </div>
        </div>
    `;

    document.querySelectorAll('.chat-item').forEach(button => {
        button.addEventListener('click', (e) => {
            const chatId = e.currentTarget.dataset.chatId;
            const recipientName = e.currentTarget.dataset.recipientName;
            renderChatView(chatId, recipientName);
        });
    });
}

async function renderChatView(chatId, recipientName) {
    if (!currentUser) return;

    // Mark messages as read when opening the chat
    await apiCall(`chats/${chatId}/read`, 'POST', { user_id: currentUser.id });
    
    // Refresh the chat list to clear the badge
    const chats = await apiCall(`chats/${currentUser.id}`);
    unreadMessageCount = chats.reduce((sum, chat) => sum + chat.unread_count, 0);
    updateNav();
    
    const messages = await apiCall(`chats/${chatId}/messages`);
    
    contentDiv.innerHTML = `
        <div class="bg-white rounded-xl shadow-md p-6 max-w-xl mx-auto flex flex-col h-[70vh]">
            <div class="flex items-center mb-4">
                <button id="back-to-chats-btn" class="text-gray-600 hover:text-green-600 mr-4">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
                    </svg>
                </button>
                <h3 class="text-xl font-bold">${recipientName}</h3>
            </div>
            <div id="chat-messages" class="flex-grow overflow-y-auto space-y-4 p-4 border rounded-lg bg-gray-50 mb-4">
                <!-- Messages will be injected here -->
            </div>
            <form id="send-message-form" class="flex items-center space-x-2">
                <input type="text" id="message-input" placeholder="Type a message..." class="flex-grow px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500">
                <button type="submit" class="bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700 transition-colors">Send</button>
            </form>
        </div>
    `;
    
    const chatMessagesDiv = document.getElementById('chat-messages');
    
    function addMessageToView(message) {
        const messageDiv = document.createElement('div');
        const isSender = message.sender_id === currentUser.id;
        messageDiv.className = `flex ${isSender ? 'justify-end' : 'justify-start'}`;
        
        const messageBubble = document.createElement('div');
        messageBubble.className = `max-w-xs px-4 py-2 rounded-xl ${isSender ? 'bg-green-500 text-white rounded-br-none' : 'bg-gray-200 text-gray-800 rounded-bl-none'}`;
        messageBubble.textContent = message.message_text;
        messageDiv.appendChild(messageBubble);
        chatMessagesDiv.appendChild(messageDiv);
        chatMessagesDiv.scrollTop = chatMessagesDiv.scrollHeight;
    }

    messages.forEach(addMessageToView);

    // Join the chat room on the server
    if (socket) {
        socket.emit('join_chat', { chat_id: chatId });
        socket.off('new_message'); // Remove old listener to prevent duplicates
        socket.on('new_message', (data) => {
            if (data.chat_id == chatId) {
                addMessageToView(data);
            }
        });
    }

    document.getElementById('back-to-chats-btn').addEventListener('click', renderChatList);
    document.getElementById('send-message-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('message-input');
        const messageText = input.value.trim();
        if (messageText && socket) {
            socket.emit('send_message', {
                chat_id: chatId,
                sender_id: currentUser.id,
                message_text: messageText
            });
            input.value = '';
        }
    });
}

// --- Event Handlers ---
async function handleAuth(event) {
    event.preventDefault();
    const form = event.target;
    const username = form.username.value;
    const password = form.password.value;
    const role = form.role.value;

    try {
        const user = await apiCall('auth', 'POST', { username, password, role });
        if (user.error) {
            showModal(user.error);
            return;
        }
        currentUser = user;
        showModal(`Welcome, ${currentUser.username}!`);
        
        // Initialize SocketIO after user is authenticated
        if (!socket) {
            socket = io('http://127.0.0.1:5000');
            socket.on('new_message', (data) => {
                if (data.sender_id !== currentUser.id) {
                    unreadMessageCount++;
                    updateNav();
                }
            });
        }
        
        renderChatList();
        updateNav();

    } catch (e) {
        showModal("An error occurred during authentication.");
    }
}

function handleLogout() {
    currentUser = null;
    cart = [];
    unreadMessageCount = 0;
    updateNav();
    if (socket) {
        socket.disconnect();
    }
    renderLoginSignup();
}

function handleAddToCart(event) {
    const productId = parseInt(event.target.dataset.id);
    const productToAdd = products.find(p => p.id === productId);
    if (productToAdd && productToAdd.isStock) {
        cart.push(productToAdd);
        updateNav();
        showModal(`${productToAdd.name} added to your cart.`);
    }
}

function handleRemoveFromCart(event) {
    const productId = parseInt(event.target.dataset.id);
    const index = cart.findIndex(item => item.id === productId);
    if (index > -1) {
        cart.splice(index, 1);
        updateNav();
        renderCart();
    }
}

function handleBuy() {
    if (cart.length === 0) {
        showModal("Your cart is empty. Please add some products before buying.");
        return;
    }
    showModal('Thank you for your purchase! (This is a simulation)');
    cart = [];
    updateNav();
    renderProducts();
}

async function handleAddProduct(event) {
    event.preventDefault();
    const form = event.target;
    const newProduct = {
        name: form.name.value,
        description: form.description.value,
        price: parseFloat(form.price.value),
        isStock: 1,
        image: 'https://placehold.co/400x300/e5e7eb/6b7280?text=' + encodeURIComponent(form.name.value)
    };
    try {
        await apiCall('products', 'POST', newProduct);
        showModal(`${newProduct.name} added to your products.`);
        renderFarmerDashboard();
    } catch (e) {
        showModal("Failed to add product.");
    }
}

async function handleToggleStock(event) {
    const productId = parseInt(event.target.dataset.id);
    try {
        const product = await apiCall(`products/${productId}`);
        const newIsStock = product.isStock ? 0 : 1;
        await apiCall(`products/${productId}`, 'PUT', { isStock: newIsStock });
        showModal(`Stock status for ${product.name} has been updated.`);
        renderFarmerDashboard();
    } catch (e) {
        showModal("Failed to update stock status.");
    }
}

function handleViewDetails(event) {
    const productId = parseInt(event.target.dataset.id);
    renderSingleProduct(productId);
}

function handleEditProduct(event) {
    const productId = parseInt(event.target.dataset.id);
    renderEditProduct(productId);
}

async function handleUpdateProduct(event) {
    event.preventDefault();
    const form = event.target;
    const productId = form['product-id'].value;
    const updatedProduct = {
        name: form['edit-name'].value,
        description: form['edit-desc'].value,
        price: parseFloat(form['edit-price'].value)
    };
    try {
        await apiCall(`products/${productId}`, 'PUT', updatedProduct);
        showModal('Product updated successfully!');
        renderFarmerDashboard();
    } catch (e) {
        showModal("Failed to update product.");
    }
}

async function handleSubmitReview(event) {
    event.preventDefault();
    const form = event.target;
    const productId = parseInt(form.dataset.productId);
    const reviewData = {
        product_id: productId,
        user_id: currentUser.id,
        rating: parseInt(form.rating.value),
        comment: form.comment.value
    };
    try {
        await apiCall('reviews', 'POST', reviewData);
        showModal('Your review has been submitted successfully!');
        renderSingleProduct(productId);
    } catch (e) {
        showModal("Failed to submit review.");
    }
}

async function handleContactFarmer(event) {
    const farmerId = parseInt(event.target.dataset.farmerId);
    const farmerName = event.target.dataset.farmerName;
    try {
        const response = await apiCall('chats', 'POST', {
            user_one_id: currentUser.id,
            user_two_id: farmerId
        });
        showModal("Chat started successfully!");
        renderChatView(response.chat_id, farmerName);
    } catch (e) {
        showModal("Failed to start chat.");
    }
}

// --- Main Application Logic ---
function init() {
    renderLoginSignup();
    updateNav();

    navLoginBtn.addEventListener('click', renderLoginSignup);
    navLogoutBtn.addEventListener('click', handleLogout);
    navProductsBtn.addEventListener('click', () => renderProducts());
    navCartBtn.addEventListener('click', renderCart);
    navFarmerDashboardBtn.addEventListener('click', renderFarmerDashboard);
    navProfileBtn.addEventListener('click', renderProfilePage);
    navMessagesBtn.addEventListener('click', renderChatList);
}

// Start the application
init();
