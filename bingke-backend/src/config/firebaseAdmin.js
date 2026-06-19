const path = require('path');
const admin = require('firebase-admin');

function getServiceAccountPath() {
    return process.env.FIREBASE_SERVICE_ACCOUNT_PATH
        || path.resolve(__dirname, '../../../sveltekit-dashboard/bingkealfajar-ace0c-firebase-adminsdk-fbsvc-84862a2067.json');
}

function getFirebaseAdmin() {
    if (admin.apps.length > 0) {
        return admin;
    }

    const serviceAccountPath = getServiceAccountPath();
    const serviceAccount = require(serviceAccountPath);

    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });

    return admin;
}

module.exports = { getFirebaseAdmin };
