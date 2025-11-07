// ui.js - renderizado y lógica de interacción de la app
import { initFirebase, booksCollectionPath } from './firebase.js';
import * as dbApi from './db.js';

let appState = {
    app: null,
    db: null,
    auth: null,
    userId: null,
    appId: null,
    allBooks: [],
    currentView: 'public',
    currentAdminTab: 'inventory',
    unsubscribeListener: null
};

// Helper: Toasts y modales (copiado/adaptado)
export function showToast(message, type = 'success') {
    const toastId = `toast-${Date.now()}`;
    const bgColor = type === 'error' ? 'bg-red-600' : 'bg-green-600';
    const toastHTML = `
        <div id="${toastId}" class="max-w-sm w-full ${bgColor} text-white rounded-lg shadow-lg p-4 transition-all transform translate-x-full opacity-0">
            <p>${message}</p>
        </div>
    `;
    const container = document.getElementById('toast-container');
    if (!container) return;
    container.insertAdjacentHTML('beforeend', toastHTML);
    const toastEl = document.getElementById(toastId);
    setTimeout(() => {
        toastEl.classList.remove('translate-x-full', 'opacity-0');
        toastEl.classList.add('translate-x-0', 'opacity-100');
    }, 10);
    setTimeout(() => {
        if (toastEl) {
            toastEl.classList.remove('translate-x-0', 'opacity-100');
            toastEl.classList.add('translate-x-full', 'opacity-0');
            setTimeout(() => toastEl.remove(), 500);
        }
    }, 3000);
}

function showModal(title, content) {
    const modalHTML = `
        <div id="modal-backdrop" class="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true"></div>
        <div class="fixed inset-0 z-50 overflow-y-auto">
            <div class="flex items-center justify-center min-h-full p-4 text-center">
                <div id="modal-content" class="relative bg-white rounded-lg shadow-xl transform transition-all sm:my-8 sm:max-w-lg sm:w-full p-6 text-left">
                    <div class="flex justify-between items-center pb-3 border-b border-gray-200">
                        <h3 class="text-xl font-bold text-gray-900">${title}</h3>
                        <button data-action="close-modal" class="text-gray-400 hover:text-gray-600">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>
                    <div class="mt-4">
                        ${content}
                    </div>
                </div>
            </div>
        </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHTML;
}

function closeModal() {
    const container = document.getElementById('modal-container');
    if (container) container.innerHTML = '';
}

function openCheckoutModal(book) {
    const defaultDueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const content = `
        <form id="checkout-form" data-action="submit-checkout" data-id="${book.id}">
            <p class="mb-4">Estás prestando el libro: <strong class="text-green-800">${book.title}</strong></p>
            <div class="space-y-4">
                <div>
                    <label for="borrowerName" class="block text-sm font-medium text-gray-700">Nombre del Prestatario</label>
                    <input type="text" id="borrowerName" name="borrowerName" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                </div>
                <div>
                    <label for="borrowerCI" class="block text-sm font-medium text-gray-700">C.I. del Prestatario</label>
                    <input type="text" id="borrowerCI" name="borrowerCI" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                </div>
                <div>
                    <label for="dueDate" class="block text-sm font-medium text-gray-700">Fecha de Devolución</label>
                    <input type="date" id="dueDate" name="dueDate" value="${defaultDueDate}" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                </div>
            </div>
            <div class="mt-6 flex justify-end space-x-3">
                <button type="button" data-action="close-modal" class="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
                <button type="submit" class="bg-green-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-green-700">Confirmar Préstamo</button>
            </div>
        </form>
    `;
    showModal('Registrar Préstamo', content);
}

function openEditModal(book) {
    const content = `
        <form id="edit-form" data-action="submit-edit" data-id="${book.id}">
            <div class="space-y-4">
                <div>
                    <label for="edit-title" class="block text-sm font-medium text-gray-700">Título</label>
                    <input type="text" id="edit-title" name="title" value="${book.title}" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm sm:text-sm">
                </div>
                <div>
                    <label for="edit-author" class="block text-sm font-medium text-gray-700">Autor</label>
                    <input type="text" id="edit-author" name="author" value="${book.author}" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm sm:text-sm">
                </div>
                <div>
                    <label for="edit-isbn" class="block text-sm font-medium text-gray-700">ISBN</label>
                    <input type="text" id="edit-isbn" name="isbn" value="${book.isbn || ''}" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm sm:text-sm">
                </div>
                <div>
                    <label for="edit-genre" class="block text-sm font-medium text-gray-700">Género</label>
                    <input type="text" id="edit-genre" name="genre" value="${book.genre || ''}" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm sm:text-sm">
                </div>
            </div>
            <div class="mt-6 flex justify-end space-x-3">
                <button type="button" data-action="close-modal" class="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50">Cancelar</button>
                <button type="submit" class="bg-green-600 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white hover:bg-green-700">Guardar Cambios</button>
            </div>
        </form>
    `;
    showModal('Editar Libro', content);
}

// Renderizado (se han extraído las funciones principales del index original)
function renderApp() {
    const appEl = document.getElementById('app');
    if (!appEl) return;

    const homeIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-home"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
    const adminIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-shield-half"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1 1 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 22V2"/></svg>`;

    const navHTML = `
        <nav class="bg-green-800 text-white shadow-lg sticky top-0 z-50">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div class="flex justify-between items-center h-16">
                    <div class="flex-shrink-0 flex items-center">
                        <span class="text-2xl font-bold text-yellow-300">Biblioteca de Comarapa</span>
                    </div>
                    <div class="flex space-x-4">
                        <button data-action="nav" data-view="public" class="flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium ${appState.currentView === 'public' ? 'bg-green-900' : 'hover:bg-green-700'} transition-colors">
                            ${homeIcon} <span>Inicio</span>
                        </button>
                        <button data-action="nav" data-view="admin" class="flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium ${appState.currentView === 'admin' ? 'bg-green-900' : 'hover:bg-green-700'} transition-colors">
                            ${adminIcon} <span>Gestión</span>
                        </button>
                    </div>
                </div>
            </div>
        </nav>
    `;

    let contentHTML = '';
    if (appState.currentView === 'public') contentHTML = renderLandingPage(); else contentHTML = renderAdminDashboard();

    appEl.innerHTML = `
        <div class="min-h-screen bg-gray-100">
            ${navHTML}
            ${contentHTML}
            ${renderModalContainer()}
            ${renderToastContainer()}
        </div>
    `;

    // Ejecutar scripts de iconos
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
}

function renderLandingPage() {
    return `
        <!-- Hero Section -->
        <header class="relative bg-green-700 text-white h-[60vh] min-h-[400px] flex items-center justify-center overflow-hidden">
            <div class="absolute inset-0 z-0">
                <img src="https://th.bing.com/th/id/R.0cf83b70f177bd6e8a4e2b2679c7cf14?rik=%2fyZaiCdQYPgmwA&pid=ImgRaw&r=0" 
                     onerror="this.src='https://placehold.co/1600x900/406D4E/FFFFFF?text=[Imagen+de+la+biblioteca]'"
                     alt="[Imagen de la biblioteca de Comarapa]" class="w-full h-full object-cover opacity-30">
            </div>
            <div class="relative z-10 text-center p-8">
                <h1 class="text-4xl md:text-6xl font-extrabold tracking-tight drop-shadow-lg">Descubre un mundo de historias</h1>
                <p class="mt-4 text-lg md:text-2xl text-yellow-200 font-light">Tu biblioteca pública en Comarapa, Santa Cruz</p>
            </div>
        </header>

        <!-- Catálogo Público -->
        <main class="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
            <h2 class="text-3xl font-bold text-gray-800 mb-6">Nuestro Catálogo</h2>
            <div class="mb-6">
                <input type="text" id="public-search" placeholder="Buscar por título, autor o género..." class="w-full p-3 border border-gray-300 rounded-lg shadow-sm focus:ring-green-500 focus:border-green-500">
            </div>
            <div id="public-book-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                ${renderPublicBookList(appState.allBooks, '')}
            </div>
        </main>
    `;
}

function renderPublicBookList(books, searchTerm) {
    const filteredBooks = books.filter(book =>
        book.status === 'available' && (
            book.title.toLowerCase().includes(searchTerm) ||
            book.author.toLowerCase().includes(searchTerm) ||
            book.genre.toLowerCase().includes(searchTerm)
        )
    );

    if (filteredBooks.length === 0) return `<p class="text-gray-600 col-span-full">No se encontraron libros disponibles con ese criterio.</p>`;

    return filteredBooks.map(book => `
        <div class="bg-white p-6 rounded-lg shadow-md border border-gray-200">
            <h3 class="text-xl font-bold text-green-800">${book.title}</h3>
            <p class="text-gray-700 mt-2">por ${book.author}</p>
            <div class="mt-4"><span class="inline-block bg-yellow-200 text-yellow-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">${book.genre}</span></div>
        </div>
    `).join('');
}

function renderAdminDashboard() {
    const inventoryIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-book-copy"><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M22 6h-4"/><path d="M22 10h-4"/><path d="M22 14h-4"/><path d="M22 18h-4"/></svg>`;
    const loanedIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-book-user"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><circle cx="12" cy="8" r="2"/><path d="M15 13a3 3 0 1 0-6 0"/></svg>`;
    const overdueIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-book-warning"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`;

    const today = new Date().toISOString().split('T')[0];
    const loanedBooks = appState.allBooks.filter(b => b.status === 'loaned');
    const overdueBooks = loanedBooks.filter(b => b.dueDate && b.dueDate < today);

    return `
        <main class="max-w-7xl mx-auto py-10 px-4 sm:px-6 lg:px-8">
            <h1 class="text-3xl font-bold text-gray-900 mb-6">Panel de Administración</h1>
            <div class="border-b border-gray-300 mb-6">
                <nav class="-mb-px flex space-x-8" aria-label="Tabs">
                    <button data-action="admin-tab" data-tab="inventory" class="group inline-flex items-center py-4 px-1 border-b-2 font-medium text-sm ${appState.currentAdminTab === 'inventory' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}">
                        ${inventoryIcon}<span class="ml-2">Inventario (${appState.allBooks.length})</span>
                    </button>
                    <button data-action="admin-tab" data-tab="loaned" class="group inline-flex items-center py-4 px-1 border-b-2 font-medium text-sm ${appState.currentAdminTab === 'loaned' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}">
                        ${loanedIcon}<span class="ml-2">Prestados (${loanedBooks.length})</span>
                    </button>
                    <button data-action="admin-tab" data-tab="overdue" class="group inline-flex items-center py-4 px-1 border-b-2 font-medium text-sm ${appState.currentAdminTab === 'overdue' ? 'border-red-600 text-red-700' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}">
                        ${overdueIcon}<span class="ml-2">Vencidos (${overdueBooks.length})</span>
                    </button>
                </nav>
            </div>
            <div id="admin-tab-content">${renderAdminTabContent()}</div>
        </main>
    `;
}

function renderAdminTabContent() {
    if (appState.currentAdminTab === 'inventory') return renderInventoryTab();
    if (appState.currentAdminTab === 'loaned') return renderLoanedTab();
    if (appState.currentAdminTab === 'overdue') return renderOverdueTab();
    return '';
}

function renderInventoryTab() {
    return `
        <div class="bg-white p-6 rounded-lg shadow-md mb-8">
            <h2 class="text-2xl font-bold text-gray-800 mb-4">Añadir Nuevo Libro</h2>
            <form id="add-book-form" data-action="add-book">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                        <label for="title" class="block text-sm font-medium text-gray-700">Título</label>
                        <input type="text" id="title" name="title" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                    </div>
                    <div>
                        <label for="author" class="block text-sm font-medium text-gray-700">Autor</label>
                        <input type="text" id="author" name="author" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                    </div>
                    <div>
                        <label for="isbn" class="block text-sm font-medium text-gray-700">ISBN (Opcional)</label>
                        <input type="text" id="isbn" name="isbn" class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                    </div>
                    <div>
                        <label for="genre" class="block text-sm font-medium text-gray-700">Género</label>
                        <input type="text" id="genre" name="genre" required class="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-green-500 focus:ring-green-500 sm:text-sm">
                    </div>
                </div>
                <div class="mt-4 text-right">
                    <button type="submit" class="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500">Guardar Libro</button>
                </div>
            </form>
        </div>
        <h2 class="text-2xl font-bold text-gray-800 mb-4">Inventario Completo (${appState.allBooks.length})</h2>
        <div class="bg-white shadow-md rounded-lg overflow-hidden">
            <ul class="divide-y divide-gray-200">
                ${appState.allBooks.length > 0 ? appState.allBooks.map(renderBookItem).join('') : '<li class="p-4 text-gray-500">No hay libros en el inventario.</li>'}
            </ul>
        </div>
    `;
}

function renderLoanedTab() {
    const loanedBooks = appState.allBooks.filter(b => b.status === 'loaned');
    return `
        <h2 class="text-2xl font-bold text-gray-800 mb-4">Libros Prestados (${loanedBooks.length})</h2>
        <div class="bg-white shadow-md rounded-lg overflow-hidden">
            <ul class="divide-y divide-gray-200">
                ${loanedBooks.length > 0 ? loanedBooks.map(renderBookItem).join('') : '<li class="p-4 text-gray-500">No hay libros prestados actualmente.</li>'}
            </ul>
        </div>
    `;
}

function renderOverdueTab() {
    const today = new Date().toISOString().split('T')[0];
    const overdueBooks = appState.allBooks.filter(b => b.status === 'loaned' && b.dueDate && b.dueDate < today);
    return `
        <h2 class="text-2xl font-bold text-red-700 mb-4">Préstamos Vencidos (${overdueBooks.length})</h2>
        <div class="bg-white shadow-md rounded-lg overflow-hidden border border-red-300">
            <ul class="divide-y divide-gray-200">
                ${overdueBooks.length > 0 ? overdueBooks.map(renderBookItem).join('') : '<li class="p-4 text-gray-500">No hay préstamos vencidos.</li>'}
            </ul>
        </div>
    `;
}

function renderBookItem(book) {
    const isLoaned = book.status === 'loaned';
    const today = new Date().toISOString().split('T')[0];
    const isOverdue = isLoaned && book.dueDate && book.dueDate < today;
    const statusBadge = isOverdue ? `<span class="px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">Vencido</span>` : isLoaned ? `<span class="px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800">Prestado</span>` : `<span class="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">Disponible</span>`;

    return `
        <li class="p-4 hover:bg-gray-50">
            <div class="flex flex-col md:flex-row md:items-center md:justify-between">
                <div class="flex-1 min-w-0 mb-4 md:mb-0">
                    <p class="text-lg font-bold text-green-800 truncate">${book.title}</p>
                    <p class="text-sm text-gray-600">por ${book.author}</p>
                    <p class="text-sm text-gray-500">Género: ${book.genre || 'N/A'} | ISBN: ${book.isbn || 'N/A'}</p>
                    ${isLoaned ? `
                        <p class="text-sm text-gray-700 mt-1">Prestado a: <span class="font-medium">${book.borrowerName || 'N/A'}</span> (CI: ${book.borrowerCI || 'N/A'})</p>
                        <p class="text-sm ${isOverdue ? 'text-red-600 font-bold' : 'text-gray-700'}">Vence: ${book.dueDate ? new Date(book.dueDate + 'T00:00:00').toLocaleDateString('es-BO') : 'N/A'}</p>
                    ` : ''}
                </div>
                <div class="flex-shrink-0 flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
                    ${statusBadge}
                    ${!isLoaned ? `
                        <button data-action="open-checkout" data-id="${book.id}" class="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500">Prestar</button>
                    ` : `
                        <button data-action="return" data-id="${book.id}" class="inline-flex items-center px-3 py-2 border border-gray-300 text-sm leading-4 font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">Devolver</button>
                    `}
                    <button data-action="open-edit" data-id="${book.id}" class="inline-flex items-center px-3 py-2 border border-gray-300 text-sm leading-4 font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50">Editar</button>
                    <button data-action="delete" data-id="${book.id}" class="inline-flex items-center px-3 py-2 border border-red-300 text-sm leading-4 font-medium rounded-md shadow-sm text-red-700 bg-red-50 hover:bg-red-100">Eliminar</button>
                </div>
            </div>
        </li>
    `;
}

function renderModalContainer() { return `<div id="modal-container"></div>`; }
function renderToastContainer() { return `<div id="toast-container" class="fixed bottom-5 right-5 z-50 space-y-2"></div>`; }

// Eventos globales
function setupGlobalEventListeners() {
    const appEl = document.getElementById('app');
    if (!appEl) return;

    appEl.addEventListener('click', (e) => {
        let target = e.target.closest('[data-action]');
        if (!target) return;
        const action = target.dataset.action;
        const id = target.dataset.id;
        const book = appState.allBooks.find(b => b.id === id);

        switch (action) {
            case 'nav':
                appState.currentView = target.dataset.view;
                renderApp();
                break;
            case 'admin-tab':
                appState.currentAdminTab = target.dataset.tab;
                renderApp();
                break;
            case 'open-checkout':
                if (book) openCheckoutModal(book);
                break;
            case 'open-edit':
                if (book) openEditModal(book);
                break;
            case 'return':
                if (book) handleReturnBook(id);
                break;
            case 'delete':
                if (book && confirm(`¿Estás seguro de que quieres eliminar "${book.title}"? Esta acción es irreversible.`)) {
                    handleDeleteBook(id);
                }
                break;
            case 'close-modal':
                closeModal();
                break;
        }
    });

    appEl.addEventListener('submit', (e) => {
        e.preventDefault();
        let target = e.target.closest('[data-action]');
        if (!target) return;
        const action = target.dataset.action;
        const id = target.dataset.id;
        const formData = new FormData(target);
        const data = Object.fromEntries(formData.entries());

        switch (action) {
            case 'add-book':
                handleAddBook(data, target);
                break;
            case 'submit-checkout':
                handleSubmitCheckout(id, data);
                break;
            case 'submit-edit':
                handleSubmitEdit(id, data);
                break;
        }
    });

    appEl.addEventListener('input', (e) => {
        if (e.target.id === 'public-search') {
            const searchTerm = e.target.value.toLowerCase();
            const listEl = document.getElementById('public-book-list');
            if (listEl) listEl.innerHTML = renderPublicBookList(appState.allBooks, searchTerm);
        }
    });
}

// Acciones (con llamadas a dbApi)
async function handleAddBook(data, form) {
    const newBook = {
        title: data.title,
        author: data.author,
        isbn: data.isbn || null,
        genre: data.genre,
        status: 'available',
        borrowerName: null,
        borrowerCI: null,
        dueDate: null,
        addedAt: Timestamp.now()
    };
    try {
        await dbApi.addBook(appState.db, booksCollectionPath(appState.appId), newBook);
        showToast('Libro añadido exitosamente');
        form.reset();
    } catch (e) {
        showToast('Error al añadir libro', 'error');
    }
}

async function handleSubmitCheckout(bookId, data) {
    const updateData = { status: 'loaned', borrowerName: data.borrowerName, borrowerCI: data.borrowerCI, dueDate: data.dueDate };
    try {
        await dbApi.updateBook(appState.db, booksCollectionPath(appState.appId), bookId, updateData);
        closeModal();
        showToast('Préstamo registrado');
    } catch (e) {
        showToast('Error al registrar préstamo', 'error');
    }
}

async function handleSubmitEdit(bookId, data) {
    const updateData = { title: data.title, author: data.author, isbn: data.isbn, genre: data.genre };
    try {
        await dbApi.updateBook(appState.db, booksCollectionPath(appState.appId), bookId, updateData);
        closeModal();
        showToast('Libro actualizado');
    } catch (e) {
        showToast('Error al actualizar libro', 'error');
    }
}

async function handleReturnBook(bookId) {
    const updateData = { status: 'available', borrowerName: null, borrowerCI: null, dueDate: null };
    try {
        await dbApi.updateBook(appState.db, booksCollectionPath(appState.appId), bookId, updateData);
        showToast('Libro devuelto');
    } catch (e) {
        showToast('Error al devolver libro', 'error');
    }
}

async function handleDeleteBook(bookId) {
    try {
        await dbApi.deleteBook(appState.db, booksCollectionPath(appState.appId), bookId);
        showToast('Libro eliminado');
    } catch (e) {
        showToast('Error al eliminar libro', 'error');
    }
}

// Inicialización principal
export async function start({ appId, firebaseConfig, initialAuthToken }) {
    appState.appId = appId;

    await initFirebase({ firebaseConfig, appId, initialAuthToken, onAuthReady: async ({ app, db, auth, userId }) => {
        appState.app = app; appState.db = db; appState.auth = auth; appState.userId = userId;

        try {
            // Sembrar si está vacío
            try {
                const result = await dbApi.seedDatabaseIfEmpty(db, booksCollectionPath(appId));
                if (result && result.seeded) showToast(`Se cargaron ${result.count} libros de ejemplo.`);
            } catch (e) {
                console.warn('No se pudo sembrar automáticamente:', e);
            }

            // Listener
            if (appState.unsubscribeListener) appState.unsubscribeListener();
            appState.unsubscribeListener = dbApi.setupBookListener(db, booksCollectionPath(appId), (books) => {
                appState.allBooks = books;
                renderApp();
            });

            renderApp();
            setupGlobalEventListeners();
        } catch (e) {
            console.error('Error inicializando la lógica de la app:', e);
        }
    }});
}
