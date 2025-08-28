const express = require('express');
const { promisePool, inicializarBaseDeDatos } = require('./server');

const app = express();
app.use(express.json());
app.use(express.static('public')); // esta linea trae lo realizado en la carpeta de public donde tenemos html css y script

const PORT = process.env.PORT || 3000;

// middleware para log de solicitudes
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
  next();
});

// 5. implementacion de una ruta para consultar Datos
app.get('/productos', async (req, res) => {
  console.log('Solicitud recibida para obtener todos los productos');
  
  try {
    // ejecutar consulta a la base de datos
    const [rows] = await promisePool.execute('SELECT * FROM productos');
    
    console.log(`Se encontraron ${rows.length} productos`);
    
    // formatear precios para consistencia
    const productosFormateados = rows.map(producto => ({
      ...producto,
      precio: parseFloat(producto.precio)
    }));
    
    // enviar respuesta con los datos
    res.json({
      success: true,
      data: productosFormateados,
      count: rows.length
    });
    
  } catch (error) {
    // 6. manejo de Errores
    console.error('Error al obtener productos:', error.message);
    
    // determinar el tipo de error y enviar respuesta apropiada
    if (error.code === 'ER_NO_SUCH_TABLE') {
      res.status(500).json({
        success: false,
        error: 'La tabla de productos no existe',
        message: 'Por favor, verifica la configuración de la base de datos'
      });
    } else if (error.code === 'ECONNREFUSED') {
      res.status(503).json({
        success: false,
        error: 'Error de conexión a la base de datos',
        message: 'El servidor de base de datos no está disponible'
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Error interno del servidor',
        message: error.message
      });
    }
  }
});

// ruta para obtener un producto por ID
app.get('/productos/:id', async (req, res) => {
  const productId = req.params.id;
  console.log(`Solicitud recibida para obtener producto con ID: ${productId}`);
  
  // vlidar que el ID sea un numero
  if (isNaN(productId)) {
    return res.status(400).json({
      success: false,
      error: 'ID inválido',
      message: 'El ID del producto debe ser un número'
    });
  }
  
  try {
    const [rows] = await promisePool.execute(
      'SELECT * FROM productos WHERE id = ?', 
      [productId]
    );
    
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Producto no encontrado',
        message: `No se encontró ningún producto con ID ${productId}`
      });
    }
    
    // formatear precio para consistencia
    const producto = {
      ...rows[0],
      precio: parseFloat(rows[0].precio)
    };
    
    res.json({
      success: true,
      data: producto
    });
    
  } catch (error) {
    console.error(`Error al obtener producto ${productId}:`, error.message);
    
    res.status(500).json({
      success: false,
      error: 'Error al obtener el producto',
      message: error.message
    });
  }
});

// ruta para crear un nuevo producto
app.post('/productos', async (req, res) => {
  console.log('Solicitud recibida para crear nuevo producto');
  
  const { nombre, precio, descripcion } = req.body;
  
  // validar datos requeridos
  if (!nombre || !precio) {
    return res.status(400).json({
      success: false,
      error: 'Datos incompletos',
      message: 'El nombre y precio son obligatorios'
    });
  }
  
  // validar que el precio sea un numero valido
  if (isNaN(parseFloat(precio)) || parseFloat(precio) <= 0) {
    return res.status(400).json({
      success: false,
      error: 'Precio inválido',
      message: 'El precio debe ser un número válido mayor a 0'
    });
  }
  
  // validar longitud del nombre
  if (nombre.length > 100) {
    return res.status(400).json({
      success: false,
      error: 'Nombre demasiado largo',
      message: 'El nombre no puede exceder los 100 caracteres'
    });
  }
  
  try {
    const [result] = await promisePool.execute(
      'INSERT INTO productos (nombre, precio, descripcion) VALUES (?, ?, ?)',
      [nombre, parseFloat(precio), descripcion || '']
    );
    
    console.log(`Producto creado con ID: ${result.insertId}`);
    
    // obtener el producto recien creado para devolverlo en la respuesta
    const [rows] = await promisePool.execute(
      'SELECT * FROM productos WHERE id = ?',
      [result.insertId]
    );
    
    res.status(201).json({
      success: true,
      message: 'Producto creado exitosamente',
      data: {
        ...rows[0],
        precio: parseFloat(rows[0].precio)
      }
    });
    
  } catch (error) {
    console.error('Error al crear producto:', error.message);
    
    if (error.code === 'ER_DATA_TOO_LONG') {
      res.status(400).json({
        success: false,
        error: 'Datos demasiado largos',
        message: 'Algunos campos exceden la longitud permitida'
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Error al crear el producto',
        message: error.message
      });
    }
  }
});

// ruta para actualizar un producto existente
app.put('/productos/:id', async (req, res) => {
  const productId = req.params.id;
  console.log(`Solicitud recibida para actualizar producto con ID: ${productId}`);
  
  const { nombre, precio, descripcion } = req.body;
  
  // validar que el ID sea un numero
  if (isNaN(productId)) {
    return res.status(400).json({
      success: false,
      error: 'ID inválido',
      message: 'El ID del producto debe ser un número'
    });
  }
  
  // validar que al menos un campo sea proporcionado
  if (!nombre && !precio && !descripcion) {
    return res.status(400).json({
      success: false,
      error: 'Datos insuficientes',
      message: 'Debe proporcionar al menos un campo para actualizar (nombre, precio o descripcion)'
    });
  }
  
  // validar que el precio sea un numero valido si se proporciona
  if (precio && (isNaN(parseFloat(precio)) || parseFloat(precio) <= 0)) {
    return res.status(400).json({
      success: false,
      error: 'Precio inválido',
      message: 'El precio debe ser un número válido mayor a 0'
    });
  }
  
  try {
    // verificar si el producto existe
    const [existingRows] = await promisePool.execute(
      'SELECT * FROM productos WHERE id = ?',
      [productId]
    );
    
    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Producto no encontrado',
        message: `No se encontró ningún producto con ID ${productId}`
      });
    }
    
    // construir la consulta de actualización dinamicamente
    let updateFields = [];
    let queryParams = [];
    
    if (nombre) {
      updateFields.push('nombre = ?');
      queryParams.push(nombre);
    }
    
    if (precio) {
      updateFields.push('precio = ?');
      queryParams.push(parseFloat(precio));
    }
    
    if (descripcion !== undefined) {
      updateFields.push('descripcion = ?');
      queryParams.push(descripcion);
    }
    
    queryParams.push(productId);
    
    const updateQuery = `UPDATE productos SET ${updateFields.join(', ')} WHERE id = ?`;
    
    await promisePool.execute(updateQuery, queryParams);
    
    // obtener el producto actualizado
    const [updatedRows] = await promisePool.execute(
      'SELECT * FROM productos WHERE id = ?',
      [productId]
    );
    
    console.log(`Producto con ID ${productId} actualizado correctamente`);
    
    res.json({
      success: true,
      message: 'Producto actualizado exitosamente',
      data: {
        ...updatedRows[0],
        precio: parseFloat(updatedRows[0].precio)
      }
    });
    
  } catch (error) {
    console.error(`Error al actualizar producto ${productId}:`, error.message);
    
    res.status(500).json({
      success: false,
      error: 'Error al actualizar el producto',
      message: error.message
    });
  }
});

// ruta para eliminar un producto
app.delete('/productos/:id', async (req, res) => {
  const productId = req.params.id;
  console.log(`Solicitud recibida para eliminar producto con ID: ${productId}`);
  
  // validar que el ID sea un número
  if (isNaN(productId)) {
    return res.status(400).json({
      success: false,
      error: 'ID inválido',
      message: 'El ID del producto debe ser un número'
    });
  }
  
  try {
    // verificar si el producto existe
    const [existingRows] = await promisePool.execute(
      'SELECT * FROM productos WHERE id = ?',
      [productId]
    );
    
    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Producto no encontrado',
        message: `No se encontró ningún producto con ID ${productId}`
      });
    }
    
    // eliminar el producto
    await promisePool.execute(
      'DELETE FROM productos WHERE id = ?',
      [productId]
    );
    
    console.log(`Producto con ID ${productId} eliminado correctamente`);
    
    res.json({
      success: true,
      message: 'Producto eliminado exitosamente',
      data: {
        id: parseInt(productId),
        nombre: existingRows[0].nombre
      }
    });
    
  } catch (error) {
    console.error(`Error al eliminar producto ${productId}:`, error.message);
    
    res.status(500).json({
      success: false,
      error: 'Error al eliminar el producto',
      message: error.message
    });
  }
});

// ruta principal
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '¡API de productos para mascotas funcionando correctamente!',
    endpoints: {
      obtenerProductos: 'GET /productos',
      obtenerProducto: 'GET /productos/:id',
      crearProducto: 'POST /productos',
      actualizarProducto: 'PUT /productos/:id',
      eliminarProducto: 'DELETE /productos/:id'
    },
    instrucciones: 'Visite /productos para ver la lista de productos'
  });
});

// manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint no encontrado',
    message: `La ruta ${req.originalUrl} no existe en este servidor`,
    sugerencia: 'Consulte / para ver los endpoints disponibles'
  });
});

// manejo global de errores
app.use((error, req, res, next) => {
  console.error('Error global no manejado:', error);
  
  res.status(500).json({
    success: false,
    error: 'Error interno del servidor',
    message: 'Ocurrió un error inesperado. Por favor, intenta nuevamente.'
  });
});

// inicializar la base de datos y luego iniciar el servidor
async function iniciarServidor() {
  try {
    await inicializarBaseDeDatos();
    
    app.listen(PORT, () => {
      console.log(`=================================`);
      console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
      console.log(`=================================`);
      console.log(`Endpoints disponibles:`);
      console.log(`- GET    / → Información de la API`);
      console.log(`- GET    /productos → Obtener todos los productos`);
      console.log(`- GET    /productos/:id → Obtener un producto específico`);
      console.log(`- POST   /productos → Crear un nuevo producto`);
      console.log(`- PUT    /productos/:id → Actualizar un producto existente`);
      console.log(`- DELETE /productos/:id → Eliminar un producto`);
      console.log(`=================================`);
      console.log('Ejecución y Verificación:');
      console.log('Abre tu navegador o Postman y visita:');
      console.log(`http://localhost:${PORT}/productos`);
      console.log(`=================================`);
    });
    
  } catch (error) {
    console.error('No se pudo iniciar el servidor:', error.message);
    console.error('Asegúrate de que MySQL esté ejecutándose y las credenciales sean correctas');
    process.exit(1);
  }
}

iniciarServidor();