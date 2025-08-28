const mysql = require('mysql2');

// configurar el pool de conexiones
const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '', 
  database: 'testdb',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// convierte el pool a promesas para usar async/await
const promisePool = pool.promise();

// Función para inicializar la base de datos (version mejorada)
async function inicializarBaseDeDatos() {
  let connection;
  
  try {
    // se usa conexion normal para comandos DDL (creacion de BD y tablas)
    connection = mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      multipleStatements: true
    });
    
    // promisificar la conexion
    const connectPromise = () => new Promise((resolve, reject) => {
      connection.connect(err => {
        if (err) reject(err);
        else resolve();
      });
    });
    
    await connectPromise();
    
    console.log('Conexion a MySQL establecida, creando base de datos...');
    
    // promisificar las queries
    const queryPromise = (sql) => new Promise((resolve, reject) => {
      connection.query(sql, (err, results) => {
        if (err) reject(err);
        else resolve(results);
      });
    });
    
    // crear base de datos si no existe
    await queryPromise('CREATE DATABASE IF NOT EXISTS testdb');
    await queryPromise('USE testdb');
    
    // crear tabla productos si no existe
    await queryPromise(`
      CREATE TABLE IF NOT EXISTS productos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        precio DECIMAL(10, 2) NOT NULL,
        descripcion TEXT,
        fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('Base de datos y tabla creadas/verificadas');
    
    // verificar si hay datos usando el pool de promesas
    try {
      const [rows] = await promisePool.execute('SELECT COUNT(*) as count FROM productos');
      
      if (rows[0].count === 0) {
        console.log('Insertando datos de ejemplo...');
        await promisePool.execute(`
          INSERT INTO productos (nombre, precio, descripcion) VALUES
          ('Collar para perro', 15.000, 'Collar para perro de alta calidad'),
          ('Comida para gato', 10.000, 'Comida para gato de alta calidad'),
          ('Juguete para perro', 7.000, 'Juguete para perro de alta calidad'),
          ('Transportadora para gato', 29.000, 'Transportadora para gato de alta calidad'),
          ('Arena para gato', 8.000, 'Arena para gato de alta calidad'),
          ('Camita para perro', 24.000, 'Camita para perro de alta calidad'),
          ('Pescado seco para pez', 5.000, 'Pescado seco para pez de alta calidad'),
          ('Hueso de goma para perro', 3.000, 'Hueso de goma para perro de alta calidad'),
          ('Rascador de sisal para gato', 19.000, 'Rascador de sisal para gato de alta calidad'),
          ('Túnel de juego para gatos', 14.000, 'Túnel de juego para gatos de alta calidad')
        `);
        console.log('Datos de ejemplo insertados correctamente');
      }
    } catch (error) {
      console.log('Insertando datos con método alternativo...');
      // si falla, usar la conexion normal
      await queryPromise(`
        INSERT INTO productos (nombre, precio, descripcion) VALUES
        ('Collar para perro', 15.000, 'Collar para perro de alta calidad'),
        ('Comida para gato', 10.000, 'Comida para gato de alta calidad'),
        ('Juguete para perro', 7.000, 'Juguete para perro de alta calidad'),
        ('Transportadora para gato', 29.000, 'Transportadora para gato de alta calidad'),
        ('Arena para gato', 8.000, 'Arena para gato de alta calidad'),
        ('Camita para perro', 24.000, 'Camita para perro de alta calidad'),
        ('Pescado seco para pez', 5.000, 'Pescado seco para pez de alta calidad'),
        ('Hueso de goma para perro', 3.000, 'Hueso de goma para perro de alta calidad'),
        ('Rascador de sisal para gato', 19.000, 'Rascador de sisal para gato de alta calidad'),
        ('Túnel de juego para gatos', 14.000, 'Túnel de juego para gatos de alta calidad')
      `);
    }
    
    console.log('Base de datos inicializada correctamente');
    
  } catch (error) {
    console.error('Error al inicializar la base de datos:', error.message);
    
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('ERROR: Verifica el usuario y contraseña de MySQL en database.js');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('ERROR: MySQL no está ejecutándose');
    } else {
      console.error('Error:', error.message);
    }
    throw error;
  } finally {
    if (connection) {
      connection.end();
    }
  }
}

module.exports = {
  promisePool,
  inicializarBaseDeDatos
};