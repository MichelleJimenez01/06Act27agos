// Función para obtener productos desde la API
async function cargarProductos() {
    const loadingElement = document.getElementById('loading');
    const productosContainer = document.getElementById('productos-container');
    const errorElement = document.getElementById('error-message');
    
    try {
        // Mostrar estado de carga
        loadingElement.classList.remove('hidden');
        productosContainer.innerHTML = '';
        errorElement.classList.add('hidden');
        
        // Hacer petición a la API
        const response = await fetch('/productos');
        const data = await response.json();
        
        if (data.success) {
            // Ocultar carga y mostrar productos
            loadingElement.classList.add('hidden');
            mostrarProductos(data.data);
        } else {
            throw new Error(data.message || 'Error al cargar productos');
        }
    } catch (error) {
        console.error('Error:', error);
        loadingElement.classList.add('hidden');
        errorElement.textContent = `Error: ${error.message}. Por favor, recarga la página.`;
        errorElement.classList.remove('hidden');
    }
}

// Función para mostrar productos en el grid
function mostrarProductos(productos) {
    const productosContainer = document.getElementById('productos-container');
    
    if (productos.length === 0) {
        productosContainer.innerHTML = `
            <div class="no-products">
                <p>No hay productos disponibles en este momento.</p>
            </div>
        `;
        return;
    }
    
    productosContainer.innerHTML = productos.map(producto => `
        <div class="producto-card">
            <div class="producto-imagen">
                ${obtenerEmojiProducto(producto.nombre)}
            </div>
            <h3 class="producto-nombre">${producto.nombre}</h3>
            <div class="producto-precio">$${producto.precio.toLocaleString()}</div>
            <p class="producto-descripcion">${producto.descripcion}</p>
            <div class="producto-id">ID: ${producto.id}</div>
        </div>
    `).join('');
}

// Función para asignar emojis según el tipo de producto
function obtenerEmojiProducto(nombre) {
    const emojis = {
        'collar': '🐕‍🦺',
        'comida': '🍗',
        'juguete': '🎾',
        'transportadora': '📦',
        'arena': '🐾',
        'camita': '🛏️',
        'pescado': '🐟',
        'hueso': '🦴',
        'rascador': '🐈',
        'túnel': '🌀',
        'default': '🐶'
    };
    
    const nombreLower = nombre.toLowerCase();
    for (const [key, emoji] of Object.entries(emojis)) {
        if (nombreLower.includes(key) && key !== 'default') {
            return emoji;
        }
    }
    return emojis.default;
}

// Cargar productos cuando la página esté lista
document.addEventListener('DOMContentLoaded', () => {
    cargarProductos();
    
    // Opcional: Agregar botón de recarga
    const header = document.querySelector('.header');
    const reloadButton = document.createElement('button');
    reloadButton.textContent = '🔄 Actualizar';
    reloadButton.style.cssText = `
        background: #6a7fdb;
        color: white;
        border: none;
        padding: 10px 15px;
        border-radius: 20px;
        cursor: pointer;
        margin-top: 10px;
        font-size: 14px;
    `;
    reloadButton.onclick = cargarProductos;
    header.appendChild(reloadButton);
});