'use strict';

const env = require('../../config/env');

// STORAGE_DRIVER=local keeps files on the server disk (development and tests).
// STORAGE_DRIVER=supabase keeps them in Supabase Storage (production).
module.exports =
  env.storage.driver === 'supabase' ? require('./supabase.driver') : require('./local.driver');
