let currentUserType = null;

document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('loginBtn').addEventListener('click', () => 
        new bootstrap.Modal(document.getElementById('loginModal')).show());
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('searchBtn').addEventListener('click', loadServices);
    document.getElementById('dashboardBtn').addEventListener('click', showDashboard);
    
    document.getElementById('locationSearch').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') loadServices();
    });
    
    loadServices(); // Auto load
});

// REGISTER
document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = Object.fromEntries(new FormData(e.target));
    
    try {
        const res = await fetch('/register', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(formData)
        });
        const data = await res.json();
        alert(data.success ? '✅ Registered! Please login' : '❌ ' + data.message);
        if (data.success) {
            bootstrap.Modal.getInstance(document.getElementById('registerModal')).hide();
            document.getElementById('registerForm').reset();
        }
    } catch (error) {
        alert('❌ Network error');
    }
});

// LOGIN
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = Object.fromEntries(new FormData(e.target));
    
    try {
        const res = await fetch('/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (data.success) {
            currentUserType = data.user_type;
            updateNavbar();
            bootstrap.Modal.getInstance(document.getElementById('loginModal')).hide();
            alert('✅ Welcome to LocalFix!');
        } else {
            alert('❌ ' + data.message);
        }
    } catch (error) {
        alert('❌ Login failed');
    }
});

// LOAD SERVICES
async function loadServices() {
    const location = document.getElementById('locationSearch').value || 'Madurai';
    const searchBtn = document.getElementById('searchBtn');
    const container = document.getElementById('servicesList');
    
    searchBtn.innerHTML = '<i class="spinner-border spinner-border-sm"></i> Searching...';
    container.innerHTML = '<div class="col-12 text-center py-5"><div class="spinner-border text-warning"></div></div>';
    
    try {
        const res = await fetch(`/services?location=${encodeURIComponent(location)}`);
        const services = await res.json();
        displayServices(services, location);
    } catch (error) {
        container.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger text-center py-5">
                    <h3>🔍 No services found in "${location}"</h3>
                    <p>Try Anna Nagar, KK Nagar, or Madurai</p>
                </div>
            </div>
        `;
    } finally {
        searchBtn.innerHTML = '🔍 Find Now';
    }
}

function displayServices(services, location) {
    const container = document.getElementById('servicesList');
    
    if (services.length === 0) {
        container.innerHTML = `
            <div class="col-12">
                <div class="alert alert-info text-center py-5">
                    <h3>📍 No services in ${location}</h3>
                    <p class="lead">Be the first provider! <button class="btn btn-warning btn-lg mt-3" data-bs-toggle="modal" data-bs-target="#registerModal">Register as Provider</button></p>
                </div>
            </div>
        `;
        return;
    }
    
    container.innerHTML = services.map(s => `
        <div class="col-lg-4 col-md-6 mb-4">
            <div class="card h-100 hover-shadow">
                <div class="card-header bg-danger text-white text-center py-3">
                    <h4 class="mb-1 fw-bold">${s.title}</h4>
                    <span class="badge bg-warning">Available Now</span>
                </div>
                <div class="card-body d-flex flex-column p-4">
                    <p class="card-text flex-grow-1 text-dark">${s.description}</p>
                    <div class="mb-4">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <span class="display-6 fw-bold text-danger">₹${s.price}</span>
                            <span class="badge bg-dark fs-6 px-3 py-2">${s.location}</span>
                        </div>
                    </div>
                    <div class="alert alert-light mb-4 p-3">
                        <div class="d-flex align-items-center">
                            <i class="bi bi-person-circle fs-3 text-danger me-3"></i>
                            <div>
                                <strong class="fs-5">${s.provider.name}</strong><br>
                                <span class="text-success fs-6">📞 ${s.provider.phone}</span>
                            </div>
                        </div>
                    </div>
                    <button class="btn btn-danger btn-lg w-100 book-btn mt-auto shadow" 
                            data-id="${s.id}" data-title="${s.title}" 
                            data-provider="${s.provider.name}" data-phone="${s.provider.phone}">
                        📅 BOOK NOW
                    </button>
                </div>
            </div>
        </div>
    `).join('');
    
    document.querySelectorAll('.book-btn').forEach(btn => {
        btn.addEventListener('click', handleBooking);
    });
}

// BOOK SERVICE
async function handleBooking(e) {
    if (!currentUserType) {
        alert('👤 Please login first!');
        new bootstrap.Modal(document.getElementById('loginModal')).show();
        return;
    }
    
    if (currentUserType !== 'customer') {
        alert('❌ Only customers can book services!');
        return;
    }
    
    const btn = e.target;
    const serviceId = btn.dataset.id;
    
    btn.disabled = true;
    btn.innerHTML = '<i class="spinner-border spinner-border-sm"></i> Booking...';
    
    try {
        const res = await fetch('/book_service', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({service_id: serviceId})
        });
        const data = await res.json();
        
        if (data.success) {
            document.getElementById('bookingDetails').innerHTML = `
                <div class="text-center p-4">
                    <i class="bi bi-check-circle-fill display-1 text-success mb-4"></i>
                    <h3>${btn.dataset.title} ✅</h3>
                    <div class="alert alert-success">
                        <strong>Provider:</strong> ${btn.dataset.provider}<br>
                        <strong>📱 Phone:</strong> ${btn.dataset.phone}<br>
                        <strong>✅ SMS sent to provider!</strong>
                    </div>
                    <button class="btn btn-warning mt-3" onclick="loadServices()">🔍 Book Another</button>
                </div>
            `;
            new bootstrap.Modal(document.getElementById('bookingModal')).show();
            btn.innerHTML = '✅ BOOKED!';
            btn.className = 'btn btn-secondary btn-lg w-100 mt-auto';
        }
    } catch (error) {
        alert('❌ Booking failed!');
        btn.disabled = false;
        btn.innerHTML = '📅 BOOK NOW';
    }
}

// PROVIDER DASHBOARD
document.getElementById('addServiceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (currentUserType !== 'provider') {
        alert('❌ Only providers can add services!');
        return;
    }
    
    const formData = Object.fromEntries(new FormData(e.target));
    try {
        const res = await fetch('/add_service', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(formData)
        });
        const data = await res.json();
        if (data.success) {
            alert('✅ Service added successfully!');
            bootstrap.Modal.getInstance(document.getElementById('providerModal')).hide();
            document.getElementById('addServiceForm').reset();
            loadServices();
        }
    } catch (error) {
        alert('❌ Failed to add service');
    }
});

function showDashboard() {
    if (currentUserType === 'provider') {
        new bootstrap.Modal(document.getElementById('providerModal')).show();
    } else {
        alert('📋 Customer dashboard coming soon!');
    }
}

function logout() {
    currentUserType = null;
    updateNavbar();
    alert('👋 Logged out successfully!');
}

function updateNavbar() {
    const loginBtn = document.getElementById('loginBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const dashboardBtn = document.getElementById('dashboardBtn');
    
    if (currentUserType) {
        loginBtn.style.display = 'none';
        logoutBtn.style.display = 'block';
        dashboardBtn.style.display = 'block';
        dashboardBtn.textContent = currentUserType === 'provider' ? '➕ Add Service' : '📋 My Bookings';
    } else {
        loginBtn.style.display = 'block';
        logoutBtn.style.display = 'none';
        dashboardBtn.style.display = 'none';
    }
}
