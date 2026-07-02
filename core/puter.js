import { puter } from '@heyputer/puter.js';

async function main() {
    const response = await puter.ai.chat("Hallo!", {
        model: "claude-sonnet-5"
    });

    console.log(response);
}

main();
