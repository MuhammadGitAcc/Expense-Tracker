'use strict';

const { createClient } = require('@supabase/supabase-js');
const env = require('../../config/env');

let client = null;

/** The storage bucket for this kind of file. The client is created on first use. */
function bucket(kind) {
  if (!client) {
    client = createClient(env.storage.supabaseUrl, env.storage.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  const name = kind === 'avatars' ? env.storage.avatarsBucket : env.storage.receiptsBucket;
  return client.storage.from(name);
}

function isNotFound(error) {
  return (
    error.status === 404 ||
    String(error.statusCode) === '404' ||
    /not.?found/i.test(error.message || '')
  );
}

/** Store a file. Fails when a file with the same name already exists. */
async function put(kind, filename, buffer, contentType) {
  const { error } = await bucket(kind).upload(filename, buffer, { contentType, upsert: false });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
}

/** Delete a file. A file that is already gone is not an error. */
async function remove(kind, filename) {
  const { error } = await bucket(kind).remove([filename]);
  if (error) throw new Error(`Storage delete failed: ${error.message}`);
}

/** Resolve the file content as a Buffer, or null when the file does not exist. */
async function read(kind, filename) {
  const { data, error } = await bucket(kind).download(filename);
  if (error) {
    if (isNotFound(error)) return null;
    throw new Error(`Storage download failed: ${error.message}`);
  }
  return Buffer.from(await data.arrayBuffer());
}

/** Resolve the names of all stored files of this kind. */
async function list(kind) {
  const pageSize = 100;
  const names = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await bucket(kind).list('', { limit: pageSize, offset });
    if (error) throw new Error(`Storage list failed: ${error.message}`);
    names.push(...data.map((item) => item.name));
    if (data.length < pageSize) return names;
  }
}

module.exports = { put, remove, read, list };
