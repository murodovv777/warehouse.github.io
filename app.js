// Global data storage
let currentUser = null;
let products = [];
let suppliers = [];
let sales = [];
let purchases = [];
let cart = [];

const API_URL = 'http://' + window.location.hostname + ':8000';

// DOM elements
const authContainer = document.getElementById('auth-container');
const appContainer = document.getElementById('app-container');
const loginTab = document.getElementById('login-tab');
const registerTab = document.getElementById('register-tab');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginError = document.getElementById('login-error');
const registerError = document.getElementById('register-error');
const currentUserEl = document.getElementById('current-user');
const logoutBtn = document.getElementById('logout-btn');

// Initialize the app
function init() {
    checkLoggedInUser();
    setupEventListeners();
}

// Check if user is already logged in
function checkLoggedInUser() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    if (user) {
        loginUser(user);
    } else {
        showAuth();
    }
}

// Show authentication screen
function showAuth() {
    authContainer.classList.remove('hidden');
    appContainer.classList.add('hidden');
}

// Show main app
function showApp() {
    authContainer.classList.add('hidden');
    appContainer.classList.remove('hidden');
}

// Login user
function loginUser(user, userData = null) {
    currentUser = user;
    localStorage.setItem('currentUser', JSON.stringify(user));
    
    if (userData) {
        // Data came from server
        products = userData.products || [];
        suppliers = userData.suppliers || [];
        sales = userData.sales || [];
        purchases = userData.purchases || [];
        updateDashboard();
        populateSupplierSelect();
    } else {
        loadUserData();
    }
    
    currentUserEl.textContent = `Welcome, ${user.username}`;
    showApp();
    showSection('dashboard');
}

// Logout user
function logoutUser() {
    currentUser = null;
    products = [];
    suppliers = [];
    sales = [];
    purchases = [];
    cart = [];
    localStorage.removeItem('currentUser');
    showAuth();
}

// Load user data from server
async function loadUserData() {
    if (currentUser) {
        try {
            const response = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: currentUser.username,
                    password: currentUser.password // Note: In a real app use tokens
                })
            });
            const result = await response.json();
            if (response.ok) {
                const userData = result.data || {};
                products = userData.products || [];
                suppliers = userData.suppliers || [];
                sales = userData.sales || [];
                purchases = userData.purchases || [];
                updateDashboard();
                populateSupplierSelect();
            }
        } catch (error) {
            console.error("Error loading data from server:", error);
            // Fallback to local storage if server is down
            const localData = JSON.parse(localStorage.getItem(`userData_${currentUser.username}`)) || {};
            products = localData.products || [];
        }
    }
}

// Save all user data to server
async function saveUserData() {
    if (currentUser) {
        const userData = {
            products,
            suppliers,
            sales,
            purchases
        };
        // Save locally first
        localStorage.setItem(`userData_${currentUser.username}`, JSON.stringify(userData));
        
        // Save to cloud
        try {
            await fetch(`${API_URL}/save_data/${currentUser.username}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });
        } catch (error) {
            console.error("Failed to sync with cloud:", error);
        }
    }
}

// Setup all event listeners
function setupEventListeners() {
    // Auth tabs
    loginTab.addEventListener('click', () => switchAuthTab('login'));
    registerTab.addEventListener('click', () => switchAuthTab('register'));

    // Auth forms
    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);

    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const section = e.currentTarget.dataset.section;
            showSection(section);
        });
    });

    // Logout
    logoutBtn.addEventListener('click', logoutUser);

    // Product management
    document.getElementById('product-form').addEventListener('submit', handleAddProduct);
    document.getElementById('search-input').addEventListener('input', handleSearch);

    // POS system
    document.getElementById('pos-search').addEventListener('input', handlePOSSearch);
    document.getElementById('add-to-cart-btn').addEventListener('click', handleAddToCart);
    document.querySelectorAll('.payment-btn').forEach(btn => {
        btn.addEventListener('click', (e) => switchPaymentMethod(e.currentTarget.dataset.method));
    });
    document.getElementById('cash-received').addEventListener('input', calculateChange);
    document.getElementById('complete-sale-btn').addEventListener('click', completeSale);

    // Purchase management
    document.getElementById('purchase-form').addEventListener('submit', handlePurchaseOrder);
    document.getElementById('add-purchase-item').addEventListener('click', addPurchaseItem);

    // Supplier management
    document.getElementById('supplier-form').addEventListener('submit', handleAddSupplier);

    // Reports
    document.getElementById('sales-period').addEventListener('change', updateSalesReport);

    // Purchase item remove buttons
    document.getElementById('purchase-items').addEventListener('click', function(e) {
        if (e.target.classList.contains('btn-remove-item') || e.target.closest('.btn-remove-item')) {
            const item = e.target.closest('.purchase-item');
            // Don't remove if it's the only item
            if (document.querySelectorAll('.purchase-item').length > 1) {
                item.remove();
            }
        }
    });
}

// Switch between login and register tabs
function switchAuthTab(tab) {
    if (tab === 'login') {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        document.getElementById('login-form').classList.add('active');
        document.getElementById('register-form').classList.remove('active');
    } else {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
        document.getElementById('register-form').classList.add('active');
        document.getElementById('login-form').classList.remove('active');
    }
}

// Handle login via API
async function handleLogin(e) {
    e.preventDefault();

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const result = await response.json();

        if (response.ok) {
            // Keep password in user object so we can use it to re-fetch data (for this simple demo)
            const user = { username: result.username, password: password, email: result.email };
            loginUser(user, result.data);
            loginForm.reset();
            loginError.textContent = '';
        } else {
            loginError.textContent = result.detail || 'Invalid username or password';
        }
    } catch (error) {
        loginError.textContent = 'Could not connect to server';
        console.error(error);
    }
}

// Handle register via API
async function handleRegister(e) {
    e.preventDefault();

    const username = document.getElementById('register-username').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;

    try {
        const response = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        const result = await response.json();

        if (response.ok) {
            const newUser = { username, email, password };
            loginUser(newUser, {});
            registerForm.reset();
            registerError.textContent = '';
        } else {
            registerError.textContent = result.detail || 'Registration failed';
        }
    } catch (error) {
        registerError.textContent = 'Could not connect to server';
    }
}

// Show specific section
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });

    // Remove active class from nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected section
    document.getElementById(`${sectionName}-section`).classList.add('active');
    document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');

    // Load section-specific data
    switch(sectionName) {
        case 'inventory':
            displayProducts();
            break;
        case 'sales':
            updateCartDisplay();
            break;
        case 'purchases':
            populateSupplierSelect();
            populateProductSelects();
            break;
        case 'suppliers':
            displaySuppliers();
            break;
        case 'reports':
            updateReports();
            break;
    }
}

// Dashboard functions
function updateDashboard() {
    updateDashboardStats();
    updateLowStockAlerts();
    updateRecentSales();
    updateTopProducts();
}

function updateDashboardStats() {
    const totalProducts = products.length;
    const totalValue = products.reduce((sum, p) => sum + (p.quantity * p.price), 0);
    const todaySales = sales.filter(s => {
        const saleDate = new Date(s.date);
        const today = new Date();
        return saleDate.toDateString() === today.toDateString();
    }).reduce((sum, s) => sum + s.total, 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.profit, 0);

    document.getElementById('total-products-stat').textContent = totalProducts;
    document.getElementById('total-value-stat').textContent = `$${totalValue.toFixed(2)}`;
    document.getElementById('total-sales-stat').textContent = `$${todaySales.toFixed(2)}`;
    document.getElementById('total-profit-stat').textContent = `$${totalProfit.toFixed(2)}`;
}

function updateLowStockAlerts() {
    const lowStock = products.filter(p => p.quantity <= 5);
    const alertsEl = document.getElementById('low-stock-alerts');

    if (lowStock.length === 0) {
        alertsEl.innerHTML = '<p>No low stock items</p>';
    } else {
        alertsEl.innerHTML = lowStock.map(p =>
            `<p><strong>${p.name}</strong>: ${p.quantity} remaining</p>`
        ).join('');
    }
}

function updateRecentSales() {
    const recent = sales.slice(-5).reverse();
    const salesEl = document.getElementById('recent-sales');

    if (recent.length === 0) {
        salesEl.innerHTML = '<p>No recent sales</p>';
    } else {
        salesEl.innerHTML = recent.map(s =>
            `<p>$${s.total.toFixed(2)} - ${new Date(s.date).toLocaleDateString()}</p>`
        ).join('');
    }
}

function updateTopProducts() {
    const productSales = {};
    sales.forEach(sale => {
        sale.items.forEach(item => {
            productSales[item.name] = (productSales[item.name] || 0) + item.quantity;
        });
    });

    const topProducts = Object.entries(productSales)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);

    const topEl = document.getElementById('top-products');

    if (topProducts.length === 0) {
        topEl.innerHTML = '<p>No sales data yet</p>';
    } else {
        topEl.innerHTML = topProducts.map(([name, qty]) =>
            `<p><strong>${name}</strong>: ${qty} sold</p>`
        ).join('');
    }
}

// Product management functions
function handleAddProduct(e) {
    e.preventDefault();

    const name = document.getElementById('product-name').value.trim();
    const category = document.getElementById('product-category').value.trim();
    const quantity = parseInt(document.getElementById('product-quantity').value);
    const price = parseFloat(document.getElementById('product-price').value);
    const cost = parseFloat(document.getElementById('product-cost').value);
    const barcode = document.getElementById('product-barcode').value.trim();

    if (name && category && quantity >= 0 && price > 0 && cost >= 0) {
        const product = {
            id: Date.now().toString(),
            name,
            category,
            quantity,
            price,
            cost,
            barcode: barcode || null,
            createdAt: new Date().toISOString()
        };

        products.push(product);
        saveUserData();
        displayProducts();
        updateDashboard();

        document.getElementById('product-form').reset();
    }
}

function handleSearch() {
    const searchTerm = this.value.toLowerCase();
    const filteredProducts = products.filter(product =>
        product.name.toLowerCase().includes(searchTerm) ||
        product.category.toLowerCase().includes(searchTerm) ||
        (product.barcode && product.barcode.includes(searchTerm))
    );
    displayProducts(filteredProducts);
}

function displayProducts(productsToDisplay = products) {
    const tableBody = document.getElementById('table-body');
    tableBody.innerHTML = '';

    productsToDisplay.forEach(product => {
        const row = document.createElement('tr');
        const profitMargin = product.cost > 0 ? ((product.price - product.cost) / product.cost * 100).toFixed(1) : 0;
        const totalValue = (product.quantity * product.price).toFixed(2);

        row.innerHTML = `
            <td>${product.name}</td>
            <td>${product.category}</td>
            <td>
                <input type="number" value="${product.quantity}" min="0" class="quantity-input" data-id="${product.id}">
            </td>
            <td>$${product.cost.toFixed(2)}</td>
            <td>$${product.price.toFixed(2)}</td>
            <td>${profitMargin}%</td>
            <td>$${totalValue}</td>
            <td class="actions">
                <button class="btn-edit" data-id="${product.id}">Update</button>
                <button class="btn-delete" data-id="${product.id}">Delete</button>
            </td>
        `;

        tableBody.appendChild(row);
    });

    // Add event listeners
    document.querySelectorAll('.quantity-input').forEach(input => {
        input.addEventListener('change', updateProductQuantity);
    });

    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const input = e.target.closest('tr').querySelector('.quantity-input');
            input.focus();
            input.select();
        });
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', deleteProduct);
    });
}

function updateProductQuantity(e) {
    const id = e.target.dataset.id;
    const newQuantity = parseInt(e.target.value);

    if (newQuantity >= 0) {
        const product = products.find(p => p.id === id);
        if (product) {
            product.quantity = newQuantity;
            saveUserData();
            updateDashboard();

            // Update total value cell
            const row = e.target.closest('tr');
            const totalValueCell = row.querySelector('td:nth-child(7)');
            totalValueCell.textContent = `$${(newQuantity * product.price).toFixed(2)}`;
        }
    }
}

function deleteProduct(e) {
    const id = e.target.dataset.id;

    if (confirm('Are you sure you want to delete this product?')) {
        products = products.filter(p => p.id !== id);
        saveUserData();
        displayProducts();
        updateDashboard();
    }
}

// POS functions
function handlePOSSearch() {
    const searchTerm = this.value.toLowerCase();
    const suggestionsEl = document.getElementById('product-suggestions');

    if (searchTerm.length < 2) {
        suggestionsEl.innerHTML = '';
        return;
    }

    const matches = products.filter(p =>
        p.name.toLowerCase().includes(searchTerm) ||
        p.category.toLowerCase().includes(searchTerm) ||
        (p.barcode && p.barcode.includes(searchTerm))
    ).slice(0, 10);

    suggestionsEl.innerHTML = matches.map(product => `
        <div class="product-suggestion" data-id="${product.id}">
            <strong>${product.name}</strong> - ${product.category}<br>
            <small>Stock: ${product.quantity} | Price: $${product.price.toFixed(2)}</small>
        </div>
    `).join('');

    // Add click listeners to suggestions
    document.querySelectorAll('.product-suggestion').forEach(suggestion => {
        suggestion.addEventListener('click', () => selectProduct(suggestion.dataset.id));
    });
}

function selectProduct(productId) {
    const product = products.find(p => p.id === productId);
    if (product) {
        document.getElementById('pos-search').value = product.name;
        document.getElementById('product-suggestions').innerHTML = '';
    }
}

function handleAddToCart() {
    const searchInput = document.getElementById('pos-search');
    const searchTerm = searchInput.value.trim();

    if (!searchTerm) return;

    const product = products.find(p =>
        (p.name.toLowerCase() === searchTerm.toLowerCase() || (p.barcode && p.barcode === searchTerm)) && p.quantity > 0
    );

    if (!product) {
        alert('Product not found or out of stock');
        return;
    }

    const existingItem = cart.find(item => item.id === product.id);

    if (existingItem) {
        if (existingItem.quantity >= product.quantity) {
            alert('Not enough stock available');
            return;
        }
        existingItem.quantity++;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            cost: product.cost,
            quantity: 1
        });
    }

    updateCartDisplay();
    searchInput.value = '';
    searchInput.focus();
}

function updateCartDisplay() {
    const cartItemsEl = document.getElementById('cart-items');

    if (cart.length === 0) {
        cartItemsEl.innerHTML = '<p class="empty-cart">Cart is empty</p>';
    } else {
        cartItemsEl.innerHTML = cart.map((item, index) => `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">$${item.price.toFixed(2)} each</div>
                </div>
                <div class="cart-item-controls">
                    <button class="btn-remove-item" data-index="${index}">-</button>
                    <input type="number" class="cart-qty" value="${item.quantity}" min="1" data-index="${index}">
                    <button class="btn-add-item" data-index="${index}">+</button>
                </div>
            </div>
        `).join('');
    }

    // Add event listeners for cart controls
    document.querySelectorAll('.btn-remove-item').forEach(btn => {
        btn.addEventListener('click', (e) => updateCartQuantity(parseInt(e.target.dataset.index), -1));
    });

    document.querySelectorAll('.btn-add-item').forEach(btn => {
        btn.addEventListener('click', (e) => updateCartQuantity(parseInt(e.target.dataset.index), 1));
    });

    document.querySelectorAll('.cart-qty').forEach(input => {
        input.addEventListener('change', (e) => {
            const index = parseInt(e.target.dataset.index);
            const newQty = parseInt(e.target.value);
            if (newQty > 0) {
                updateCartQuantity(index, newQty - cart[index].quantity);
            }
        });
    });

    updateCartTotal();
}

function updateCartQuantity(index, change) {
    const item = cart[index];
    const product = products.find(p => p.id === item.id);

    if (change < 0 && item.quantity <= 1) {
        // Remove item
        cart.splice(index, 1);
    } else {
        const newQty = item.quantity + change;
        if (newQty <= product.quantity) {
            item.quantity = newQty;
        } else {
            alert('Not enough stock available');
            return;
        }
    }

    updateCartDisplay();
}

function updateCartTotal() {
    const subtotal = cart.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const tax = subtotal * 0.08;
    const total = subtotal + tax;

    document.getElementById('cart-subtotal').textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById('cart-tax').textContent = `$${tax.toFixed(2)}`;
    document.getElementById('cart-total').textContent = `$${total.toFixed(2)}`;

    const completeBtn = document.getElementById('complete-sale-btn');
    completeBtn.disabled = cart.length === 0;
}

function switchPaymentMethod(method) {
    document.querySelectorAll('.payment-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    document.querySelector(`[data-method="${method}"]`).classList.add('active');

    const cashPayment = document.getElementById('cash-payment');
    if (method === 'cash') {
        cashPayment.classList.add('active');
    } else {
        cashPayment.classList.remove('active');
    }

    calculateChange();
}

function calculateChange() {
    const total = parseFloat(document.getElementById('cart-total').textContent.slice(1));
    const received = parseFloat(document.getElementById('cash-received').value) || 0;
    const change = received - total;

    document.getElementById('change-amount').textContent = change >= 0 ? `$${change.toFixed(2)}` : '$0.00';
}

function completeSale() {
    if (cart.length === 0) return;

    const subtotal = cart.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const tax = subtotal * 0.08;
    const total = subtotal + tax;
    const paymentMethod = document.querySelector('.payment-btn.active').dataset.method;

    // Check payment for cash
    if (paymentMethod === 'cash') {
        const received = parseFloat(document.getElementById('cash-received').value) || 0;
        if (received < total) {
            alert('Insufficient payment amount');
            return;
        }
    }

    // Create sale record
    const sale = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        items: [...cart],
        subtotal,
        tax,
        total,
        paymentMethod,
        profit: cart.reduce((sum, item) => sum + (item.quantity * (item.price - item.cost)), 0)
    };

    sales.push(sale);

    // Update product quantities
    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (product) {
            product.quantity -= item.quantity;
        }
    });

    // Save and reset
    saveUserData();
    cart = [];
    updateCartDisplay();
    updateDashboard();

    alert(`Sale completed! Total: $${total.toFixed(2)}`);

    // Reset payment
    document.getElementById('cash-received').value = '';
    document.getElementById('change-amount').textContent = '$0.00';
}

// Supplier management functions
function handleAddSupplier(e) {
    e.preventDefault();

    const name = document.getElementById('supplier-name').value.trim();
    const contact = document.getElementById('supplier-contact').value.trim();
    const phone = document.getElementById('supplier-phone').value.trim();
    const email = document.getElementById('supplier-email').value.trim();
    const address = document.getElementById('supplier-address').value.trim();

    if (name && contact && phone && email && address) {
        const supplier = {
            id: Date.now().toString(),
            name,
            contact,
            phone,
            email,
            address,
            createdAt: new Date().toISOString()
        };

        suppliers.push(supplier);
        saveUserData();
        displaySuppliers();
        populateSupplierSelect();

        document.getElementById('supplier-form').reset();
    }
}

function displaySuppliers() {
    const supplierList = document.getElementById('supplier-list');

    if (suppliers.length === 0) {
        supplierList.innerHTML = '<p>No suppliers added yet</p>';
        return;
    }

    const table = `
        <table>
            <thead>
                <tr>
                    <th>Company Name</th>
                    <th>Contact Person</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${suppliers.map(supplier => `
                    <tr>
                        <td>${supplier.name}</td>
                        <td>${supplier.contact}</td>
                        <td>${supplier.phone}</td>
                        <td>${supplier.email}</td>
                        <td class="actions">
                            <button class="btn-edit" onclick="editSupplier('${supplier.id}')">Edit</button>
                            <button class="btn-delete" onclick="deleteSupplier('${supplier.id}')">Delete</button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;

    supplierList.innerHTML = table;
}

function deleteSupplier(id) {
    if (confirm('Are you sure you want to delete this supplier?')) {
        suppliers = suppliers.filter(s => s.id !== id);
        saveUserData();
        displaySuppliers();
        populateSupplierSelect();
    }
}

function populateSupplierSelect() {
    const select = document.getElementById('supplier-select');
    if (!select) return;

    select.innerHTML = '<option value="">Select Supplier</option>';

    suppliers.forEach(supplier => {
        const option = document.createElement('option');
        option.value = supplier.id;
        option.textContent = supplier.name;
        select.appendChild(option);
    });
}

function populateProductSelects() {
    const selects = document.querySelectorAll('.purchase-product');
    selects.forEach(select => {
        if (select.children.length <= 1) { // Only has the default option
            select.innerHTML = '<option value="">Select Product</option>';
            products.forEach(product => {
                const option = document.createElement('option');
                option.value = product.id;
                option.textContent = `${product.name} (Current stock: ${product.quantity})`;
                select.appendChild(option);
            });
        }
    });
}



// Purchase management functions
function addPurchaseItem() {
    const container = document.getElementById('purchase-items');
    const itemDiv = document.createElement('div');
    itemDiv.className = 'purchase-item';

    const productOptions = products.map(p =>
        `<option value="${p.id}">${p.name} (Current stock: ${p.quantity})</option>`
    ).join('');

    itemDiv.innerHTML = `
        <select class="purchase-product" required>
            <option value="">Select Product</option>
            ${productOptions}
        </select>
        <input type="number" class="purchase-qty" placeholder="Qty" min="1" required>
        <input type="number" class="purchase-cost" placeholder="Cost" step="0.01" min="0" required>
        <button type="button" class="btn-remove-item">×</button>
    `;

    container.appendChild(itemDiv);

    // Populate initial product select
    populateProductSelects();
}

function handlePurchaseOrder(e) {
    e.preventDefault();

    const supplierId = document.getElementById('supplier-select').value;
    const date = document.getElementById('purchase-date').value;
    const items = [];

    document.querySelectorAll('.purchase-item').forEach(item => {
        const productId = item.querySelector('.purchase-product').value;
        const qty = parseInt(item.querySelector('.purchase-qty').value);
        const cost = parseFloat(item.querySelector('.purchase-cost').value);

        if (productId && qty > 0 && cost >= 0) {
            const product = products.find(p => p.id === productId);
            items.push({
                productId,
                productName: product.name,
                quantity: qty,
                cost: cost,
                total: qty * cost
            });
        }
    });

    if (!supplierId || !date || items.length === 0) {
        alert('Please fill in all required fields');
        return;
    }

    const purchase = {
        id: Date.now().toString(),
        supplierId,
        date,
        items,
        total: items.reduce((sum, item) => sum + item.total, 0),
        createdAt: new Date().toISOString()
    };

    purchases.push(purchase);

    // Update product costs and quantities
    items.forEach(item => {
        const product = products.find(p => p.id === item.productId);
        if (product) {
            product.cost = item.cost;
            product.quantity += item.quantity;
        }
    });

    saveUserData();
    updateDashboard();

    document.getElementById('purchase-form').reset();
    document.getElementById('purchase-items').innerHTML = `
        <div class="purchase-item">
            <select class="purchase-product" required>
                <option value="">Select Product</option>
            </select>
            <input type="number" class="purchase-qty" placeholder="Qty" min="1" required>
            <input type="number" class="purchase-cost" placeholder="Cost" step="0.01" min="0" required>
            <button type="button" class="btn-remove-item">×</button>
        </div>
    `;
    populateProductSelects();

    alert('Purchase order created successfully!');
}

// Reports functions
function updateReports() {
    updateSalesReport();
    updateProfitReport();
    updateInventoryReport();
    updateSupplierReport();
}

function updateSalesReport() {
    const period = document.getElementById('sales-period').value;
    let filteredSales = sales;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    switch(period) {
        case 'today':
            filteredSales = sales.filter(s => new Date(s.date) >= today);
            break;
        case 'week':
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
            filteredSales = sales.filter(s => new Date(s.date) >= weekAgo);
            break;
        case 'month':
            const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
            filteredSales = sales.filter(s => new Date(s.date) >= monthAgo);
            break;
        case 'year':
            const yearAgo = new Date(today.getTime() - 365 * 24 * 60 * 60 * 1000);
            filteredSales = sales.filter(s => new Date(s.date) >= yearAgo);
            break;
    }

    const totalSales = filteredSales.reduce((sum, s) => sum + s.total, 0);
    const totalTransactions = filteredSales.length;
    const avgTransaction = totalTransactions > 0 ? totalSales / totalTransactions : 0;

    const reportEl = document.getElementById('sales-report');
    reportEl.innerHTML = `
        <div class="metric"><strong>Total Sales:</strong> $${totalSales.toFixed(2)}</div>
        <div class="metric"><strong>Transactions:</strong> ${totalTransactions}</div>
        <div class="metric"><strong>Average Transaction:</strong> $${avgTransaction.toFixed(2)}</div>
    `;
}

function updateProfitReport() {
    const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);
    const totalCost = sales.reduce((sum, s) => sum + s.items.reduce((itemSum, item) => itemSum + (item.quantity * item.cost), 0), 0);
    const totalProfit = sales.reduce((sum, s) => sum + s.profit, 0);

    const reportEl = document.getElementById('profit-report');
    reportEl.innerHTML = `
        <div class="metric"><strong>Total Revenue:</strong> $${totalRevenue.toFixed(2)}</div>
        <div class="metric"><strong>Total Cost:</strong> $${totalCost.toFixed(2)}</div>
        <div class="metric"><strong>Gross Profit:</strong> $${totalProfit.toFixed(2)}</div>
        <div class="metric"><strong>Profit Margin:</strong> ${totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : 0}%</div>
    `;
}

function updateInventoryReport() {
    const totalProducts = products.length;
    const totalValue = products.reduce((sum, p) => sum + (p.quantity * p.price), 0);
    const lowStock = products.filter(p => p.quantity <= 5).length;
    const outOfStock = products.filter(p => p.quantity === 0).length;

    const reportEl = document.getElementById('inventory-report');
    reportEl.innerHTML = `
        <div class="metric"><strong>Total Products:</strong> ${totalProducts}</div>
        <div class="metric"><strong>Inventory Value:</strong> $${totalValue.toFixed(2)}</div>
        <div class="metric"><strong>Low Stock Items:</strong> ${lowStock}</div>
        <div class="metric"><strong>Out of Stock:</strong> ${outOfStock}</div>
    `;
}

function updateSupplierReport() {
    const totalSuppliers = suppliers.length;
    const totalPurchases = purchases.length;
    const totalPurchaseValue = purchases.reduce((sum, p) => sum + p.total, 0);
    const avgPurchaseValue = totalPurchases > 0 ? totalPurchaseValue / totalPurchases : 0;

    const reportEl = document.getElementById('supplier-report');
    reportEl.innerHTML = `
        <div class="metric"><strong>Total Suppliers:</strong> ${totalSuppliers}</div>
        <div class="metric"><strong>Total Purchases:</strong> ${totalPurchases}</div>
        <div class="metric"><strong>Total Purchase Value:</strong> $${totalPurchaseValue.toFixed(2)}</div>
        <div class="metric"><strong>Average Purchase:</strong> $${avgPurchaseValue.toFixed(2)}</div>
    `;
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);
