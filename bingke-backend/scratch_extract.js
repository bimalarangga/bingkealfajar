const fs = require('fs');
const path = require('path');

const logFile = 'C:\\Users\\user\\.gemini\\antigravity\\brain\\e2020c3c-03f6-4a25-875a-11eb200bd246\\.system_generated\\logs\\overview.txt';

if (!fs.existsSync(logFile)) {
    console.error('Log file not found:', logFile);
    process.exit(1);
}

const content = fs.readFileSync(logFile, 'utf8');
const lines = content.split('\n');

let latestChatViewModel = null;
let latestChatScreen = null;

for (const line of lines) {
    if (!line.trim()) continue;
    try {
        const obj = JSON.parse(line.trim());
        if (obj.tool_calls) {
            for (const call of obj.tool_calls) {
                if (call.name === 'write_to_file') {
                    const targetFile = call.args.TargetFile;
                    if (targetFile.includes('ChatViewModel.kt')) {
                        latestChatViewModel = call.args.CodeContent;
                    }
                    if (targetFile.includes('ChatScreen.kt')) {
                        latestChatScreen = call.args.CodeContent;
                    }
                }
            }
        }
    } catch (e) {
        // Not JSON
    }
}

const outputDir = 'd:\\bingke_alfajar\\app\\src\\main\\java\\com\\bima222102457\\bingke_alfajar\\ui\\screens\\chat';
fs.mkdirSync(outputDir, { recursive: true });

if (latestChatViewModel) {
    fs.writeFileSync(path.join(outputDir, 'ChatViewModel.kt'), latestChatViewModel, 'utf8');
    console.log('Successfully restored ChatViewModel.kt!');
} else {
    console.log('ChatViewModel.kt not found in logs.');
}

if (latestChatScreen) {
    fs.writeFileSync(path.join(outputDir, 'ChatScreen.kt'), latestChatScreen, 'utf8');
    console.log('Successfully restored ChatScreen.kt!');
} else {
    console.log('ChatScreen.kt not found in logs.');
}
