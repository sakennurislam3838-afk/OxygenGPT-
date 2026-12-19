
const { spawn } = require("child_process");

const MODEL_PATH =
  process.env.OXYGEN_MODEL_PATH || "./models/oxygen.gguf";

function generate(prompt) {
  return new Promise((resolve, reject) => {
    const engine = spawn(
      "llama-cli",
      [
        "-m", MODEL_PATH,
        "-p", prompt,
        "-n", "512",
        "--temp", "0.7"
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );

    let output = "";
    let errors = "";

    engine.stdout.on("data", chunk => {
      output += chunk.toString();
    });

    engine.stderr.on("data", chunk => {
      errors += chunk.toString();
    });

    engine.on("error", reject);

    engine.on("close", code => {
      if (code !== 0) {
        return reject(
          new Error(errors || "Oxygen engine failed")
        );
      }

      resolve(output.trim());
    });
  });
}

module.exports = { generate };
