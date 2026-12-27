import fs from 'fs';
import archiver from 'archiver';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create output directory if it doesn't exist
const outputDir = path.join(__dirname, '../dist');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir);
}

// Create a file to stream archive data to
const output = fs.createWriteStream(path.join(outputDir, 'project.zip'));
const archive = archiver('zip', {
  zlib: { level: 9 }, // Sets the compression level
});

// Listen for all archive data to be written
output.on('close', function () {
  console.log(`Archive created successfully! Size: ${(archive.pointer() / 1024 / 1024).toFixed(2)} MB`);
});

// Good practice to catch warnings (ie stat failures and other non-blocking errors)
archive.on('warning', function (err) {
  if (err.code === 'ENOENT') {
    console.warn('Warning:', err);
  } else {
    throw err;
  }
});

// Good practice to catch this error explicitly
archive.on('error', function (err) {
  throw err;
});

// Pipe archive data to the file
archive.pipe(output);

// Add files and directories to the archive
archive.glob('**/*', {
  ignore: ['node_modules/**', 'dist/**', '.git/**', '*.zip', '**/.env', '**/.env.*'],
});

// Finalize the archive
archive.finalize();
