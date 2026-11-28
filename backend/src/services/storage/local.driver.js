'use strict';

const fs = require('fs/promises');
const path = require('path');
const env = require('../../config/env');

// Relative paths are resolved from the backend folder, whatever folder the server starts in.
const UPLOAD_ROOT = path.resolve(__dirname, '..', '..', '..', env.upload.dir);

const DIRS = {
  avatars: path.join(UPLOAD_ROOT, 'avatars'),
  receipts: path.join(UPLOAD_ROOT, 'receipts'),
};

/** Store a file. Fails when a file with the same name already exists. */
async function put(kind, filename, buffer) {
  await fs.mkdir(DIRS[kind], { recursive: true });
  await fs.writeFile(path.join(DIRS[kind], path.basename(filename)), buffer, { flag: 'wx' });
}

/** Delete a file. A file that is already gone is not an error. */
async function remove(kind, filename) {
  try {
    await fs.unlink(path.join(DIRS[kind], path.basename(filename)));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

/** Resolve the file content as a Buffer, or null when the file does not exist. */
async function read(kind, filename) {
  try {
    return await fs.readFile(path.join(DIRS[kind], path.basename(filename)));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

/** Resolve the names of all stored files of this kind. */
async function list(kind) {
  try {
    return await fs.readdir(DIRS[kind]);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

module.exports = { UPLOAD_ROOT, put, remove, read, list };
