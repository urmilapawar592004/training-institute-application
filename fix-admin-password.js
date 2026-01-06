const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function fixAdminPassword() {
    let connection;
    
    try {
        // Create database connection
        connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'urmila@123',
            database: 'training_institute'
        });

        console.log('✅ Connected to database successfully');

        // Hash the password 'urmila' with bcrypt
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash('urmila', saltRounds);
        
        console.log('🔐 New hashed password:', hashedPassword);

        // Update the admin password
        const [result] = await connection.execute(
            'UPDATE users SET password = ? WHERE email = ? AND role = ?',
            [hashedPassword, 'admin1@training.com', 'admin']
        );

        if (result.affectedRows > 0) {
            console.log('✅ Admin password updated successfully!');
            
            // Verify the update worked
            const [users] = await connection.execute(
                'SELECT password FROM users WHERE email = ? AND role = ?',
                ['admin1@training.com', 'admin']
            );
            
            const isValidPassword = await bcrypt.compare('urmila', users[0].password);
            console.log('✅ Password verification test:', isValidPassword ? 'SUCCESS' : 'FAILED');
            
            if (isValidPassword) {
                console.log('\n🎉 SUCCESS! You can now login with:');
                console.log('Email: admin1@training.com');
                console.log('Password: urmila');
            }
        } else {
            console.log('❌ No admin user found to update');
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

fixAdminPassword();
