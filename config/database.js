const mysql = require('mysql2');
const dotenv = require('dotenv');
dotenv.config();

const pool = mysql.createPool({
    host:     process.env.DB_HOST     || 'localhost',
    port:     process.env.DB_PORT     || 3306,
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME     || 'course_registration_system',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const promisePool = pool.promise();

// Test connection
pool.getConnection((err, conn) => {
    if (err) {
        console.error('❌ Database connection failed:', err.message);
        console.error('   Check your .env DB_* settings and ensure MySQL is running.');
    } else {
        console.log('✅ MySQL connected successfully');
        conn.release();
    }
});

module.exports = promisePool;
