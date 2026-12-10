'use strict';

const path = require('node:path');
process.loadEnvFile(path.join(__dirname, 'shared', 'runtime.env'));
process.env.NODE_ENV = 'production';
require(path.join(__dirname, 'current', 'server.js'));
