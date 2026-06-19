const fs = require('fs');
const path = require('path');
const http = require('http');

function fetchNgrokUrl() {
    return new Promise((resolve, reject) => {
        const req = http.get('http://127.0.0.1:4040/api/tunnels', (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    const tunnel = parsed.tunnels.find(t => t.proto === 'https');
                    if (tunnel && tunnel.public_url) {
                        resolve(tunnel.public_url);
                    } else {
                        reject(new Error('No HTTPS tunnel found in Ngrok response.'));
                    }
                } catch (e) {
                    reject(new Error(`Failed to parse Ngrok JSON: ${e.message}`));
                }
            });
        });

        req.on('error', (err) => {
            reject(new Error(`Could not connect to Ngrok local API: ${err.message}`));
        });

        req.setTimeout(2000, () => {
            req.destroy();
            reject(new Error('Ngrok connection timed out after 2000ms.'));
        });
    });
}

async function run() {
    console.log('[Ngrok Updater] Checking for active Ngrok session...');
    try {
        const publicUrl = await fetchNgrokUrl();
        console.log(`[Ngrok Updater] Found active Ngrok public URL: ${publicUrl}`);

        // 1. Update backend .env file
        const envPath = path.resolve(__dirname, '..', '.env');
        if (fs.existsSync(envPath)) {
            let envContent = fs.readFileSync(envPath, 'utf8');
            const targetRedirectValue = `MIDTRANS_FINISH_REDIRECT_URL=${publicUrl}/api/v1/orders/finish`;

            // Check if it already exists to avoid redundant writes and nodemon infinite loops
            if (envContent.includes(targetRedirectValue)) {
                console.log('[Ngrok Updater] Backend .env is already configured with correct Ngrok URL.');
            } else {
                if (envContent.includes('MIDTRANS_FINISH_REDIRECT_URL=')) {
                    envContent = envContent.replace(/MIDTRANS_FINISH_REDIRECT_URL=.*/, targetRedirectValue);
                } else {
                    envContent += `\n${targetRedirectValue}`;
                }
                fs.writeFileSync(envPath, envContent, 'utf8');
                console.log('[Ngrok Updater] Updated MIDTRANS_FINISH_REDIRECT_URL in backend .env.');
            }
        } else {
            console.warn('[Ngrok Updater] Backend .env file not found.');
        }

        // 2. Update SvelteKit auth.js
        const authJsPath = path.resolve(__dirname, '..', '..', 'sveltekit-dashboard', 'src', 'lib', 'stores', 'auth.js');
        if (fs.existsSync(authJsPath)) {
            let authJsContent = fs.readFileSync(authJsPath, 'utf8');
            const targetBaseUrl = `export const API_BASE_URL = '${publicUrl}';`;

            if (authJsContent.includes(targetBaseUrl)) {
                console.log('[Ngrok Updater] SvelteKit auth.js is already configured with correct Ngrok URL.');
            } else {
                authJsContent = authJsContent.replace(/export const API_BASE_URL = '.*';/, targetBaseUrl);
                fs.writeFileSync(authJsPath, authJsContent, 'utf8');
                console.log('[Ngrok Updater] Updated API_BASE_URL in SvelteKit auth.js.');
            }
        } else {
            console.warn('[Ngrok Updater] SvelteKit auth.js file not found at path:', authJsPath);
        }

        // 3. Update Android RetrofitInstance.kt (Kotlin)
        const retrofitKtPath = path.resolve(__dirname, '..', '..', '..', 'bingke_alfajar', 'app', 'src', 'main', 'java', 'com', 'bima222102457', 'bingke_alfajar', 'data', 'api', 'RetrofitInstance.kt');
        if (fs.existsSync(retrofitKtPath)) {
            let ktContent = fs.readFileSync(retrofitKtPath, 'utf8');
            const targetKtBaseUrl = `private const val BASE_URL = "${publicUrl}/api/v1/"`;

            if (ktContent.includes(targetKtBaseUrl)) {
                console.log('[Ngrok Updater] Android RetrofitInstance.kt is already configured with correct Ngrok URL.');
            } else {
                ktContent = ktContent.replace(/private const val BASE_URL = ".*"/, targetKtBaseUrl);
                fs.writeFileSync(retrofitKtPath, ktContent, 'utf8');
                console.log('[Ngrok Updater] Updated BASE_URL in Android RetrofitInstance.kt.');
            }
        } else {
            console.warn('[Ngrok Updater] Android RetrofitInstance.kt file not found.');
        }

        // 4. Update Android RetrofitClient.java (Java)
        const retrofitJavaPath = path.resolve(__dirname, '..', '..', '..', 'bingke_alfajar', 'app', 'src', 'main', 'java', 'com', 'bima222102457', 'bingke_alfajar', 'api', 'RetrofitClient.java');
        if (fs.existsSync(retrofitJavaPath)) {
            let javaContent = fs.readFileSync(retrofitJavaPath, 'utf8');
            const targetJavaBaseUrl = `private static final String BASE_URL = "${publicUrl}/api/v1/";`;

            if (javaContent.includes(targetJavaBaseUrl)) {
                console.log('[Ngrok Updater] Android RetrofitClient.java is already configured with correct Ngrok URL.');
            } else {
                javaContent = javaContent.replace(/private static final String BASE_URL = ".*";/, targetJavaBaseUrl);
                fs.writeFileSync(retrofitJavaPath, javaContent, 'utf8');
                console.log('[Ngrok Updater] Updated BASE_URL in Android RetrofitClient.java.');
            }
        } else {
            console.warn('[Ngrok Updater] Android RetrofitClient.java file not found.');
        }

        console.log('[Ngrok Updater] All configuration files are successfully synchronized with Ngrok!');
    } catch (error) {
        console.warn(`[Ngrok Updater] Skipped automatic synchronization: ${error.message}`);
        console.log('[Ngrok Updater] Ensure Ngrok is running (ngrok http 3000) and web portal is active at http://127.0.0.1:4040.');
    }
}

module.exports = { run };

if (require.main === module) {
    run();
}

