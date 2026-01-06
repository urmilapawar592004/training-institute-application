const mysql = require('mysql2/promise');

async function checkMySQL() {
    console.log('🔍 Checking MySQL installation and configuration...\n');
    
    // Common MySQL configurations
    const configs = [
        { host: 'localhost', port: 3306, user: 'root', password: 'urmila@123' },
        { host: 'localhost', port: 3306, user: 'root', password: 'urmila@123' },
        { host: 'localhost', port: 3306, user: 'root', password: 'root' },
        { host: 'localhost', port: 3307, user: 'root', password: 'urmila@123' },
        { host: '127.0.0.1', port: 3306, user: 'root', password: 'urmila@123' },
        { host: 'localhost', port: 3306, user: 'root', password: 'admin' }
    ];
    
    for (let i = 0; i < configs.length; i++) {
        const config = configs[i];
        try {
            console.log(`Testing config ${i + 1}: ${config.host}:${config.port}, user: ${config.user}, password: "${config.password}"`);
            const connection = await mysql.createConnection(config);
            console.log(`✅ SUCCESS! MySQL is running on ${config.host}:${config.port}`);
            
            // Check if our database exists
            const [databases] = await connection.execute('SHOW DATABASES LIKE "training_institute"');
            if (databases.length > 0) {
                console.log('✅ Database "training_institute" exists');
            } else {
                console.log('❌ Database "training_institute" does not exist - you need to run the setup.sql');
            }
            
            await connection.end();
            return config;
        } catch (error) {
            console.log(`❌ Failed: ${error.message}`);
        }
    }
    
    console.log('\n❌ Could not connect to MySQL. Please check:');
    console.log('1. Is MySQL installed and running?');
    console.log('2. If using XAMPP/WAMP, start MySQL from control panel');
    console.log('3. Check if MySQL is on a different port (like 3307)');
    console.log('4. Try running this as Administrator');
    
    return null;
}

checkMySQL();
